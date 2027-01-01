//! import_export.rs — PO Desk Phase 7 bulk CSV/Excel importer & list exporter
//! Path: src-tauri/src/commands/shop/import_export.rs
//!
//! Pattern mirrors `fin_import_bank_statement`: dry run -> review errors -> commit.
//! Safety & responsiveness rules:
//!   - File reading and parsing run inside `tokio::task::spawn_blocking`.
//!   - Caps: 50 MB max file size, 200,000 max rows, first 1,000 errors reported.
//!   - Commit runs as a background job via `AppState.job_manager` in 500-row chunks,
//!     emitting `job:progress` / `job:done` / `job:error` and honoring cancellation.
//!   - Idempotent: external ID stored in `source_ref`; re-import updates, never duplicates.
//!   - Opening AP/AR create balanced journal entries marked `source = 'import'`.
//!   - Nothing commits if dry run has errors unless `skip_bad_rows = true`.

use crate::commands::fin::journal::resolve_account_id;
use crate::commands::shop::doc_core::next_doc_number;
use crate::commands::shop::intake::jobs::{emit_done, emit_error, emit_progress, JobManager};
use crate::db::turso::{TursoConn, TursoParam};
use crate::AppState;
use calamine::{open_workbook_auto, Data, Reader};
use chrono::{NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::path::Path;
use std::sync::Arc;
use tauri::State;
use uuid::Uuid;

pub const MAX_IMPORT_BYTES: u64 = 50 * 1024 * 1024; // 50 MB
pub const MAX_IMPORT_ROWS: usize = 200_000;
pub const MAX_ERRORS_REPORTED: usize = 1_000;
pub const IMPORT_CHUNK_SIZE: usize = 500;
const MAPPINGS_CONFIG_KEY: &str = "import_column_mappings";
const COA_MAP_CONFIG_KEY: &str = "coa_import_mapping";

pub const IMPORT_KINDS: &[&str] = &[
    "items",
    "customers",
    "vendors",
    "vendor_items",
    "customer_items",
    "open_sales_orders",
    "open_purchase_orders",
    "open_ap",
    "open_ar",
    "coa_mapping",
];

// ── Types ─────────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImportPreview {
    pub filename: String,
    pub file_size_bytes: u64,
    pub headers: Vec<String>,
    pub sample_rows: Vec<Vec<String>>,
    pub total_rows: usize,
    pub format: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImportRowError {
    pub row: usize, // 1-indexed data row (excluding header)
    pub field: String,
    pub message: String,
    pub raw: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImportBatchReport {
    pub id: String,
    pub profile_id: String,
    pub kind: String,
    pub filename: Option<String>,
    pub status: String, // dry_run | committed | failed
    pub rows_total: usize,
    pub rows_ok: usize,
    pub rows_error: usize,
    pub errors_truncated: bool,
    pub errors: Vec<ImportRowError>,
    pub created: usize,
    pub updated: usize,
    pub skipped: usize,
    pub created_by: Option<String>,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExportResult {
    pub kind: String,
    pub filename: String,
    pub row_count: usize,
    pub path: Option<String>,
    pub csv: Option<String>,
}

// ── File parsing (runs inside spawn_blocking) ─────────────────────────────────

/// RFC 4180 CSV/TSV parser supporting quoted fields, escaped `""`, CRLF/LF, and UTF-8 BOM.
pub fn parse_delimited(text: &str, delimiter: char) -> Vec<Vec<String>> {
    let cleaned = text.strip_prefix('\u{feff}').unwrap_or(text);
    let mut rows: Vec<Vec<String>> = Vec::new();
    let mut row: Vec<String> = Vec::new();
    let mut field = String::new();
    let mut in_quotes = false;
    let mut chars = cleaned.chars().peekable();

    while let Some(c) = chars.next() {
        if in_quotes {
            if c == '"' {
                if chars.peek() == Some(&'"') {
                    field.push('"');
                    chars.next();
                } else {
                    in_quotes = false;
                }
            } else {
                field.push(c);
            }
        } else if c == '"' && field.is_empty() {
            in_quotes = true;
        } else if c == delimiter {
            row.push(field.trim().to_string());
            field.clear();
        } else if c == '\r' {
            if chars.peek() == Some(&'\n') {
                chars.next();
            }
            row.push(field.trim().to_string());
            field.clear();
            if row.iter().any(|s| !s.is_empty()) {
                rows.push(std::mem::take(&mut row));
            } else {
                row.clear();
            }
        } else if c == '\n' {
            row.push(field.trim().to_string());
            field.clear();
            if row.iter().any(|s| !s.is_empty()) {
                rows.push(std::mem::take(&mut row));
            } else {
                row.clear();
            }
        } else {
            field.push(c);
        }
    }

    if !field.is_empty() || !row.is_empty() {
        row.push(field.trim().to_string());
        if row.iter().any(|s| !s.is_empty()) {
            rows.push(row);
        }
    }
    rows
}

fn cell_to_string(cell: &Data) -> String {
    match cell {
        Data::Empty => String::new(),
        Data::String(s) => s.trim().to_string(),
        Data::Float(f) => {
            if (f.fract()).abs() < 1e-9 && f.abs() < 1e15 {
                format!("{}", *f as i64)
            } else {
                format!("{}", f)
            }
        }
        Data::Int(i) => i.to_string(),
        Data::Bool(b) => if *b { "true" } else { "false" }.to_string(),
        Data::DateTime(dt) => dt.to_string(),
        Data::DateTimeIso(s) => s.clone(),
        Data::DurationIso(s) => s.clone(),
        Data::Error(_) => String::new(),
    }
}

/// Validates path, enforces 50 MB / 200k row caps, and returns `(filename, format, file_size, headers, data_rows)`.
fn read_tabular_file(
    file_path: &str,
) -> Result<(String, String, u64, Vec<String>, Vec<Vec<String>>), String> {
    if file_path.contains('\0') {
        return Err("Invalid file path".into());
    }
    let path = Path::new(file_path);
    let canonical = std::fs::canonicalize(path)
        .map_err(|e| format!("Cannot access file '{}': {}", file_path, e))?;
    if !canonical.is_file() {
        return Err(format!("Path '{}' is not a regular file", file_path));
    }
    let meta = std::fs::metadata(&canonical)
        .map_err(|e| format!("Cannot inspect file '{}': {}", file_path, e))?;
    let size = meta.len();
    if size > MAX_IMPORT_BYTES {
        return Err(format!(
            "File size ({:.1} MB) exceeds the 50 MB import limit",
            size as f64 / (1024.0 * 1024.0)
        ));
    }
    let filename = canonical
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("import")
        .to_string();
    let ext = canonical
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();

    let (format, mut all_rows) = match ext.as_str() {
        "csv" | "txt" => {
            let text = std::fs::read_to_string(&canonical)
                .map_err(|e| format!("Cannot read CSV file: {}", e))?;
            ("csv".to_string(), parse_delimited(&text, ','))
        }
        "tsv" => {
            let text = std::fs::read_to_string(&canonical)
                .map_err(|e| format!("Cannot read TSV file: {}", e))?;
            ("tsv".to_string(), parse_delimited(&text, '\t'))
        }
        "xlsx" | "xls" | "ods" => {
            let mut workbook = open_workbook_auto(&canonical)
                .map_err(|e| format!("Cannot open Excel workbook '{}': {}", filename, e))?;
            let sheet_name = workbook
                .sheet_names()
                .first()
                .cloned()
                .ok_or_else(|| "Workbook contains no sheets".to_string())?;
            let range = workbook
                .worksheet_range(&sheet_name)
                .map_err(|e| format!("Cannot read sheet '{}': {}", sheet_name, e))?;
            let mut rows = Vec::new();
            for r in range.rows() {
                let vals: Vec<String> = r.iter().map(cell_to_string).collect();
                if vals.iter().any(|s| !s.is_empty()) {
                    rows.push(vals);
                }
                if rows.len() > MAX_IMPORT_ROWS + 1 {
                    return Err(format!(
                        "Row count exceeds the {} row import limit",
                        MAX_IMPORT_ROWS
                    ));
                }
            }
            (ext, rows)
        }
        _ => {
            return Err(format!(
                "Unsupported file format '.{}'. Allowed: .csv, .tsv, .xlsx, .xls, .ods",
                ext
            ));
        }
    };

    if all_rows.is_empty() {
        return Err("File is empty (no header row found)".into());
    }
    let headers = all_rows.remove(0);
    if all_rows.len() > MAX_IMPORT_ROWS {
        return Err(format!(
            "File has {} data rows, exceeding the {} row import limit",
            all_rows.len(),
            MAX_IMPORT_ROWS
        ));
    }
    Ok((filename, format, size, headers, all_rows))
}

// ── CSV escaping ──────────────────────────────────────────────────────────────

pub fn csv_escape(field: &str) -> String {
    if field.contains([',', '"', '\n', '\r']) {
        format!("\"{}\"", field.replace('"', "\"\""))
    } else {
        field.to_string()
    }
}

pub fn format_error_csv(errors: &[ImportRowError]) -> String {
    let mut out = String::from("row,field,message,raw\n");
    for e in errors {
        out.push_str(&format!(
            "{},{},{},{}\n",
            e.row,
            csv_escape(&e.field),
            csv_escape(&e.message),
            csv_escape(&e.raw)
        ));
    }
    out
}

fn rows_to_csv(headers: &[&str], rows: &[Vec<String>]) -> String {
    let mut out = headers.iter().map(|h| csv_escape(h)).collect::<Vec<_>>().join(",");
    out.push('\n');
    for r in rows {
        out.push_str(&r.iter().map(|v| csv_escape(v)).collect::<Vec<_>>().join(","));
        out.push('\n');
    }
    out
}

// ── Row / Mapping Helpers ─────────────────────────────────────────────────────

fn new_id(prefix: &str) -> String {
    format!("{}_{}", prefix, &Uuid::new_v4().to_string().replace('-', "")[..12])
}

fn slugify(name: &str) -> String {
    let mut out = String::new();
    let mut prev_dash = false;
    for ch in name.trim().to_lowercase().chars() {
        if ch.is_ascii_alphanumeric() {
            out.push(ch);
            prev_dash = false;
        } else if !prev_dash && !out.is_empty() {
            out.push('-');
            prev_dash = true;
        }
    }
    out.trim_matches('-').to_string()
}

fn parse_number(raw: &str) -> Option<f64> {
    let cleaned = raw.trim().replace([',', '₹', '$', '€', '£', ' '], "");
    if cleaned.is_empty() {
        return None;
    }
    cleaned.parse::<f64>().ok()
}

fn parse_date_ts(raw: &str) -> Option<i64> {
    let s = raw.trim();
    if s.is_empty() {
        return None;
    }
    for fmt in ["%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%Y/%m/%d", "%m/%d/%Y"] {
        if let Ok(d) = NaiveDate::parse_from_str(s, fmt) {
            return d.and_hms_opt(0, 0, 0).map(|dt| dt.and_utc().timestamp());
        }
    }
    None
}

fn parse_mapping(mapping_json: &str) -> Result<HashMap<String, String>, String> {
    if mapping_json.trim().is_empty() {
        return Ok(HashMap::new());
    }
    serde_json::from_str::<HashMap<String, String>>(mapping_json)
        .map_err(|e| format!("Invalid mapping JSON: {}", e))
}

fn header_index_map(headers: &[String]) -> HashMap<String, usize> {
    let mut m = HashMap::new();
    for (i, h) in headers.iter().enumerate() {
        m.insert(h.trim().to_lowercase(), i);
    }
    m
}

/// Looks up a target field value in `row` using explicit `mapping` (target_field -> header_name),
/// falling back to exact lowercase header matching against `target_field`.
fn get_field<'a>(
    row: &'a [String],
    headers_idx: &HashMap<String, usize>,
    mapping: &HashMap<String, String>,
    field: &str,
) -> &'a str {
    let col_name = mapping
        .get(field)
        .map(|s| s.trim().to_lowercase())
        .unwrap_or_else(|| field.to_lowercase());
    if col_name.is_empty() {
        return "";
    }
    if let Some(&idx) = headers_idx.get(&col_name) {
        return row.get(idx).map(|s| s.trim()).unwrap_or("");
    }
    ""
}

fn row_snippet(row: &[String]) -> String {
    let s = row.join(" | ");
    if s.len() > 240 {
        format!("{}…", &s[..240])
    } else {
        s
    }
}

fn validate_kind(kind: &str) -> Result<(), String> {
    if IMPORT_KINDS.contains(&kind) {
        Ok(())
    } else {
        Err(format!(
            "Unsupported import kind '{}'. Allowed: {}",
            kind,
            IMPORT_KINDS.join(", ")
        ))
    }
}

/// Pure row validator used during dry run AND before each row write during commit.
pub fn validate_import_row(
    kind: &str,
    row_no: usize,
    row: &[String],
    headers_idx: &HashMap<String, usize>,
    mapping: &HashMap<String, String>,
) -> Option<ImportRowError> {
    let get = |f: &str| get_field(row, headers_idx, mapping, f);
    let err = |field: &str, msg: &str| {
        Some(ImportRowError {
            row: row_no,
            field: field.to_string(),
            message: msg.to_string(),
            raw: row_snippet(row),
        })
    };

    match kind {
        "items" => {
            if get("name").is_empty() {
                return err("name", "Item name is required");
            }
            let p = get("price");
            if !p.is_empty() && parse_number(p).is_none() {
                return err("price", &format!("Invalid price '{}'", p));
            }
            let cp = get("cost_price");
            if !cp.is_empty() && parse_number(cp).is_none() {
                return err("cost_price", &format!("Invalid cost_price '{}'", cp));
            }
            let oq = get("opening_qty");
            if !oq.is_empty() && parse_number(oq).is_none() {
                return err("opening_qty", &format!("Invalid opening_qty '{}'", oq));
            }
            None
        }
        "customers" | "vendors" => {
            if get("name").is_empty() {
                return err("name", "Party name is required");
            }
            let cl = get("credit_limit");
            if !cl.is_empty() && parse_number(cl).is_none() {
                return err("credit_limit", &format!("Invalid credit_limit '{}'", cl));
            }
            None
        }
        "vendor_items" => {
            if get("vendor_name").is_empty() && get("vendor_ref").is_empty() {
                return err("vendor_name", "vendor_name or vendor_ref is required");
            }
            if get("item_sku").is_empty() && get("item_name").is_empty() {
                return err("item_sku", "item_sku or item_name is required");
            }
            let p = get("purchase_price");
            if !p.is_empty() && parse_number(p).is_none() {
                return err("purchase_price", &format!("Invalid purchase_price '{}'", p));
            }
            None
        }
        "customer_items" => {
            if get("customer_name").is_empty() && get("customer_ref").is_empty() {
                return err("customer_name", "customer_name or customer_ref is required");
            }
            if get("item_sku").is_empty() && get("item_name").is_empty() {
                return err("item_sku", "item_sku or item_name is required");
            }
            if get("customer_sku").is_empty() {
                return err("customer_sku", "customer_sku is required");
            }
            let p = get("agreed_price");
            if !p.is_empty() && parse_number(p).is_none() {
                return err("agreed_price", &format!("Invalid agreed_price '{}'", p));
            }
            None
        }
        "open_sales_orders" | "open_purchase_orders" => {
            if get("source_ref").is_empty() && get("doc_number").is_empty() {
                return err("source_ref", "source_ref or doc_number is required");
            }
            let gt = get("grand_total");
            if !gt.is_empty() && parse_number(gt).is_none() {
                return err("grand_total", &format!("Invalid grand_total '{}'", gt));
            }
            None
        }
        "open_ap" | "open_ar" => {
            let amt = get("amount");
            match parse_number(amt) {
                Some(v) if v > 0.0 => {}
                _ => return err("amount", &format!("Positive numeric amount required, got '{}'", amt)),
            }
            if get("source_ref").is_empty() && get("doc_number").is_empty() && get("party_name").is_empty() {
                return err("source_ref", "source_ref, doc_number, or party_name is required");
            }
            None
        }
        "coa_mapping" => {
            if get("external_code").is_empty() && get("external_name").is_empty() {
                return err("external_code", "external_code or external_name is required");
            }
            if get("account_code").is_empty() && get("account_name").is_empty() {
                return err("account_code", "Target account_code or account_name is required");
            }
            None
        }
        _ => err("kind", "Unsupported import kind"),
    }
}

// ── DB lookup helpers ─────────────────────────────────────────────────────────

async fn get_default_warehouse_id(conn: &TursoConn, profile_id: &str) -> Option<String> {
    let mut rows = conn
        .query(
            "SELECT id FROM shop_warehouses WHERE profile_id = ?1 AND is_active = 1 ORDER BY is_default DESC, created_at ASC LIMIT 1",
            crate::turso_params![profile_id.to_string()],
        )
        .await
        .ok()?;
    rows.next().await.ok()??.get::<String>(0).ok()
}

async fn find_vendor_id(conn: &TursoConn, profile_id: &str, v_ref: &str, v_name: &str) -> Option<String> {
    if !v_ref.is_empty() {
        if let Ok(mut rows) = conn
            .query(
                "SELECT id FROM shop_vendors WHERE profile_id = ?1 AND source_ref = ?2 LIMIT 1",
                crate::turso_params![profile_id.to_string(), v_ref.to_string()],
            )
            .await
        {
            if let Ok(Some(r)) = rows.next().await {
                if let Ok(id) = r.get::<String>(0) {
                    return Some(id);
                }
            }
        }
    }
    if !v_name.is_empty() {
        if let Ok(mut rows) = conn
            .query(
                "SELECT id FROM shop_vendors WHERE profile_id = ?1 AND LOWER(name) = LOWER(?2) LIMIT 1",
                crate::turso_params![profile_id.to_string(), v_name.to_string()],
            )
            .await
        {
            if let Ok(Some(r)) = rows.next().await {
                if let Ok(id) = r.get::<String>(0) {
                    return Some(id);
                }
            }
        }
    }
    None
}

async fn find_customer_id(conn: &TursoConn, profile_id: &str, c_ref: &str, c_name: &str) -> Option<String> {
    if !c_ref.is_empty() {
        if let Ok(mut rows) = conn
            .query(
                "SELECT id FROM shop_customers WHERE profile_id = ?1 AND source_ref = ?2 LIMIT 1",
                crate::turso_params![profile_id.to_string(), c_ref.to_string()],
            )
            .await
        {
            if let Ok(Some(r)) = rows.next().await {
                if let Ok(id) = r.get::<String>(0) {
                    return Some(id);
                }
            }
        }
    }
    if !c_name.is_empty() {
        if let Ok(mut rows) = conn
            .query(
                "SELECT id FROM shop_customers WHERE profile_id = ?1 AND LOWER(name) = LOWER(?2) LIMIT 1",
                crate::turso_params![profile_id.to_string(), c_name.to_string()],
            )
            .await
        {
            if let Ok(Some(r)) = rows.next().await {
                if let Ok(id) = r.get::<String>(0) {
                    return Some(id);
                }
            }
        }
    }
    None
}

async fn find_item_id(conn: &TursoConn, profile_id: &str, sku: &str, name: &str) -> Option<String> {
    if !sku.is_empty() {
        if let Ok(mut rows) = conn
            .query(
                "SELECT id FROM shop_items WHERE profile_id = ?1 AND (source_ref = ?2 OR LOWER(sku) = LOWER(?2)) LIMIT 1",
                crate::turso_params![profile_id.to_string(), sku.to_string()],
            )
            .await
        {
            if let Ok(Some(r)) = rows.next().await {
                if let Ok(id) = r.get::<String>(0) {
                    return Some(id);
                }
            }
        }
    }
    if !name.is_empty() {
        if let Ok(mut rows) = conn
            .query(
                "SELECT id FROM shop_items WHERE profile_id = ?1 AND LOWER(name) = LOWER(?2) LIMIT 1",
                crate::turso_params![profile_id.to_string(), name.to_string()],
            )
            .await
        {
            if let Ok(Some(r)) = rows.next().await {
                if let Ok(id) = r.get::<String>(0) {
                    return Some(id);
                }
            }
        }
    }
    None
}

/// Inserts or updates a single row for the given import kind. Returns `Ok(true)` if created, `Ok(false)` if updated.
async fn upsert_import_row(
    conn: &TursoConn,
    profile_id: &str,
    kind: &str,
    row: &[String],
    headers_idx: &HashMap<String, usize>,
    mapping: &HashMap<String, String>,
    default_wh_id: Option<&str>,
    now: i64,
    coa_acc: &mut HashMap<String, String>,
) -> Result<bool, String> {
    let get = |f: &str| get_field(row, headers_idx, mapping, f);

    match kind {
        "items" => {
            let source_ref = get("source_ref");
            let sku = get("sku");
            let name = get("name");
            let price = parse_number(get("price")).unwrap_or(0.0);
            let cost_price = parse_number(get("cost_price")).unwrap_or(0.0);
            let barcode = get("barcode");
            let hsn = get("hsn_sac_code");
            let description = get("description");
            let opening_qty = parse_number(get("opening_qty")).unwrap_or(0.0);
            let eff_ref = if !source_ref.is_empty() { source_ref } else { sku };

            let existing = find_item_id(conn, profile_id, eff_ref, "").await.or(if !sku.is_empty() {
                find_item_id(conn, profile_id, sku, "").await
            } else {
                None
            });

            if let Some(item_id) = existing {
                conn.execute(
                    "UPDATE shop_items SET name = ?1, sku = COALESCE(NULLIF(?2, ''), sku), barcode = COALESCE(NULLIF(?3, ''), barcode), hsn_sac_code = COALESCE(NULLIF(?4, ''), hsn_sac_code), description = COALESCE(NULLIF(?5, ''), description), price = ?6, cost_price = ?7, source_ref = COALESCE(NULLIF(?8, ''), source_ref), updated_at = ?9 WHERE id = ?10 AND profile_id = ?11",
                    crate::turso_params![
                        name.to_string(), sku.to_string(), barcode.to_string(), hsn.to_string(),
                        description.to_string(), price, cost_price, eff_ref.to_string(), now,
                        item_id, profile_id.to_string()
                    ],
                )
                .await
                .map_err(|e| e.to_string())?;
                Ok(false)
            } else {
                let item_id = new_id("itm");
                let slug = format!("{}-{}", slugify(name), &item_id[item_id.len()-4..]);
                let track = if opening_qty > 0.0 { 1i64 } else { 0i64 };
                conn.execute(
                    "INSERT INTO shop_items (id, profile_id, user_id, updated_by, item_type, category_id, name, slug, sku, barcode, hsn_sac_code, description, price, cost_price, track_inventory, is_active, source_ref, created_at, updated_at) VALUES (?1, ?2, 'import', 'import', 'physical', 'cat_6', ?3, ?4, NULLIF(?5, ''), NULLIF(?6, ''), NULLIF(?7, ''), NULLIF(?8, ''), ?9, ?10, ?11, 1, NULLIF(?12, ''), ?13, ?13)",
                    crate::turso_params![
                        item_id.clone(), profile_id.to_string(), name.to_string(), slug,
                        sku.to_string(), barcode.to_string(), hsn.to_string(), description.to_string(),
                        price, cost_price, track, eff_ref.to_string(), now
                    ],
                )
                .await
                .map_err(|e| e.to_string())?;

                if opening_qty > 0.0 {
                    if let Some(wh) = default_wh_id {
                        let led_id = new_id("led");
                        conn.execute(
                            "INSERT INTO shop_stock_ledger (id, profile_id, item_id, warehouse_id, movement_type, qty_in, qty_out, balance_after, unit_cost, notes, created_at) VALUES (?1, ?2, ?3, ?4, 'opening', ?5, 0, ?5, ?6, 'Opening stock (import)', ?7)",
                            crate::turso_params![led_id, profile_id.to_string(), item_id.clone(), wh.to_string(), opening_qty, cost_price, now],
                        )
                        .await
                        .map_err(|e| e.to_string())?;
                        let adj_id = new_id("adj");
                        conn.execute(
                            "INSERT INTO shop_stock_adjustments (id, profile_id, item_id, warehouse_id, adjustment_type, qty_change, reason, approved_by, created_at) VALUES (?1, ?2, ?3, ?4, 'opening', ?5, 'Opening stock import', 'import', ?6)",
                            crate::turso_params![adj_id, profile_id.to_string(), item_id, wh.to_string(), opening_qty, now],
                        )
                        .await
                        .map_err(|e| e.to_string())?;
                    }
                }
                Ok(true)
            }
        }
        "customers" => {
            let source_ref = get("source_ref");
            let name = get("name");
            let email = get("email");
            let phone = get("phone");
            let gstin = get("gstin");
            let pan = get("pan");
            let billing_addr = get("billing_addr");
            let city = get("city");
            let state = get("state");
            let country = get("country");
            let pincode = get("pincode");
            let credit_limit = parse_number(get("credit_limit")).unwrap_or(0.0);
            let notes = get("notes");

            let existing = find_customer_id(conn, profile_id, source_ref, name).await;
            if let Some(cid) = existing {
                conn.execute(
                    "UPDATE shop_customers SET name = ?1, email = COALESCE(NULLIF(?2,''), email), phone = COALESCE(NULLIF(?3,''), phone), gstin = COALESCE(NULLIF(?4,''), gstin), pan = COALESCE(NULLIF(?5,''), pan), billing_addr = COALESCE(NULLIF(?6,''), billing_addr), city = COALESCE(NULLIF(?7,''), city), state = COALESCE(NULLIF(?8,''), state), country = COALESCE(NULLIF(?9,''), country), pincode = COALESCE(NULLIF(?10,''), pincode), credit_limit = ?11, notes = COALESCE(NULLIF(?12,''), notes), source_ref = COALESCE(NULLIF(?13,''), source_ref), updated_at = ?14 WHERE id = ?15 AND profile_id = ?16",
                    crate::turso_params![
                        name.to_string(), email.to_string(), phone.to_string(), gstin.to_string(),
                        pan.to_string(), billing_addr.to_string(), city.to_string(), state.to_string(),
                        country.to_string(), pincode.to_string(), credit_limit, notes.to_string(),
                        source_ref.to_string(), now, cid, profile_id.to_string()
                    ],
                )
                .await
                .map_err(|e| e.to_string())?;
                Ok(false)
            } else {
                let cid = new_id("cus");
                conn.execute(
                    "INSERT INTO shop_customers (id, profile_id, name, email, phone, gstin, pan, billing_addr, city, state, country, pincode, credit_limit, notes, is_active, source_ref, created_at, updated_at) VALUES (?1, ?2, ?3, NULLIF(?4,''), NULLIF(?5,''), NULLIF(?6,''), NULLIF(?7,''), NULLIF(?8,''), NULLIF(?9,''), NULLIF(?10,''), NULLIF(?11,''), NULLIF(?12,''), ?13, NULLIF(?14,''), 1, NULLIF(?15,''), ?16, ?16)",
                    crate::turso_params![
                        cid, profile_id.to_string(), name.to_string(), email.to_string(),
                        phone.to_string(), gstin.to_string(), pan.to_string(), billing_addr.to_string(),
                        city.to_string(), state.to_string(), country.to_string(), pincode.to_string(),
                        credit_limit, notes.to_string(), source_ref.to_string(), now
                    ],
                )
                .await
                .map_err(|e| e.to_string())?;
                Ok(true)
            }
        }
        "vendors" => {
            let source_ref = get("source_ref");
            let name = get("name");
            let email = get("email");
            let phone = get("phone");
            let gstin = get("gstin");
            let pan = get("pan");
            let payment_terms = {
                let pt = get("payment_terms");
                if pt.is_empty() { "net30" } else { pt }
            };
            let credit_limit = parse_number(get("credit_limit")).unwrap_or(0.0);
            let city = get("city");
            let state = get("state");
            let country = get("country");
            let notes = get("notes");

            let existing = find_vendor_id(conn, profile_id, source_ref, name).await;
            if let Some(vid) = existing {
                conn.execute(
                    "UPDATE shop_vendors SET name = ?1, email = COALESCE(NULLIF(?2,''), email), phone = COALESCE(NULLIF(?3,''), phone), gstin = COALESCE(NULLIF(?4,''), gstin), pan = COALESCE(NULLIF(?5,''), pan), payment_terms = ?6, credit_limit = ?7, city = COALESCE(NULLIF(?8,''), city), state = COALESCE(NULLIF(?9,''), state), country = COALESCE(NULLIF(?10,''), country), notes = COALESCE(NULLIF(?11,''), notes), source_ref = COALESCE(NULLIF(?12,''), source_ref), updated_at = ?13 WHERE id = ?14 AND profile_id = ?15",
                    crate::turso_params![
                        name.to_string(), email.to_string(), phone.to_string(), gstin.to_string(),
                        pan.to_string(), payment_terms.to_string(), credit_limit, city.to_string(),
                        state.to_string(), country.to_string(), notes.to_string(), source_ref.to_string(),
                        now, vid, profile_id.to_string()
                    ],
                )
                .await
                .map_err(|e| e.to_string())?;
                Ok(false)
            } else {
                let vid = new_id("vnd");
                conn.execute(
                    "INSERT INTO shop_vendors (id, profile_id, name, email, phone, gstin, pan, payment_terms, credit_limit, city, state, country, notes, is_active, source_ref, created_at, updated_at) VALUES (?1, ?2, ?3, NULLIF(?4,''), NULLIF(?5,''), NULLIF(?6,''), NULLIF(?7,''), ?8, ?9, NULLIF(?10,''), NULLIF(?11,''), NULLIF(?12,''), NULLIF(?13,''), 1, NULLIF(?14,''), ?15, ?15)",
                    crate::turso_params![
                        vid, profile_id.to_string(), name.to_string(), email.to_string(),
                        phone.to_string(), gstin.to_string(), pan.to_string(), payment_terms.to_string(),
                        credit_limit, city.to_string(), state.to_string(), country.to_string(),
                        notes.to_string(), source_ref.to_string(), now
                    ],
                )
                .await
                .map_err(|e| e.to_string())?;
                Ok(true)
            }
        }
        "vendor_items" => {
            let vendor_id = find_vendor_id(conn, profile_id, get("vendor_ref"), get("vendor_name"))
                .await
                .ok_or_else(|| format!("Vendor not found (ref='{}', name='{}')", get("vendor_ref"), get("vendor_name")))?;
            let item_id = find_item_id(conn, profile_id, get("item_sku"), get("item_name"))
                .await
                .ok_or_else(|| format!("Item not found (sku='{}', name='{}')", get("item_sku"), get("item_name")))?;
            let vendor_sku = get("vendor_sku");
            let price = parse_number(get("purchase_price")).unwrap_or(0.0);
            let source_ref = get("source_ref");
            let id = new_id("vi");
            conn.execute(
                "INSERT INTO shop_vendor_items (id, profile_id, vendor_id, item_id, vendor_sku, purchase_price, source_ref, created_at) VALUES (?1, ?2, ?3, ?4, NULLIF(?5,''), ?6, NULLIF(?7,''), ?8) ON CONFLICT(vendor_id, item_id) DO UPDATE SET vendor_sku = COALESCE(NULLIF(excluded.vendor_sku,''), shop_vendor_items.vendor_sku), purchase_price = excluded.purchase_price, source_ref = COALESCE(NULLIF(excluded.source_ref,''), shop_vendor_items.source_ref)",
                crate::turso_params![id, profile_id.to_string(), vendor_id, item_id, vendor_sku.to_string(), price, source_ref.to_string(), now],
            )
            .await
            .map_err(|e| e.to_string())?;
            Ok(true)
        }
        "customer_items" => {
            let customer_id = find_customer_id(conn, profile_id, get("customer_ref"), get("customer_name"))
                .await
                .ok_or_else(|| format!("Customer not found (ref='{}', name='{}')", get("customer_ref"), get("customer_name")))?;
            let item_id = find_item_id(conn, profile_id, get("item_sku"), get("item_name"))
                .await
                .ok_or_else(|| format!("Item not found (sku='{}', name='{}')", get("item_sku"), get("item_name")))?;
            let customer_sku = get("customer_sku");
            let desc = get("customer_desc");
            let agreed_price = parse_number(get("agreed_price"));
            let source_ref = get("source_ref");
            let id = new_id("ci");
            conn.execute(
                "INSERT INTO shop_customer_items (id, profile_id, customer_id, item_id, customer_sku, customer_desc, agreed_price, source_ref, created_at) VALUES (?1, ?2, ?3, ?4, ?5, NULLIF(?6,''), ?7, NULLIF(?8,''), ?9) ON CONFLICT(profile_id, customer_id, customer_sku) DO UPDATE SET item_id = excluded.item_id, customer_desc = COALESCE(NULLIF(excluded.customer_desc,''), shop_customer_items.customer_desc), agreed_price = COALESCE(excluded.agreed_price, shop_customer_items.agreed_price), source_ref = COALESCE(NULLIF(excluded.source_ref,''), shop_customer_items.source_ref)",
                crate::turso_params![
                    id, profile_id.to_string(), customer_id, item_id, customer_sku.to_string(),
                    desc.to_string(),
                    agreed_price.map(TursoParam::Float).unwrap_or(TursoParam::Null),
                    source_ref.to_string(), now
                ],
            )
            .await
            .map_err(|e| e.to_string())?;
            Ok(true)
        }
        "open_sales_orders" | "open_purchase_orders" => {
            let is_po = kind == "open_purchase_orders";
            let doc_type = if is_po { "purchase_order" } else { "sales_order" };
            let raw_ref = get("source_ref");
            let raw_num = get("doc_number");
            let eff_ref = if !raw_ref.is_empty() { raw_ref } else { raw_num };
            let grand_total = parse_number(get("grand_total")).unwrap_or(0.0);
            let doc_date = parse_date_ts(get("doc_date")).unwrap_or(now);
            let due_date = parse_date_ts(get("due_date"));
            let notes = get("notes");
            let party_name = get("party_name");
            let party_ref = get("party_ref");
            let customer_id = if !is_po { find_customer_id(conn, profile_id, party_ref, party_name).await } else { None };
            let vendor_id = if is_po { find_vendor_id(conn, profile_id, party_ref, party_name).await } else { None };

            let mut existing_rows = conn
                .query(
                    "SELECT id FROM shop_documents WHERE profile_id = ?1 AND doc_type = ?2 AND source_ref = ?3 LIMIT 1",
                    crate::turso_params![profile_id.to_string(), doc_type.to_string(), eff_ref.to_string()],
                )
                .await
                .map_err(|e| e.to_string())?;
            if let Ok(Some(r)) = existing_rows.next().await {
                let doc_id: String = r.get(0).map_err(|e| e.to_string())?;
                conn.execute(
                    "UPDATE shop_documents SET subtotal = ?1, grand_total = ?1, amount_due = ?1, doc_date = ?2, due_date = ?3, notes = COALESCE(NULLIF(?4,''), notes), updated_at = ?5 WHERE id = ?6 AND profile_id = ?7",
                    crate::turso_params![
                        grand_total, doc_date,
                        due_date.map(TursoParam::Integer).unwrap_or(TursoParam::Null),
                        notes.to_string(), now, doc_id, profile_id.to_string()
                    ],
                )
                .await
                .map_err(|e| e.to_string())?;
                Ok(false)
            } else {
                let doc_id = new_id("doc");
                let doc_number = if !raw_num.is_empty() {
                    raw_num.to_string()
                } else {
                    next_doc_number(conn, profile_id, doc_type).await?
                };
                conn.execute(
                    "INSERT INTO shop_documents (id, profile_id, user_id, updated_by, doc_type, doc_number, ref_number, doc_date, due_date, customer_id, vendor_id, warehouse_id, status, subtotal, taxable_amt, grand_total, amount_due, notes, source, source_ref, created_at, updated_at) VALUES (?1, ?2, 'import', 'import', ?3, ?4, NULLIF(?5,''), ?6, ?7, ?8, ?9, ?10, 'open', ?11, ?11, ?11, ?11, NULLIF(?12,''), 'import', ?13, ?14, ?14)",
                    crate::turso_params![
                        doc_id, profile_id.to_string(), doc_type.to_string(), doc_number,
                        eff_ref.to_string(), doc_date,
                        due_date.map(TursoParam::Integer).unwrap_or(TursoParam::Null),
                        customer_id.map(TursoParam::Text).unwrap_or(TursoParam::Null),
                        vendor_id.map(TursoParam::Text).unwrap_or(TursoParam::Null),
                        default_wh_id.map(|s| TursoParam::Text(s.to_string())).unwrap_or(TursoParam::Null),
                        grand_total, notes.to_string(), eff_ref.to_string(), now
                    ],
                )
                .await
                .map_err(|e| e.to_string())?;
                Ok(true)
            }
        }
        "open_ap" | "open_ar" => {
            let is_ap = kind == "open_ap";
            let amt = parse_number(get("amount")).ok_or("Invalid amount")?;
            let raw_ref = get("source_ref");
            let doc_num = get("doc_number");
            let party = get("party_name");
            let eff_ref = if !raw_ref.is_empty() {
                raw_ref.to_string()
            } else if !doc_num.is_empty() {
                format!("{}:{}", kind, doc_num)
            } else {
                format!("{}:{}", kind, party)
            };
            let entry_date = parse_date_ts(get("doc_date")).unwrap_or(now);
            let narration = format!(
                "Opening {} — {}{}",
                if is_ap { "AP" } else { "AR" },
                if !party.is_empty() { party } else { &eff_ref },
                if !doc_num.is_empty() { format!(" ({})", doc_num) } else { String::new() }
            );
            let entry_id_ref = format!("imp_{}", eff_ref);

            // Idempotency check by document_id + source = 'import'
            let mut existing = conn
                .query(
                    "SELECT id FROM fin_journal_entries WHERE profile_id = ?1 AND source = 'import' AND document_id = ?2 LIMIT 1",
                    crate::turso_params![profile_id.to_string(), entry_id_ref.clone()],
                )
                .await
                .map_err(|e| e.to_string())?;
            if let Ok(Some(_)) = existing.next().await {
                return Ok(false);
            }

            let control_acc = resolve_account_id(
                conn,
                profile_id,
                if is_ap { "2001" } else { "1100" },
                if is_ap { "liability" } else { "asset" },
            )
            .await?;
            let equity_acc = resolve_account_id(conn, profile_id, "3000", "equity").await?;
            let je_id = new_id("je");

            conn.execute(
                "INSERT INTO fin_journal_entries (id, profile_id, entry_date, narration, document_id, entry_type, source, is_reconciled, created_at) VALUES (?1, ?2, ?3, ?4, ?5, 'opening', 'import', 0, ?6)",
                crate::turso_params![je_id.clone(), profile_id.to_string(), entry_date, narration, entry_id_ref, now],
            )
            .await
            .map_err(|e| e.to_string())?;

            let (dr_acc, cr_acc) = if is_ap {
                (equity_acc, control_acc)
            } else {
                (control_acc, equity_acc)
            };
            conn.execute(
                "INSERT INTO fin_journal_lines (id, profile_id, entry_id, account_id, debit, credit, description, created_at) VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6, ?7)",
                crate::turso_params![new_id("jl"), profile_id.to_string(), je_id.clone(), dr_acc, amt, "Opening balance import", now],
            )
            .await
            .map_err(|e| e.to_string())?;
            conn.execute(
                "INSERT INTO fin_journal_lines (id, profile_id, entry_id, account_id, debit, credit, description, created_at) VALUES (?1, ?2, ?3, ?4, 0, ?5, ?6, ?7)",
                crate::turso_params![new_id("jl"), profile_id.to_string(), je_id, cr_acc, amt, "Opening balance import", now],
            )
            .await
            .map_err(|e| e.to_string())?;
            Ok(true)
        }
        "coa_mapping" => {
            let ext_key = {
                let c = get("external_code");
                if !c.is_empty() { c.to_string() } else { get("external_name").to_string() }
            };
            let target_code = get("account_code");
            let target_name = get("account_name");
            let mut stmt_rows = conn
                .query(
                    "SELECT id FROM fin_accounts WHERE profile_id = ?1 AND (account_code = ?2 OR LOWER(name) = LOWER(?3)) AND is_active = 1 LIMIT 1",
                    crate::turso_params![profile_id.to_string(), target_code.to_string(), target_name.to_string()],
                )
                .await
                .map_err(|e| e.to_string())?;
            let acc_id: String = stmt_rows
                .next()
                .await
                .map_err(|e| e.to_string())?
                .ok_or_else(|| format!("Target GL account not found (code='{}', name='{}')", target_code, target_name))?
                .get(0)
                .map_err(|e| e.to_string())?;
            let was_new = !coa_acc.contains_key(&ext_key);
            coa_acc.insert(ext_key, acc_id);
            Ok(was_new)
        }
        _ => Err(format!("Unsupported import kind '{}'", kind)),
    }
}

pub async fn load_config_json(conn: &TursoConn, profile_id: &str, key: &str) -> Value {
    if let Ok(mut rows) = conn
        .query(
            "SELECT config_val FROM shop_configs WHERE profile_id = ?1 AND config_key = ?2 LIMIT 1",
            crate::turso_params![profile_id.to_string(), key.to_string()],
        )
        .await
    {
        if let Ok(Some(r)) = rows.next().await {
            if let Ok(s) = r.get::<String>(0) {
                if let Ok(v) = serde_json::from_str::<Value>(&s) {
                    return v;
                }
            }
        }
    }
    json!({})
}

pub async fn save_config_json(conn: &TursoConn, profile_id: &str, key: &str, value: &Value) -> Result<(), String> {
    let serialized = serde_json::to_string(value).map_err(|e| e.to_string())?;
    let id = format!("cfg_{}_{}", key, &profile_id.chars().take(8).collect::<String>());
    conn.execute(
        "INSERT INTO shop_configs (id, profile_id, config_key, config_val, updated_at) VALUES (?1, ?2, ?3, ?4, strftime('%s','now')) ON CONFLICT(profile_id, config_key) DO UPDATE SET config_val = excluded.config_val, updated_at = excluded.updated_at",
        crate::turso_params![id, profile_id.to_string(), key.to_string(), serialized],
    )
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}

// ── Tauri Commands ────────────────────────────────────────────────────────────

#[tauri::command]
pub async fn shop_preview_import_file(file_path: String) -> Result<ImportPreview, String> {
    let path_owned = file_path.clone();
    tokio::task::spawn_blocking(move || {
        let (filename, format, size, headers, data_rows) = read_tabular_file(&path_owned)?;
        let total_rows = data_rows.len();
        let sample_rows = data_rows.into_iter().take(5).collect();
        Ok(ImportPreview {
            filename,
            file_size_bytes: size,
            headers,
            sample_rows,
            total_rows,
            format,
        })
    })
    .await
    .map_err(|e| format!("Preview task failed: {}", e))?
}

#[tauri::command]
pub async fn shop_import_dry_run(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
    kind: String,
    file_path: String,
    mapping_json: String,
) -> Result<ImportBatchReport, String> {
    validate_kind(&kind)?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let mapping = parse_mapping(&mapping_json)?;
    let kind_owned = kind.clone();
    let path_owned = file_path.clone();

    let (filename, total, ok_count, err_count, truncated, errors) =
        tokio::task::spawn_blocking(move || -> Result<_, String> {
            let (filename, _fmt, _size, headers, data_rows) = read_tabular_file(&path_owned)?;
            let headers_idx = header_index_map(&headers);
            let mut errors = Vec::new();
            let mut err_count = 0usize;
            let mut ok_count = 0usize;

            for (i, row) in data_rows.iter().enumerate() {
                if let Some(err) = validate_import_row(&kind_owned, i + 1, row, &headers_idx, &mapping) {
                    err_count += 1;
                    if errors.len() < MAX_ERRORS_REPORTED {
                        errors.push(err);
                    }
                } else {
                    ok_count += 1;
                }
            }
            let truncated = err_count > MAX_ERRORS_REPORTED;
            Ok((filename, data_rows.len(), ok_count, err_count, truncated, errors))
        })
        .await
        .map_err(|e| format!("Dry run task failed: {}", e))??;

    let batch_id = new_id("imp");
    let now = Utc::now().timestamp();
    let report = ImportBatchReport {
        id: batch_id.clone(),
        profile_id: profile_id.clone(),
        kind: kind.clone(),
        filename: Some(filename.clone()),
        status: "dry_run".into(),
        rows_total: total,
        rows_ok: ok_count,
        rows_error: err_count,
        errors_truncated: truncated,
        errors,
        created: 0,
        updated: 0,
        skipped: 0,
        created_by: Some("user".into()),
        created_at: now,
    };
    let report_str = serde_json::to_string(&report).map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO shop_import_batches (id, profile_id, kind, filename, status, rows_total, rows_ok, rows_error, report_json, created_by, created_at) VALUES (?1, ?2, ?3, ?4, 'dry_run', ?5, ?6, ?7, ?8, 'user', ?9)",
        crate::turso_params![
            batch_id, profile_id, kind, filename,
            total as i64, ok_count as i64, err_count as i64, report_str, now
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(report)
}

#[tauri::command]
pub async fn shop_import_commit(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
    batch_id: String,
    file_path: String,
    mapping_json: String,
    skip_bad_rows: bool,
) -> Result<Value, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let mapping = parse_mapping(&mapping_json)?;

    // Verify batch belongs to profile and check error gate
    let mut rows = conn
        .query(
            "SELECT kind, filename, rows_error FROM shop_import_batches WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
            crate::turso_params![batch_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let r = rows.next().await.map_err(|e| e.to_string())?.ok_or("Import batch not found")?;
    let kind: String = r.get(0).map_err(|e| e.to_string())?;
    let filename: String = r.get(1).unwrap_or_default();
    let dry_errors: i64 = r.get(2).unwrap_or(0);

    if dry_errors > 0 && !skip_bad_rows {
        return Err(format!(
            "Dry run reported {} error row(s). Fix them or enable 'Skip bad rows' before committing.",
            dry_errors
        ));
    }

    let (job_id, cancel_flag) = state.job_manager.register("import").await;
    let jm = state.job_manager.clone();
    let jid_bg = job_id.clone();
    let batch_bg = batch_id.clone();
    let profile_bg = profile_id.clone();
    let db_bg = db.clone();

    emit_progress(&app, &jid_bg, "parsing", 5, "Parsing file…");

    tauri::async_runtime::spawn(async move {
        let parse_path = file_path.clone();
        let parsed = tokio::task::spawn_blocking(move || read_tabular_file(&parse_path)).await;
        let (_fname, _fmt, _size, headers, data_rows) = match parsed {
            Ok(Ok(v)) => v,
            Ok(Err(e)) => {
                emit_error(&app, &jid_bg, &e);
                jm.finish(&jid_bg).await;
                return;
            }
            Err(e) => {
                emit_error(&app, &jid_bg, &format!("Parse task failed: {}", e));
                jm.finish(&jid_bg).await;
                return;
            }
        };

        let conn_bg = match db_bg.conn() {
            Ok(c) => c,
            Err(e) => {
                emit_error(&app, &jid_bg, &e.to_string());
                jm.finish(&jid_bg).await;
                return;
            }
        };

        let headers_idx = header_index_map(&headers);
        let default_wh = get_default_warehouse_id(&conn_bg, &profile_bg).await;
        let total = data_rows.len();
        let mut created = 0usize;
        let mut updated = 0usize;
        let mut skipped = 0usize;
        let mut err_count = 0usize;
        let mut errors = Vec::new();
        let now = Utc::now().timestamp();
        let mut coa_acc: HashMap<String, String> = HashMap::new();
        if kind == "coa_mapping" {
            if let Some(obj) = load_config_json(&conn_bg, &profile_bg, COA_MAP_CONFIG_KEY).await.as_object() {
                for (k, v) in obj {
                    if let Some(s) = v.as_str() {
                        coa_acc.insert(k.clone(), s.to_string());
                    }
                }
            }
        }

        let mut cancelled = false;
        for (chunk_idx, chunk) in data_rows.chunks(IMPORT_CHUNK_SIZE).enumerate() {
            if JobManager::is_cancelled(&cancel_flag) {
                cancelled = true;
                break;
            }
            let base = chunk_idx * IMPORT_CHUNK_SIZE;
            for (offset, row) in chunk.iter().enumerate() {
                let row_no = base + offset + 1;
                if let Some(err) = validate_import_row(&kind, row_no, row, &headers_idx, &mapping) {
                    err_count += 1;
                    skipped += 1;
                    if errors.len() < MAX_ERRORS_REPORTED {
                        errors.push(err);
                    }
                    continue;
                }
                match upsert_import_row(
                    &conn_bg,
                    &profile_bg,
                    &kind,
                    row,
                    &headers_idx,
                    &mapping,
                    default_wh.as_deref(),
                    now,
                    &mut coa_acc,
                )
                .await
                {
                    Ok(true) => created += 1,
                    Ok(false) => updated += 1,
                    Err(msg) => {
                        err_count += 1;
                        if errors.len() < MAX_ERRORS_REPORTED {
                            errors.push(ImportRowError {
                                row: row_no,
                                field: "db".into(),
                                message: msg,
                                raw: row_snippet(row),
                            });
                        }
                    }
                }
            }
            let done = (base + chunk.len()).min(total);
            let pct = if total > 0 { ((done * 90) / total + 5).min(98) as u8 } else { 98 };
            emit_progress(
                &app,
                &jid_bg,
                "committing",
                pct,
                &format!("Processed {}/{} rows ({} created, {} updated, {} errors)", done, total, created, updated, err_count),
            );
        }

        if kind == "coa_mapping" && !cancelled {
            let map_val = Value::Object(
                coa_acc.into_iter().map(|(k, v)| (k, Value::String(v))).collect(),
            );
            let _ = save_config_json(&conn_bg, &profile_bg, COA_MAP_CONFIG_KEY, &map_val).await;
        }

        let final_status = if cancelled { "failed" } else { "committed" };
        let ok_count = created + updated;
        let report = ImportBatchReport {
            id: batch_bg.clone(),
            profile_id: profile_bg.clone(),
            kind,
            filename: Some(filename),
            status: final_status.into(),
            rows_total: total,
            rows_ok: ok_count,
            rows_error: err_count,
            errors_truncated: err_count > MAX_ERRORS_REPORTED,
            errors,
            created,
            updated,
            skipped,
            created_by: Some("user".into()),
            created_at: now,
        };
        if let Ok(rep_str) = serde_json::to_string(&report) {
            let _ = conn_bg
                .execute(
                    "UPDATE shop_import_batches SET status = ?1, rows_ok = ?2, rows_error = ?3, report_json = ?4 WHERE id = ?5 AND profile_id = ?6",
                    crate::turso_params![final_status.to_string(), ok_count as i64, err_count as i64, rep_str, batch_bg, profile_bg],
                )
                .await;
        }

        if cancelled {
            emit_error(&app, &jid_bg, "Import cancelled by user");
        } else {
            emit_progress(&app, &jid_bg, "done", 100, "Import complete");
            emit_done(&app, &jid_bg, serde_json::to_value(&report).unwrap_or(json!({})));
        }
        jm.finish(&jid_bg).await;
    });

    Ok(json!({ "job_id": job_id, "batch_id": batch_id }))
}

#[tauri::command]
pub async fn shop_list_import_batches(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
    limit: Option<i64>,
    offset: Option<i64>,
) -> Result<Vec<ImportBatchReport>, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let lim = limit.unwrap_or(50).clamp(1, 200);
    let off = offset.unwrap_or(0).max(0);
    let mut rows = conn
        .query(
            "SELECT id, profile_id, kind, filename, status, rows_total, rows_ok, rows_error, report_json, created_by, created_at FROM shop_import_batches WHERE profile_id = ?1 ORDER BY created_at DESC LIMIT ?2 OFFSET ?3",
            crate::turso_params![profile_id, lim, off],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    while let Ok(Some(r)) = rows.next().await {
        let rep_json: String = r.get(8).unwrap_or_default();
        if let Ok(mut rep) = serde_json::from_str::<ImportBatchReport>(&rep_json) {
            rep.status = r.get(4).unwrap_or(rep.status);
            rep.rows_total = r.get::<i64>(5).unwrap_or(rep.rows_total as i64).max(0) as usize;
            rep.rows_ok = r.get::<i64>(6).unwrap_or(rep.rows_ok as i64).max(0) as usize;
            rep.rows_error = r.get::<i64>(7).unwrap_or(rep.rows_error as i64).max(0) as usize;
            out.push(rep);
        } else {
            out.push(ImportBatchReport {
                id: r.get(0).unwrap_or_default(),
                profile_id: r.get(1).unwrap_or_default(),
                kind: r.get(2).unwrap_or_default(),
                filename: r.get(3).ok(),
                status: r.get(4).unwrap_or_default(),
                rows_total: r.get::<i64>(5).unwrap_or(0).max(0) as usize,
                rows_ok: r.get::<i64>(6).unwrap_or(0).max(0) as usize,
                rows_error: r.get::<i64>(7).unwrap_or(0).max(0) as usize,
                errors_truncated: false,
                errors: Vec::new(),
                created: 0,
                updated: 0,
                skipped: 0,
                created_by: r.get(9).ok(),
                created_at: r.get(10).unwrap_or(0),
            });
        }
    }
    Ok(out)
}

#[tauri::command]
pub async fn shop_get_import_error_csv(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
    batch_id: String,
) -> Result<String, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let mut rows = conn
        .query(
            "SELECT report_json FROM shop_import_batches WHERE id = ?1 AND profile_id = ?2 LIMIT 1",
            crate::turso_params![batch_id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;
    let r = rows.next().await.map_err(|e| e.to_string())?.ok_or("Import batch not found")?;
    let rep_json: String = r.get(0).unwrap_or_default();
    let rep: ImportBatchReport = serde_json::from_str(&rep_json).map_err(|e| e.to_string())?;
    Ok(format_error_csv(&rep.errors))
}

#[tauri::command]
pub async fn shop_get_import_mappings(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Value, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    Ok(load_config_json(&conn, &profile_id, MAPPINGS_CONFIG_KEY).await)
}

#[tauri::command]
pub async fn shop_save_import_mapping(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
    kind: String,
    name: String,
    mapping_json: String,
) -> Result<Value, String> {
    validate_kind(&kind)?;
    let _ = parse_mapping(&mapping_json)?;
    let clean_name = name.trim();
    if clean_name.is_empty() {
        return Err("Mapping preset name is required".into());
    }
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let mut all = load_config_json(&conn, &profile_id, MAPPINGS_CONFIG_KEY).await;
    if !all.is_object() {
        all = json!({});
    }
    let mapping_val: Value = serde_json::from_str(&mapping_json).map_err(|e| e.to_string())?;
    let root = all.as_object_mut().unwrap();
    let entry = root.entry(kind).or_insert_with(|| json!({}));
    if !entry.is_object() {
        *entry = json!({});
    }
    entry.as_object_mut().unwrap().insert(clean_name.to_string(), mapping_val);
    save_config_json(&conn, &profile_id, MAPPINGS_CONFIG_KEY, &all).await?;
    Ok(all)
}

#[tauri::command]
pub async fn shop_export_list_csv(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
    kind: String,
    dest_path: Option<String>,
) -> Result<ExportResult, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let (headers, sql, filename): (Vec<&str>, String, String) = match kind.as_str() {
        "items" => (
            vec!["source_ref", "sku", "name", "barcode", "hsn_sac_code", "price", "cost_price", "track_inventory", "is_active"],
            "SELECT COALESCE(source_ref,''), COALESCE(sku,''), name, COALESCE(barcode,''), COALESCE(hsn_sac_code,''), CAST(price AS TEXT), CAST(cost_price AS TEXT), CAST(track_inventory AS TEXT), CAST(is_active AS TEXT) FROM shop_items WHERE profile_id = ?1 ORDER BY name".into(),
            "items.csv".into(),
        ),
        "customers" => (
            vec!["source_ref", "name", "email", "phone", "gstin", "pan", "billing_addr", "city", "state", "country", "pincode", "credit_limit"],
            "SELECT COALESCE(source_ref,''), name, COALESCE(email,''), COALESCE(phone,''), COALESCE(gstin,''), COALESCE(pan,''), COALESCE(billing_addr,''), COALESCE(city,''), COALESCE(state,''), COALESCE(country,''), COALESCE(pincode,''), CAST(credit_limit AS TEXT) FROM shop_customers WHERE profile_id = ?1 ORDER BY name".into(),
            "customers.csv".into(),
        ),
        "vendors" => (
            vec!["source_ref", "name", "email", "phone", "gstin", "pan", "payment_terms", "credit_limit", "city", "state", "country"],
            "SELECT COALESCE(source_ref,''), name, COALESCE(email,''), COALESCE(phone,''), COALESCE(gstin,''), COALESCE(pan,''), payment_terms, CAST(credit_limit AS TEXT), COALESCE(city,''), COALESCE(state,''), COALESCE(country,'') FROM shop_vendors WHERE profile_id = ?1 ORDER BY name".into(),
            "vendors.csv".into(),
        ),
        "vendor_items" => (
            vec!["vendor_name", "item_sku", "item_name", "vendor_sku", "purchase_price", "min_order_qty"],
            "SELECT v.name, COALESCE(i.sku,''), i.name, COALESCE(vi.vendor_sku,''), CAST(vi.purchase_price AS TEXT), CAST(vi.min_order_qty AS TEXT) FROM shop_vendor_items vi JOIN shop_vendors v ON v.id = vi.vendor_id JOIN shop_items i ON i.id = vi.item_id WHERE vi.profile_id = ?1 ORDER BY v.name, i.name".into(),
            "vendor_items.csv".into(),
        ),
        "customer_items" => (
            vec!["customer_name", "item_sku", "item_name", "customer_sku", "customer_desc", "agreed_price"],
            "SELECT c.name, COALESCE(i.sku,''), i.name, ci.customer_sku, COALESCE(ci.customer_desc,''), COALESCE(CAST(ci.agreed_price AS TEXT),'') FROM shop_customer_items ci JOIN shop_customers c ON c.id = ci.customer_id JOIN shop_items i ON i.id = ci.item_id WHERE ci.profile_id = ?1 ORDER BY c.name, i.name".into(),
            "customer_items.csv".into(),
        ),
        "purchase_orders" | "sales_orders" | "vendor_bills" | "goods_receipts" | "invoices" => {
            let dt = match kind.as_str() {
                "purchase_orders" => "purchase_order",
                "sales_orders" => "sales_order",
                "vendor_bills" => "vendor_bill",
                "goods_receipts" => "goods_receipt",
                _ => "invoice",
            };
            (
                vec!["source_ref", "doc_type", "doc_number", "ref_number", "doc_date", "status", "subtotal", "tax_amount", "grand_total", "amount_paid", "amount_due", "source"],
                format!(
                    "SELECT COALESCE(source_ref,''), doc_type, doc_number, COALESCE(ref_number,''), datetime(doc_date,'unixepoch'), status, CAST(subtotal AS TEXT), CAST(tax_amount AS TEXT), CAST(grand_total AS TEXT), CAST(amount_paid AS TEXT), CAST(amount_due AS TEXT), source FROM shop_documents WHERE profile_id = ?1 AND doc_type = '{}' ORDER BY doc_date DESC",
                    dt
                ),
                format!("{}.csv", kind),
            )
        }
        "accounts" => (
            vec!["account_code", "name", "account_type", "account_subtype", "is_active"],
            "SELECT COALESCE(account_code,''), name, account_type, COALESCE(account_subtype,''), CAST(is_active AS TEXT) FROM fin_accounts WHERE profile_id = ?1 ORDER BY account_code, name".into(),
            "chart_of_accounts.csv".into(),
        ),
        _ => return Err(format!("Unsupported export kind '{}'", kind)),
    };

    let col_count = headers.len();
    let mut rows = conn
        .query(&sql, crate::turso_params![profile_id])
        .await
        .map_err(|e| e.to_string())?;
    let mut data: Vec<Vec<String>> = Vec::new();
    while let Ok(Some(r)) = rows.next().await {
        let mut vals = Vec::with_capacity(col_count);
        for i in 0..col_count {
            vals.push(r.get::<String>(i as i32).unwrap_or_default());
        }
        data.push(vals);
    }
    let row_count = data.len();
    let csv = rows_to_csv(&headers, &data);

    if let Some(path_str) = dest_path.filter(|s| !s.trim().is_empty()) {
        let path_owned = path_str.clone();
        let csv_owned = csv.clone();
        tokio::task::spawn_blocking(move || std::fs::write(&path_owned, csv_owned))
            .await
            .map_err(|e| format!("Write task failed: {}", e))?
            .map_err(|e| format!("Failed writing CSV to '{}': {}", path_str, e))?;
        Ok(ExportResult {
            kind,
            filename,
            row_count,
            path: Some(path_str),
            csv: None,
        })
    } else {
        Ok(ExportResult {
            kind,
            filename,
            row_count,
            path: None,
            csv: Some(csv),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_delimited_rfc4180() {
        let input = "\u{feff}sku,name,price\r\n\"A-1\",\"Widget, \"\"Pro\"\"\",199.50\r\n\r\nB-2,Basic,49\n";
        let rows = parse_delimited(input, ',');
        assert_eq!(rows.len(), 3);
        assert_eq!(rows[0], vec!["sku", "name", "price"]);
        assert_eq!(rows[1], vec!["A-1", "Widget, \"Pro\"", "199.50"]);
        assert_eq!(rows[2], vec!["B-2", "Basic", "49"]);
    }

    #[test]
    fn test_validate_import_row_items_and_ap() {
        let headers = vec!["name".to_string(), "price".to_string(), "amount".to_string(), "source_ref".to_string()];
        let idx = header_index_map(&headers);
        let map = HashMap::new();

        assert!(validate_import_row("items", 1, &["Widget".into(), "100".into(), "".into(), "".into()], &idx, &map).is_none());
        assert!(validate_import_row("items", 2, &["".into(), "100".into(), "".into(), "".into()], &idx, &map).is_some());
        assert!(validate_import_row("items", 3, &["Widget".into(), "abc".into(), "".into(), "".into()], &idx, &map).is_some());
        assert!(validate_import_row("open_ap", 1, &["".into(), "".into(), "500.25".into(), "AP-1".into()], &idx, &map).is_none());
        assert!(validate_import_row("open_ap", 2, &["".into(), "".into(), "-5".into(), "AP-2".into()], &idx, &map).is_some());
    }

    #[test]
    fn test_format_error_csv_escapes_commas_and_quotes() {
        let errs = vec![ImportRowError {
            row: 4,
            field: "price".into(),
            message: "Bad value \"x,y\"".into(),
            raw: "a,b".into(),
        }];
        let csv = format_error_csv(&errs);
        assert!(csv.contains("4,price,\"Bad value \"\"x,y\"\"\",\"a,b\""));
    }

    #[test]
    fn test_parse_number_and_date() {
        assert_eq!(parse_number("₹1,250.50"), Some(1250.5));
        assert_eq!(parse_number("  "), None);
        assert!(parse_date_ts("2026-12-31").is_some());
        assert!(parse_date_ts("31/12/2026").is_some());
        assert!(parse_date_ts("not-a-date").is_none());
    }
}

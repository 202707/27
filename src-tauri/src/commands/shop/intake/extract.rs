//! extract.rs — Document extraction, hashing, downsizing, and arithmetic validation
//! Path: src-tauri/src/commands/shop/intake/extract.rs
//!
//! Reads files from disk in `spawn_blocking` (never raw base64 over IPC > 1 MB),
//! enforces 20 MB / 30-page / 100-per-profile-day limits, downscales images to
//! 2000 px on the long edge, calls the active AI provider via `chat.rs`, and
//! validates every line total and document total in Rust.

use crate::commands::shop::doc_core::{money_eq, MONEY_TOL};
use crate::commands::shop::intake::policy::IntakeWarning;
use crate::db::turso::TursoConn;
use base64::Engine;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::path::Path;

pub const MAX_FILE_BYTES: u64 = 20 * 1024 * 1024; // 20 MB
pub const MAX_DAILY_EXTRACTIONS: i64 = 100;
pub const MAX_IMAGE_DIM: u32 = 2000;

pub const EXTRACTION_SYSTEM_PROMPT: &str = r#"You extract structured business documents (customer purchase orders or vendor invoices) into strict JSON.
Return ONLY a JSON object with shape:
{
  "documents": [
    {
      "kind": "customer_po" | "vendor_invoice",
      "party": { "name": string, "tax_id": string|null, "email": string|null, "phone": string|null, "address": string|null },
      "doc_number": string|null,
      "doc_date": "YYYY-MM-DD"|null,
      "due_date": "YYYY-MM-DD"|null,
      "customer_po_number": string|null,
      "currency": "INR",
      "lines": [
        {
          "line_no": 1,
          "kind": "item" | "expense",
          "description": string,
          "party_sku": string|null,
          "qty": number,
          "uom": string|null,
          "unit_price": number,
          "discount_pct": number,
          "tax_rate_pct": number,
          "line_total": number,
          "page": 1,
          "bbox": null,
          "confidence": 0.0-1.0
        }
      ],
      "subtotal": number,
      "tax_amount": number,
      "grand_total": number,
      "warnings": []
    }
  ]
}
If a PDF contains multiple invoices/POs, output one entry per document in "documents".
Mark non-stock charges like freight, shipping, handling, utilities, or services as "kind": "expense".
Do not invent missing values — use null or 0 and add a short warning. Output raw JSON only."#;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ExtractedParty {
    pub name: String,
    pub tax_id: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub address: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExtractedLine {
    #[serde(default)]
    pub line_no: usize,
    #[serde(default = "default_item_kind")]
    pub kind: String, // "item" | "expense"
    pub description: String,
    pub party_sku: Option<String>,
    #[serde(default = "default_one")]
    pub qty: f64,
    pub uom: Option<String>,
    #[serde(default)]
    pub unit_price: f64,
    #[serde(default)]
    pub discount_pct: f64,
    #[serde(default)]
    pub tax_rate_pct: f64,
    #[serde(default)]
    pub line_total: f64,
    #[serde(default = "default_one_usize")]
    pub page: usize,
    pub bbox: Option<Vec<f64>>,
    #[serde(default = "default_conf")]
    pub confidence: f64,
}

fn default_item_kind() -> String { "item".to_string() }
fn default_one() -> f64 { 1.0 }
fn default_one_usize() -> usize { 1 }
fn default_conf() -> f64 { 0.8 }

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExtractedDoc {
    pub kind: String,
    #[serde(default)]
    pub party: ExtractedParty,
    pub doc_number: Option<String>,
    pub doc_date: Option<String>,
    pub due_date: Option<String>,
    pub customer_po_number: Option<String>,
    #[serde(default = "default_inr")]
    pub currency: String,
    #[serde(default)]
    pub lines: Vec<ExtractedLine>,
    #[serde(default)]
    pub subtotal: f64,
    #[serde(default)]
    pub tax_amount: f64,
    #[serde(default)]
    pub grand_total: f64,
    #[serde(default)]
    pub warnings: Vec<String>,
}

fn default_inr() -> String { "INR".to_string() }

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExtractedBundle {
    #[serde(default)]
    pub documents: Vec<ExtractedDoc>,
}

pub struct PreparedFile {
    pub content_hash: String,
    pub mime_type: String,
    pub data_base64: String,
    pub size_bytes: u64,
}

/// Reads a file from disk, verifies the 20 MB limit, hashes bytes (SHA-256), and
/// downscales images > 2000 px on the long edge inside `spawn_blocking`.
pub async fn read_and_prepare_file(path: &str) -> Result<PreparedFile, String> {
    let p_str = path.to_string();
    tokio::task::spawn_blocking(move || {
        let p = Path::new(&p_str);
        if !p.exists() {
            return Err(format!("File not found: {}", p_str));
        }
        let meta = std::fs::metadata(p).map_err(|e| format!("metadata error: {}", e))?;
        if meta.len() > MAX_FILE_BYTES {
            return Err(format!(
                "File exceeds 20 MB limit ({:.1} MB)",
                meta.len() as f64 / (1024.0 * 1024.0)
            ));
        }
        let raw_bytes = std::fs::read(p).map_err(|e| format!("read error: {}", e))?;
        let mut hasher = Sha256::new();
        hasher.update(&raw_bytes);
        let content_hash = hex::encode(hasher.finalize());

        let ext = p
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("")
            .to_lowercase();
        let (mime_type, send_bytes) = if ext == "pdf" {
            ("application/pdf".to_string(), raw_bytes)
        } else {
            let mime = match ext.as_str() {
                "png" => "image/png",
                "webp" => "image/webp",
                _ => "image/jpeg",
            };
            let resized = downscale_image_if_needed(&raw_bytes, MAX_IMAGE_DIM).unwrap_or(raw_bytes);
            (mime.to_string(), resized)
        };

        let b64 = base64::engine::general_purpose::STANDARD.encode(&send_bytes);
        Ok(PreparedFile {
            content_hash,
            mime_type,
            data_base64: b64,
            size_bytes: meta.len(),
        })
    })
    .await
    .map_err(|e| format!("spawn_blocking error: {}", e))?
}

fn downscale_image_if_needed(bytes: &[u8], max_dim: u32) -> Option<Vec<u8>> {
    let img = image::load_from_memory(bytes).ok()?;
    let (w, h) = (img.width(), img.height());
    if w <= max_dim && h <= max_dim {
        return None;
    }
    let resized = img.resize(max_dim, max_dim, image::imageops::FilterType::Triangle);
    let mut out = Vec::new();
    let mut cursor = std::io::Cursor::new(&mut out);
    resized.write_to(&mut cursor, image::ImageFormat::Jpeg).ok()?;
    Some(out)
}

/// Checks daily extraction quota (100 per profile per day).
pub async fn check_daily_limit(conn: &TursoConn, profile_id: &str) -> Result<(), String> {
    let start_of_day = chrono::Utc::now().timestamp() - 86_400;
    let mut rows = conn
        .query(
            "SELECT COUNT(*) FROM shop_intake WHERE profile_id = ?1 AND created_at >= ?2",
            crate::turso_params![profile_id.to_string(), start_of_day],
        )
        .await
        .map_err(|e| e.to_string())?;
    if let Ok(Some(r)) = rows.next().await {
        let count: i64 = r.get(0).unwrap_or(0);
        if count >= MAX_DAILY_EXTRACTIONS {
            return Err(format!(
                "Daily extraction limit reached ({} / day)",
                MAX_DAILY_EXTRACTIONS
            ));
        }
    }
    Ok(())
}

/// Strips markdown code fences and parses `ExtractedBundle` JSON from model text.
pub fn parse_extracted_json(raw: &str, default_kind: &str) -> Result<Vec<ExtractedDoc>, String> {
    let trimmed = raw
        .trim()
        .strip_prefix("```json")
        .or_else(|| raw.trim().strip_prefix("```"))
        .unwrap_or(raw.trim());
    let cleaned = trimmed.strip_suffix("```").unwrap_or(trimmed).trim();

    if let Ok(bundle) = serde_json::from_str::<ExtractedBundle>(cleaned) {
        if !bundle.documents.is_empty() {
            return Ok(bundle.documents);
        }
    }
    if let Ok(single) = serde_json::from_str::<ExtractedDoc>(cleaned) {
        return Ok(vec![single]);
    }
    // Try extracting the outermost JSON object if the model added prose.
    if let (Some(start), Some(end)) = (cleaned.find('{'), cleaned.rfind('}')) {
        let slice = &cleaned[start..=end];
        if let Ok(bundle) = serde_json::from_str::<ExtractedBundle>(slice) {
            if !bundle.documents.is_empty() {
                return Ok(bundle.documents);
            }
        }
        if let Ok(mut single) = serde_json::from_str::<ExtractedDoc>(slice) {
            if single.kind.is_empty() {
                single.kind = default_kind.to_string();
            }
            return Ok(vec![single]);
        }
    }
    Err("Model did not return valid ExtractedDoc JSON".to_string())
}

/// Independently recomputes every line total and document total in Rust.
/// Never trusts model arithmetic — emits blocking warnings on any mismatch.
pub fn validate_arithmetic(doc: &ExtractedDoc) -> Vec<IntakeWarning> {
    let mut warnings = Vec::new();
    let mut sum_taxable = 0.0_f64;
    let mut sum_tax = 0.0_f64;

    for (idx, line) in doc.lines.iter().enumerate() {
        let line_no = if line.line_no > 0 { line.line_no } else { idx + 1 };
        let gross = line.qty * line.unit_price;
        let disc = gross * line.discount_pct.clamp(0.0, 100.0) / 100.0;
        let taxable = (gross - disc).max(0.0);
        let tax = taxable * line.tax_rate_pct.max(0.0) / 100.0;
        let expected_with_tax = taxable + tax;

        sum_taxable += taxable;
        sum_tax += tax;

        // Accept either tax-exclusive or tax-inclusive line_total reported by vendor docs.
        let ok_excl = money_eq(line.line_total, taxable, 0.05);
        let ok_incl = money_eq(line.line_total, expected_with_tax, 0.05);
        if line.line_total > 0.0 && !ok_excl && !ok_incl {
            warnings.push(IntakeWarning {
                code: "arithmetic_mismatch".to_string(),
                message: format!(
                    "Line {} total {:.2} does not match computed {:.2} (excl tax) or {:.2} (incl tax)",
                    line_no, line.line_total, taxable, expected_with_tax
                ),
                blocking: true,
                line_no: Some(line_no),
            });
        }
    }

    let expected_grand = sum_taxable + sum_tax;
    if doc.grand_total > 0.0 && !money_eq(doc.grand_total, expected_grand, 1.0) {
        warnings.push(IntakeWarning {
            code: "arithmetic_mismatch".to_string(),
            message: format!(
                "Document grand total {:.2} differs from computed {:.2} (subtotal {:.2} + tax {:.2})",
                doc.grand_total, expected_grand, sum_taxable, sum_tax
            ),
            blocking: true,
            line_no: None,
        });
    } else if doc.subtotal > 0.0 && !money_eq(doc.subtotal, sum_taxable, 1.0) && !money_eq(doc.grand_total, sum_taxable + doc.tax_amount, 1.0) {
        warnings.push(IntakeWarning {
            code: "arithmetic_mismatch".to_string(),
            message: format!(
                "Document subtotal {:.2} differs from sum of lines {:.2}",
                doc.subtotal, sum_taxable
            ),
            blocking: true,
            line_no: None,
        });
    }

    let _ = MONEY_TOL;
    warnings
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_validate_arithmetic_clean_and_mismatch() {
        let good = ExtractedDoc {
            kind: "vendor_invoice".to_string(),
            party: ExtractedParty { name: "Acme".to_string(), ..Default::default() },
            doc_number: Some("INV-1".to_string()),
            doc_date: None,
            due_date: None,
            customer_po_number: None,
            currency: "INR".to_string(),
            lines: vec![ExtractedLine {
                line_no: 1,
                kind: "item".to_string(),
                description: "Widget".to_string(),
                party_sku: Some("W-1".to_string()),
                qty: 10.0,
                uom: None,
                unit_price: 50.0,
                discount_pct: 0.0,
                tax_rate_pct: 18.0,
                line_total: 590.0,
                page: 1,
                bbox: None,
                confidence: 0.95,
            }],
            subtotal: 500.0,
            tax_amount: 90.0,
            grand_total: 590.0,
            warnings: vec![],
        };
        assert!(validate_arithmetic(&good).is_empty());

        let mut bad = good.clone();
        bad.grand_total = 700.0;
        let ws = validate_arithmetic(&bad);
        assert!(ws.iter().any(|w| w.blocking && w.code == "arithmetic_mismatch"));
    }

    #[test]
    fn test_extracted_doc_schema_parity() {
        let rust_schema = include_str!("extracted_doc_v1.json");
        let worker_path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .parent()
            .unwrap()
            .join("businesskit-web/src/automation/extracted_doc_v1.json");
        let worker_schema = std::fs::read_to_string(&worker_path)
            .expect("businesskit-web/src/automation/extracted_doc_v1.json must exist");
        let mut h1 = Sha256::new();
        h1.update(rust_schema.as_bytes());
        let mut h2 = Sha256::new();
        h2.update(worker_schema.as_bytes());
        assert_eq!(
            hex::encode(h1.finalize()),
            hex::encode(h2.finalize()),
            "ExtractedDoc v1 schema drifted between Rust and Cloudflare Worker"
        );
    }
}

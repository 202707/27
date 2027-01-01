//! prepare.rs — Build prepared drafts, queue approvals, and approve into real docs
//! Path: src-tauri/src/commands/shop/intake/prepare.rs
//!
//! Converts an `ExtractedDoc` into a reviewable `PreparedDraft`, runs party/item/GL
//! matching and duplicate/tolerance checks, evaluates `doc_policy`, and creates an
//! `agent_tasks` notification row (`task_type = 'doc_intake'`, `awaiting_approval`)
//! when human review is required.

use crate::commands::shop::doc_core::{find_duplicate_vendor_invoice, get_doc_policy_inner};
use crate::commands::shop::intake::extract::{validate_arithmetic, ExtractedDoc};
use crate::commands::shop::intake::gl_suggest::{is_valid_gl_account, suggest_gl_account};
use crate::commands::shop::intake::matcher::{match_items, match_party, MatchCandidate};
use crate::commands::shop::intake::policy::{evaluate_policy, IntakeWarning, PolicyDecision};
use crate::db::turso::TursoConn;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use serde_json::json;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PreparedItemLine {
    pub line_no: usize,
    pub item_id: Option<String>,
    pub item_name: Option<String>,
    pub description: String,
    pub party_sku: Option<String>,
    pub qty: f64,
    pub unit_price: f64,
    pub discount_pct: f64,
    pub tax_rate_pct: f64,
    pub line_total: f64,
    pub match_type: String,
    pub confidence: f64,
    pub candidates: Vec<MatchCandidate>,
    pub page: usize,
    pub bbox: Option<Vec<f64>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PreparedExpenseLine {
    pub line_no: usize,
    pub description: String,
    pub gl_account_id: Option<String>,
    pub gl_account_name: Option<String>,
    pub gl_source: String,
    pub auto_accepted: bool,
    pub amount: f64,
    pub tax_rate_pct: f64,
    pub line_total: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PreparedDraft {
    pub kind: String,
    pub party_id: Option<String>,
    pub party_name: String,
    pub party_match_type: String,
    pub party_candidates: Vec<MatchCandidate>,
    pub doc_number: Option<String>,
    pub doc_date: Option<String>,
    pub due_date: Option<String>,
    pub customer_po_number: Option<String>,
    pub currency: String,
    pub lines: Vec<PreparedItemLine>,
    pub expense_lines: Vec<PreparedExpenseLine>,
    pub grand_total: f64,
}

pub struct PrepareOutput {
    pub prepared: PreparedDraft,
    pub warnings: Vec<IntakeWarning>,
    pub decision: PolicyDecision,
    pub party_id: Option<String>,
    pub duplicate_of: Option<String>,
}

/// Runs matching, GL suggestions, duplicate check, arithmetic check, and policy evaluation.
pub async fn prepare_intake_doc(
    conn: &TursoConn,
    profile_id: &str,
    intake_id: &str,
    kind: &str,
    doc: &ExtractedDoc,
) -> Result<PrepareOutput, String> {
    let policy = get_doc_policy_inner(conn, profile_id).await?;
    let mut warnings = validate_arithmetic(doc);
    for w in &doc.warnings {
        warnings.push(IntakeWarning {
            code: "model_warning".to_string(),
            message: w.clone(),
            blocking: false,
            line_no: None,
        });
    }

    // 1. Party match
    let pm = match_party(conn, profile_id, kind, doc).await;
    if pm.party_id.is_none() {
        warnings.push(IntakeWarning {
            code: "unknown_party".to_string(),
            message: format!(
                "{} '{}' not found in directory",
                if kind == "customer_po" { "Customer" } else { "Vendor" },
                doc.party.name
            ),
            blocking: true,
            line_no: None,
        });
    }

    // 2. Duplicate vendor invoice check
    let mut duplicate_of = None;
    if kind == "vendor_invoice" {
        if let Ok(Some((dup_id, dup_num))) = find_duplicate_vendor_invoice(
            conn,
            profile_id,
            pm.party_id.as_deref(),
            doc.doc_number.as_deref(),
            None,
        )
        .await
        {
            duplicate_of = Some(dup_id);
            warnings.push(IntakeWarning {
                code: "duplicate_invoice".to_string(),
                message: format!(
                    "Vendor invoice '{}' already exists as {}",
                    doc.doc_number.as_deref().unwrap_or(""),
                    dup_num
                ),
                blocking: true,
                line_no: None,
            });
        }
    }

    // 3. Item matches (batched)
    let item_matches = match_items(conn, profile_id, kind, pm.party_id.as_deref(), doc).await;
    let im_by_no: std::collections::HashMap<usize, _> =
        item_matches.into_iter().map(|m| (m.line_no, m)).collect();

    let mut prepared_lines = Vec::new();
    let mut prepared_expenses = Vec::new();

    for (idx, l) in doc.lines.iter().enumerate() {
        let line_no = if l.line_no > 0 { l.line_no } else { idx + 1 };
        if l.kind == "expense" && kind == "vendor_invoice" {
            let sug = suggest_gl_account(conn, profile_id, pm.party_id.as_deref(), &l.description).await;
            let valid = match sug.gl_account_id.as_deref() {
                Some(id) => is_valid_gl_account(conn, profile_id, id).await,
                None => false,
            };
            if !valid || !sug.auto_accepted {
                warnings.push(IntakeWarning {
                    code: if valid { "gl_confirm".to_string() } else { "missing_gl".to_string() },
                    message: format!("Expense line {} ('{}') needs confirmed GL account", line_no, l.description),
                    blocking: true,
                    line_no: Some(line_no),
                });
            }
            let amt = if l.line_total > 0.0 { l.line_total } else { l.qty * l.unit_price };
            prepared_expenses.push(PreparedExpenseLine {
                line_no,
                description: l.description.clone(),
                gl_account_id: if valid { sug.gl_account_id } else { None },
                gl_account_name: if valid { sug.gl_account_name } else { None },
                gl_source: sug.gl_source,
                auto_accepted: valid && sug.auto_accepted,
                amount: amt,
                tax_rate_pct: l.tax_rate_pct,
                line_total: amt * (1.0 + l.tax_rate_pct.max(0.0) / 100.0),
            });
            continue;
        }

        let m = im_by_no.get(&line_no);
        let match_type = m.map(|x| x.match_type.clone()).unwrap_or_else(|| "unmatched".to_string());
        let item_id = m.and_then(|x| x.item_id.clone());
        let item_name = m.and_then(|x| x.item_name.clone());
        let confidence = m.map(|x| x.confidence).unwrap_or(0.0);
        let candidates = m.map(|x| x.candidates.clone()).unwrap_or_default();

        if item_id.is_none() || match_type == "fuzzy" {
            warnings.push(IntakeWarning {
                code: if item_id.is_none() { "unmatched_item".to_string() } else { "fuzzy_item".to_string() },
                message: format!(
                    "Line {} ('{}') is {}",
                    line_no,
                    l.description,
                    if item_id.is_none() { "unmatched" } else { "a fuzzy match — please confirm" }
                ),
                blocking: true,
                line_no: Some(line_no),
            });
        }

        prepared_lines.push(PreparedItemLine {
            line_no,
            item_id,
            item_name,
            description: l.description.clone(),
            party_sku: l.party_sku.clone(),
            qty: l.qty,
            unit_price: l.unit_price,
            discount_pct: l.discount_pct,
            tax_rate_pct: l.tax_rate_pct,
            line_total: l.line_total,
            match_type,
            confidence,
            candidates,
            page: l.page,
            bbox: l.bbox.clone(),
        });
    }

    let decision = evaluate_policy(&policy, kind, doc.grand_total, &warnings);
    let prepared = PreparedDraft {
        kind: kind.to_string(),
        party_id: pm.party_id.clone(),
        party_name: pm.party_name.unwrap_or_else(|| doc.party.name.clone()),
        party_match_type: pm.match_type,
        party_candidates: pm.candidates,
        doc_number: doc.doc_number.clone(),
        doc_date: doc.doc_date.clone(),
        due_date: doc.due_date.clone(),
        customer_po_number: doc.customer_po_number.clone(),
        currency: doc.currency.clone(),
        lines: prepared_lines,
        expense_lines: prepared_expenses,
        grand_total: doc.grand_total,
    };

    // Create NotificationBell task when review is required
    if decision == PolicyDecision::Review {
        let _ = enqueue_intake_review_task(conn, profile_id, intake_id, kind, &prepared, &warnings).await;
    }

    Ok(PrepareOutput {
        prepared,
        warnings,
        decision,
        party_id: pm.party_id,
        duplicate_of,
    })
}

pub async fn enqueue_intake_review_task(
    conn: &TursoConn,
    profile_id: &str,
    intake_id: &str,
    kind: &str,
    prepared: &PreparedDraft,
    warnings: &[IntakeWarning],
) -> Result<(), String> {
    let task_id = format!("task_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    let now = Utc::now().timestamp();
    let title = format!(
        "Review {} from {}",
        if kind == "customer_po" { "Customer PO" } else { "Vendor Invoice" },
        if prepared.party_name.trim().is_empty() { "unknown party" } else { &prepared.party_name }
    );
    let input = json!({
        "intake_id": intake_id,
        "kind": kind,
        "party_name": prepared.party_name,
        "grand_total": prepared.grand_total,
        "warnings_count": warnings.len(),
        "review_route": "/dashboard/shop/intake/",
    })
    .to_string();
    let _ = conn
        .execute(
            "INSERT OR IGNORE INTO agent_tasks \
             (id, agent_id, profile_id, title, input, status, task_type, source_id, idempotency_key, created_at, updated_at) \
             VALUES (?1, 'shop', ?2, ?3, ?4, 'awaiting_approval', 'doc_intake', ?5, ?6, ?7, ?7)",
            crate::turso_params![
                task_id,
                profile_id.to_string(),
                title,
                input,
                intake_id.to_string(),
                format!("intake_review:{}", intake_id),
                now
            ],
        )
        .await;
    Ok(())
}

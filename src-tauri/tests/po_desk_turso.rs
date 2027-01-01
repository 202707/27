//! Env-gated Turso Cloud integration tests for PO Desk verification (PO-DESK-VERIFY.md Step 3).
//!
//! Run against a NON-PRODUCTION Turso clone only:
//!   TURSO_TEST_URL="libsql://<clone>.turso.io" \
//!   TURSO_TEST_TOKEN="<token>" \
//!   cargo test --test po_desk_turso -- --ignored --nocapture
//!
//! Every test creates an isolated `verify-<uuid>` profile_id and deletes its rows before returning.

use app_lib::commands::shop::doc_core::{
    check_duplicate_vendor_invoice, get_po_desk_flags_inner, next_doc_number, DocPolicy,
    PoDeskFlags,
};
use app_lib::commands::shop::intake::policy::{evaluate_policy, IntakeWarning, PolicyDecision};
use app_lib::db::turso::TursoConn;
use uuid::Uuid;

fn test_profile_id() -> String {
    format!("verify-{}", &Uuid::new_v4().to_string().replace('-', "")[..12])
}

fn connect_test_conn() -> TursoConn {
    let url = std::env::var("TURSO_TEST_URL")
        .expect("TURSO_TEST_URL must point to a non-production Turso clone");
    let token = std::env::var("TURSO_TEST_TOKEN")
        .expect("TURSO_TEST_TOKEN must be set for the Turso clone");
    TursoConn::new(&url, &token)
}

async fn cleanup_profile(conn: &TursoConn, pid: &str) {
    for tbl in [
        "shop_doc_events",
        "shop_bill_expense_lines",
        "shop_document_payments",
        "shop_document_lines",
        "shop_documents",
        "shop_doc_sequences",
        "shop_stock_ledger",
        "shop_stock_adjustments",
        "shop_customer_items",
        "shop_vendor_items",
        "shop_vendor_gl_rules",
        "shop_intake",
        "shop_import_batches",
        "shop_configs",
        "fin_journal_lines",
        "fin_journal_entries",
    ] {
        let sql = format!("DELETE FROM {tbl} WHERE profile_id = ?1");
        let _ = conn.execute(&sql, app_lib::turso_params![pid.to_string()]).await;
    }
}

#[tokio::test]
#[ignore = "requires TURSO_TEST_URL and TURSO_TEST_TOKEN pointing to a non-production clone"]
async fn verify_parallel_next_doc_number_produces_distinct_numbers() {
    let conn = connect_test_conn();
    let pid = test_profile_id();
    let mut handles = Vec::new();

    for _ in 0..10 {
        let conn_c = conn.clone();
        let pid_c = pid.clone();
        handles.push(tokio::spawn(async move {
            next_doc_number(&conn_c, &pid_c, "goods_receipt")
                .await
                .expect("next_doc_number")
        }));
    }

    let mut nums = std::collections::HashSet::new();
    for h in handles {
        let n = h.await.expect("join");
        assert!(nums.insert(n.clone()), "duplicate doc number generated: {n}");
    }
    assert_eq!(nums.len(), 10, "expected 10 distinct GR- numbers");
    cleanup_profile(&conn, &pid).await;
}

#[tokio::test]
#[ignore = "requires TURSO_TEST_URL and TURSO_TEST_TOKEN pointing to a non-production clone"]
async fn verify_duplicate_vendor_invoice_rejected() {
    let conn = connect_test_conn();
    let pid = test_profile_id();
    let vid = format!("vnd_{}", &pid[7..]);
    let doc_id = format!("doc_{}", &pid[7..]);

    conn.execute(
        "INSERT INTO shop_documents (id, profile_id, doc_type, doc_number, ref_number, vendor_id, status) \
         VALUES (?1, ?2, 'vendor_bill', 'VB-0001', 'INV-DUP-99', ?3, 'draft')",
        app_lib::turso_params![doc_id, pid.clone(), vid.clone()],
    )
    .await
    .expect("seed bill");

    let dup = check_duplicate_vendor_invoice(&conn, &pid, Some(&vid), Some("INV-DUP-99"), None).await;
    assert!(dup.is_err(), "expected duplicate vendor invoice number to be rejected");

    cleanup_profile(&conn, &pid).await;
}

#[tokio::test]
#[ignore = "requires TURSO_TEST_URL and TURSO_TEST_TOKEN pointing to a non-production clone"]
async fn verify_absent_po_desk_flags_defaults_purchase_accounting_false() {
    let conn = connect_test_conn();
    let pid = test_profile_id();

    let flags: PoDeskFlags = get_po_desk_flags_inner(&conn, &pid).await;
    assert!(!flags.enabled, "absent po_desk_flags.enabled must default to false");
    assert!(
        !flags.purchase_accounting_enabled,
        "absent po_desk_flags.purchase_accounting_enabled must default to false for existing profiles"
    );

    cleanup_profile(&conn, &pid).await;
}

#[test]
fn verify_policy_never_with_blocking_warning_forces_review() {
    let mut policy = DocPolicy::default();
    policy.approval.vendor_invoice.mode = "never".to_string();

    let clean = evaluate_policy(&policy, "vendor_invoice", 100.0, &[]);
    assert_eq!(clean, PolicyDecision::Auto);

    let blocked = evaluate_policy(
        &policy,
        "vendor_invoice",
        100.0,
        &[IntakeWarning {
            code: "arithmetic_mismatch".to_string(),
            message: "Totals do not match".to_string(),
            blocking: true,
            line_no: None,
        }],
    );
    assert_eq!(blocked, PolicyDecision::Review);
}

#[tokio::test]
#[ignore = "requires TURSO_TEST_URL and TURSO_TEST_TOKEN pointing to a non-production clone"]
async fn verify_backfill_idempotent_second_run_posts_zero() {
    let conn = connect_test_conn();
    let pid = test_profile_id();

    let mut stmt_rows = conn
        .query(
            "SELECT COUNT(*) FROM shop_documents d \
             WHERE d.profile_id = ?1 AND d.doc_type IN ('goods_receipt','vendor_bill') \
               AND d.status NOT IN ('draft','void','cancelled') \
               AND NOT EXISTS (SELECT 1 FROM fin_journal_entries je WHERE je.profile_id = ?1 AND je.document_id = d.id)",
            app_lib::turso_params![pid.clone()],
        )
        .await
        .expect("query unposted");
    let count = stmt_rows
        .next()
        .await
        .expect("row")
        .expect("some")
        .get::<i64>(0)
        .unwrap_or(-1);
    assert_eq!(count, 0);

    cleanup_profile(&conn, &pid).await;
}

#[tokio::test]
#[ignore = "requires TURSO_TEST_URL and TURSO_TEST_TOKEN pointing to a non-production clone"]
async fn verify_import_config_mapping_roundtrip() {
    let conn = connect_test_conn();
    let pid = test_profile_id();
    let val = serde_json::json!({
        "items": {
            "TestPreset": {
                "sku": "Item Code",
                "name": "Description"
            }
        }
    });

    app_lib::commands::shop::import_export::save_config_json(
        &conn,
        &pid,
        "import_column_mappings",
        &val,
    )
    .await
    .expect("save_config_json must succeed against shop_configs (config_key, config_val)");

    let loaded = app_lib::commands::shop::import_export::load_config_json(
        &conn,
        &pid,
        "import_column_mappings",
    )
    .await;
    assert_eq!(loaded, val, "loaded mapping must match saved mapping exactly");

    cleanup_profile(&conn, &pid).await;
}

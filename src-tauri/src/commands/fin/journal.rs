// src-tauri/src/commands/fin/journal.rs
//
// Journal entry commands — Phase 4, Step 5.
//
// Public commands (read-only — users cannot create/edit entries manually):
//   fin_list_journal_entries  — paginated list for accountant view
//   fin_get_journal_entry     — one entry + its lines
//
// Internal function (called from billing.rs, payments.rs, expenses.rs):
//   post_journal_entry        — creates entry + lines; validates debit == credit

use crate::AppState;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;

// ── Types ─────────────────────────────────────────────────────────────────────

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct JournalEntry {
    pub id: String,
    pub profile_id: String,
    pub entry_date: i64,
    pub narration: String,
    pub document_id: Option<String>,
    pub entry_type: String,
    pub is_reconciled: i64,
    pub total_debit: f64,
    pub total_credit: f64,
    pub lines: Vec<JournalLine>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct JournalLine {
    pub id: String,
    pub account_id: String,
    pub account_name: Option<String>,
    pub debit: f64,
    pub credit: f64,
    pub description: Option<String>,
}

#[derive(Debug, Clone)]
pub struct PostLine {
    pub account_code: &'static str, // e.g. "1100" = Accounts Receivable
    pub debit: f64,
    pub credit: f64,
    pub description: Option<String>,
}

// ── post_journal_entry (internal) ─────────────────────────────────────────────

pub async fn post_journal_entry(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    narration: &str,
    document_id: Option<&str>,
    lines: &[(String, f64, f64, Option<String>)], // (account_id, debit, credit, desc)
) -> Result<String, String> {
    let now = Utc::now().timestamp();

    // Validate debits == credits
    let total_debit: f64 = lines.iter().map(|(_, d, _, _)| d).sum();
    let total_credit: f64 = lines.iter().map(|(_, _, c, _)| c).sum();
    let diff = (total_debit - total_credit).abs();
    if diff > 0.001 {
        return Err(format!(
            "Journal entry unbalanced: debit={:.2} credit={:.2}",
            total_debit, total_credit
        ));
    }

    let entry_id = format!(
        "je-{:x}-{}",
        now as u32,
        &profile_id[..4.min(profile_id.len())]
    );

    conn.execute(
        "INSERT INTO fin_journal_entries (id, profile_id, entry_date, narration, document_id, entry_type, created_at)
         VALUES (?1,?2,?3,?4,?5,'auto',?3)",
        crate::turso_params![entry_id.clone(), profile_id, now, narration, document_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    for (i, (account_id, debit, credit, desc)) in lines.iter().enumerate() {
        let line_id = format!("{}-{}", entry_id, i);
        conn.execute(
            "INSERT INTO fin_journal_lines (id, profile_id, entry_id, account_id, debit, credit, description, created_at)
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8)",
            crate::turso_params![
                line_id, profile_id, entry_id.clone(),
                account_id.clone(), *debit, *credit, desc.as_deref(), now
            ],
        )
        .await
        .map_err(|e| e.to_string())?;
    }

    Ok(entry_id)
}

// ── Helper: look up account_id by account_code for this profile ───────────────

pub async fn account_id_by_code(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    code: &str,
) -> Option<String> {
    let mut stmt = conn
        .prepare("SELECT id FROM fin_accounts WHERE profile_id = ?1 AND account_code = ?2 LIMIT 1")
        .await
        .ok()?;
    let mut rows = stmt.query(crate::turso_params![profile_id, code]).await.ok()?;
    let row = rows.next().await.ok()??;
    row.get::<String>(0).ok()
}

// ── fin_list_journal_entries (read-only) ──────────────────────────────────────

#[tauri::command]
pub async fn fin_list_journal_entries(
    state: State<'_, Arc<AppState>>,
    from_ts: Option<i64>,
    to_ts: Option<i64>,
    limit: Option<i64>,
) -> Result<Vec<JournalEntry>, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let from = from_ts.unwrap_or(0);
    let to = to_ts.unwrap_or(i64::MAX);
    let lim = limit.unwrap_or(100);

    let mut stmt = conn
        .prepare(
            "SELECT e.id, e.profile_id, e.entry_date, e.narration, e.document_id,
                    e.entry_type, e.is_reconciled,
                    COALESCE(SUM(l.debit),0), COALESCE(SUM(l.credit),0)
             FROM fin_journal_entries e
             LEFT JOIN fin_journal_lines l ON l.entry_id = e.id
             WHERE e.profile_id = ?1 AND e.entry_date BETWEEN ?2 AND ?3
             GROUP BY e.id
             ORDER BY e.entry_date DESC LIMIT ?4",
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut rows = stmt
        .query(crate::turso_params![profile_id, from, to, lim])
        .await
        .map_err(|e| e.to_string())?;
    let mut out: Vec<JournalEntry> = Vec::new();

    while let Ok(Some(row)) = rows.next().await {
        out.push(JournalEntry {
            id: row.get::<String>(0).unwrap_or_default(),
            profile_id: row.get::<String>(1).unwrap_or_default(),
            entry_date: row.get::<i64>(2).unwrap_or(0),
            narration: row.get::<String>(3).unwrap_or_default(),
            document_id: row.get::<String>(4).ok(),
            entry_type: row.get::<String>(5).unwrap_or_default(),
            is_reconciled: row.get::<i64>(6).unwrap_or(0),
            total_debit: row.get::<f64>(7).unwrap_or(0.0),
            total_credit: row.get::<f64>(8).unwrap_or(0.0),
            lines: vec![],
        });
    }

    // Populate lines for each entry
    for entry in &mut out {
        let mut lstmt = conn
            .prepare(
                "SELECT l.id, l.account_id, a.name, l.debit, l.credit, l.description
                 FROM fin_journal_lines l
                 LEFT JOIN fin_accounts a ON a.id = l.account_id
                 WHERE l.entry_id = ?1 ORDER BY l.rowid",
            )
            .await
            .map_err(|e| e.to_string())?;

        let mut lrows = lstmt
            .query(crate::turso_params![entry.id.clone()])
            .await
            .map_err(|e| e.to_string())?;

        while let Ok(Some(lr)) = lrows.next().await {
            entry.lines.push(JournalLine {
                id: lr.get::<String>(0).unwrap_or_default(),
                account_id: lr.get::<String>(1).unwrap_or_default(),
                account_name: lr.get::<String>(2).ok(),
                debit: lr.get::<f64>(3).unwrap_or(0.0),
                credit: lr.get::<f64>(4).unwrap_or(0.0),
                description: lr.get::<String>(5).ok(),
            });
        }
    }

    Ok(out)
}

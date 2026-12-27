// src-tauri/src/commands/fin/reports.rs
//
// Financial reports — Phase 4, Step 9.
// All computed from fin_journal_lines — no new data entry needed.
//
// Commands:
//   fin_get_profit_and_loss  — revenue - expenses = net profit
//   fin_get_balance_sheet    — assets, liabilities, equity (as-of date)
//   fin_get_trial_balance    — debit/credit per account (balance check)

use crate::AppState;
use chrono::{Datelike, Utc};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;

// ── Types ─────────────────────────────────────────────────────────────────────

#[derive(Debug, Serialize, Deserialize)]
pub struct ProfitAndLoss {
    pub from_ts: i64,
    pub to_ts: i64,
    pub revenue: Vec<AccountBalance>,
    pub cogs: Vec<AccountBalance>,
    pub operating_expenses: Vec<AccountBalance>,
    pub expenses: Vec<AccountBalance>,
    pub total_revenue: f64,
    pub total_cogs: f64,
    pub gross_profit: f64,
    pub gross_margin_pct: f64,
    pub total_expenses: f64,
    pub net_profit: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct BalanceSheet {
    pub as_of_ts: i64,
    pub assets: Vec<AccountBalance>,
    pub liabilities: Vec<AccountBalance>,
    pub equity: Vec<AccountBalance>,
    pub total_assets: f64,
    pub total_liabilities: f64,
    pub total_equity: f64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct TrialBalance {
    pub as_of_ts: i64,
    pub rows: Vec<TrialBalanceRow>,
    pub total_debit: f64,
    pub total_credit: f64,
    pub is_balanced: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AccountBalance {
    pub account_id: String,
    pub account_name: String,
    pub account_code: Option<String>,
    pub balance: f64, // positive = net credit for income/liabilities, net debit for assets/expenses
}

#[derive(Debug, Serialize, Deserialize)]
pub struct TrialBalanceRow {
    pub account_id: String,
    pub account_name: String,
    pub account_code: Option<String>,
    pub total_debit: f64,
    pub total_credit: f64,
    pub net_balance: f64,
}

// ── Helper: sum journal lines by account type in a date range ────────────────

async fn sum_by_account_type(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    account_types: &str, // e.g. "'income'" or "'expense'"
    from_ts: i64,
    to_ts: i64,
) -> Result<Vec<AccountBalance>, String> {
    // Index-driven: Starts with fin_journal_entries filtered by (profile_id, entry_date),
    // then joins lines and accounts. Scales gracefully to 1M+ journal rows.
    let sql = format!(
        "SELECT a.id, a.name, a.account_code,
                SUM(l.credit - l.debit) as net
         FROM fin_journal_entries e
         JOIN fin_journal_lines l ON l.entry_id = e.id
         JOIN fin_accounts a ON a.id = l.account_id
         WHERE e.profile_id = ?1
           AND e.entry_date BETWEEN ?2 AND ?3
           AND a.account_type IN ({})
           AND a.is_active = 1
         GROUP BY a.id, a.name, a.account_code
         HAVING ABS(SUM(l.credit - l.debit)) > 0.001
         ORDER BY a.sort_order, a.name",
        account_types
    );

    let stmt = conn.prepare(&sql).await.map_err(|e| e.to_string())?;
    let mut rows = stmt
        .query(crate::turso_params![profile_id, from_ts, to_ts])
        .await
        .map_err(|e| e.to_string())?;
    let mut out = Vec::new();

    while let Ok(Some(row)) = rows.next().await {
        let net: f64 = row.get::<f64>(3).unwrap_or(0.0);
        out.push(AccountBalance {
            account_id: row.get::<String>(0).unwrap_or_default(),
            account_name: row.get::<String>(1).unwrap_or_default(),
            account_code: row.get::<String>(2).ok(),
            balance: net,
        });
    }

    Ok(out)
}

async fn sum_asset_liability(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    account_type: &str,
    as_of: i64,
) -> Result<Vec<AccountBalance>, String> {
    // For balance sheet: index-driven for all transactions up to as_of date
    let sql = format!(
        "SELECT a.id, a.name, a.account_code,
                SUM(l.debit - l.credit) as net
         FROM fin_journal_entries e
         JOIN fin_journal_lines l ON l.entry_id = e.id
         JOIN fin_accounts a ON a.id = l.account_id
         WHERE e.profile_id = ?1
           AND e.entry_date <= ?2
           AND a.account_type = '{}'
           AND a.is_active = 1
         GROUP BY a.id, a.name, a.account_code
         HAVING ABS(SUM(l.debit - l.credit)) > 0.001
         ORDER BY a.sort_order, a.name",
        account_type
    );

    let stmt = conn.prepare(&sql).await.map_err(|e| e.to_string())?;
    let mut rows = stmt
        .query(crate::turso_params![profile_id, as_of])
        .await
        .map_err(|e| e.to_string())?;
    let mut out = Vec::new();

    while let Ok(Some(row)) = rows.next().await {
        let net: f64 = row.get::<f64>(3).unwrap_or(0.0);
        out.push(AccountBalance {
            account_id: row.get::<String>(0).unwrap_or_default(),
            account_name: row.get::<String>(1).unwrap_or_default(),
            account_code: row.get::<String>(2).ok(),
            balance: net,
        });
    }

    Ok(out)
}

// ── fin_get_profit_and_loss ───────────────────────────────────────────────────

#[tauri::command]
pub async fn fin_get_profit_and_loss(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
    from_ts: i64,
    to_ts: i64,
) -> Result<ProfitAndLoss, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let revenue = sum_by_account_type(&conn, &profile_id, "'income'", from_ts, to_ts).await?;
    let all_expenses = sum_by_account_type(&conn, &profile_id, "'expense'", from_ts, to_ts).await?;

    let mut cogs = Vec::new();
    let mut operating_expenses = Vec::new();

    for acc in all_expenses {
        let is_cogs = acc.account_code.as_deref() == Some("5001")
            || acc.account_name.to_lowercase().contains("cost of goods")
            || acc.account_name.to_lowercase().contains("cogs");
        if is_cogs {
            cogs.push(acc);
        } else {
            operating_expenses.push(acc);
        }
    }

    // Revenue: net credit on income accounts = positive
    let total_revenue: f64 = revenue.iter().map(|a| a.balance).filter(|&b| b > 0.0).sum();
    // COGS: direct item purchase/manufacturing cost (stored as negative net_credit) → flip sign
    let total_cogs: f64 = cogs.iter().map(|a| a.balance.abs()).sum();
    let gross_profit = total_revenue - total_cogs;
    let gross_margin_pct = if total_revenue > 0.0001 {
        (gross_profit / total_revenue * 100.0 * 100.0).round() / 100.0
    } else {
        0.0
    };
    // Operating Expenses: overhead (rent, electricity, salaries, travel, office)
    let total_operating_expenses: f64 = operating_expenses.iter().map(|a| a.balance.abs()).sum();
    let net_profit = gross_profit - total_operating_expenses;

    Ok(ProfitAndLoss {
        from_ts,
        to_ts,
        revenue,
        cogs,
        operating_expenses: operating_expenses.clone(),
        expenses: operating_expenses,
        total_revenue,
        total_cogs,
        gross_profit,
        gross_margin_pct,
        total_expenses: total_operating_expenses,
        net_profit,
    })
}

// ── fin_get_balance_sheet ─────────────────────────────────────────────────────

#[tauri::command]
pub async fn fin_get_balance_sheet(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
    as_of_ts: i64,
) -> Result<BalanceSheet, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let assets = sum_asset_liability(&conn, &profile_id, "asset", as_of_ts).await?;
    let liabilities = sum_asset_liability(&conn, &profile_id, "liability", as_of_ts).await?;
    let equity = sum_asset_liability(&conn, &profile_id, "equity", as_of_ts).await?;

    let total_assets = assets.iter().map(|a| a.balance).sum::<f64>().max(0.0);
    let total_liabilities = liabilities.iter().map(|a| a.balance.abs()).sum::<f64>();
    let total_equity = equity.iter().map(|a| a.balance.abs()).sum::<f64>();

    Ok(BalanceSheet {
        as_of_ts,
        assets,
        liabilities,
        equity,
        total_assets,
        total_liabilities,
        total_equity,
    })
}

// ── fin_get_trial_balance ─────────────────────────────────────────────────────

#[tauri::command]
pub async fn fin_get_trial_balance(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
    as_of_ts: i64,
) -> Result<TrialBalance, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let stmt = conn
        .prepare(
            "SELECT a.id, a.name, a.account_code,
                    SUM(l.debit) as total_deb,
                    SUM(l.credit) as total_cred
             FROM fin_journal_entries e
             JOIN fin_journal_lines l ON l.entry_id = e.id
             JOIN fin_accounts a ON a.id = l.account_id
             WHERE e.profile_id = ?1 AND e.entry_date <= ?2 AND a.is_active = 1
             GROUP BY a.id, a.name, a.account_code, a.account_type, a.sort_order
             HAVING (ABS(SUM(l.debit)) > 0.001 OR ABS(SUM(l.credit)) > 0.001)
             ORDER BY a.account_type, a.sort_order, a.name",
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut rows = stmt
        .query(crate::turso_params![profile_id, as_of_ts])
        .await
        .map_err(|e| e.to_string())?;
    let mut tb_rows = Vec::new();
    let mut total_debit = 0f64;
    let mut total_credit = 0f64;

    while let Ok(Some(row)) = rows.next().await {
        let debit: f64 = row.get::<f64>(3).unwrap_or(0.0);
        let credit: f64 = row.get::<f64>(4).unwrap_or(0.0);
        if debit.abs() < 0.001 && credit.abs() < 0.001 {
            continue;
        }

        total_debit += debit;
        total_credit += credit;

        tb_rows.push(TrialBalanceRow {
            account_id: row.get::<String>(0).unwrap_or_default(),
            account_name: row.get::<String>(1).unwrap_or_default(),
            account_code: row.get::<String>(2).ok(),
            total_debit: debit,
            total_credit: credit,
            net_balance: debit - credit,
        });
    }

    let is_balanced = (total_debit - total_credit).abs() < 0.01;

    Ok(TrialBalance {
        as_of_ts,
        rows: tb_rows,
        total_debit,
        total_credit,
        is_balanced,
    })
}

// ── Accounts & Finance Analytics ─────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AccountsAnalytics {
    pub id: String,
    pub profile_id: String,
    pub total_income: f64,
    pub total_cogs: f64,
    pub gross_profit: f64,
    pub gross_margin_pct: f64,
    pub total_expenses: f64,
    pub net_profit: f64,
    pub profit_margin_pct: f64,
    pub total_assets: f64,
    pub total_liabilities: f64,
    pub total_equity: f64,
    pub unreconciled_txns: i64,
    pub active_accounts_count: i64,
    pub income_7d: String,
    pub income_30d: String,
    pub income_12m: String,
    pub cogs_7d: String,
    pub cogs_30d: String,
    pub cogs_12m: String,
    pub expense_7d: String,
    pub expense_30d: String,
    pub expense_12m: String,
    pub profit_7d: String,
    pub profit_30d: String,
    pub profit_12m: String,
    pub pnl_7d: String,
    pub pnl_30d: String,
    pub pnl_12m: String,
    pub income_lifetime: String,
    pub cogs_lifetime: String,
    pub expense_lifetime: String,
    pub profit_lifetime: String,
    pub pnl_lifetime: String,
    pub expense_breakdown: String,
    pub last_aggregated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MonthlyPnlPoint {
    pub month: String,      // "2026-05"
    pub label: String,      // "May"
    pub income: f64,
    pub cogs: f64,
    pub gross_profit: f64,
    pub expenses: f64,
    pub profit: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailyPnlPoint {
    pub date: String,       // "YYYY-MM-DD"
    pub income: f64,
    pub cogs: f64,
    pub gross_profit: f64,
    pub expenses: f64,
    pub profit: f64,
}

#[tauri::command]
pub async fn fin_aggregate_accounts_analytics(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<AccountsAnalytics, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let now = Utc::now();
    let now_ts = now.timestamp();
    let now_iso = now.format("%Y-%m-%dT%H:%M:%SZ").to_string();
    let analytics_id = format!("aa-{}", &profile_id[..profile_id.len().min(32)]);

    let ts_7d = now_ts - 7 * 86_400;
    let ts_30d = now_ts - 30 * 86_400;

    // Prepare 12 month buckets
    let mut monthly_points: Vec<MonthlyPnlPoint> = Vec::with_capacity(12);
    for i in (0..12).rev() {
        let mut year = now.year();
        let mut month = now.month() as i32 - i;
        while month <= 0 {
            month += 12;
            year -= 1;
        }
        let m_str = format!("{:04}-{:02}", year, month);
        let label = match month {
            1 => "Jan",
            2 => "Feb",
            3 => "Mar",
            4 => "Apr",
            5 => "May",
            6 => "Jun",
            7 => "Jul",
            8 => "Aug",
            9 => "Sep",
            10 => "Oct",
            11 => "Nov",
            12 => "Dec",
            _ => "M",
        }
        .to_string();

        monthly_points.push(MonthlyPnlPoint {
            month: m_str,
            label,
            income: 0.0,
            cogs: 0.0,
            gross_profit: 0.0,
            expenses: 0.0,
            profit: 0.0,
        });
    }

    // 1. Query Income and Expenses by month from fin_journal_lines
    let pnl_stmt = conn
        .prepare(
            "SELECT
               strftime('%Y-%m', e.entry_date, 'unixepoch') AS m,
               a.account_type,
               COALESCE(a.account_code, '') AS code,
               COALESCE(a.account_subtype, '') AS subtype,
               COALESCE(a.name, '') AS name,
               COALESCE(SUM(l.credit) - SUM(l.debit), 0) AS net_credit,
               COALESCE(SUM(l.debit) - SUM(l.credit), 0) AS net_debit
             FROM fin_journal_lines l
             JOIN fin_journal_entries e ON e.id = l.entry_id
             JOIN fin_accounts a ON a.id = l.account_id
             WHERE e.profile_id = ?1
               AND a.account_type IN ('income', 'expense')
             GROUP BY m, a.account_type, a.id",
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut pnl_rows = pnl_stmt
        .query(crate::turso_params![profile_id.clone()])
        .await
        .map_err(|e| e.to_string())?;

    let mut total_income = 0.0;
    let mut total_cogs = 0.0;
    let mut total_expenses = 0.0;

    while let Ok(Some(row)) = pnl_rows.next().await {
        let m = row.get::<String>(0).unwrap_or_default();
        let atype = row.get::<String>(1).unwrap_or_default();
        let code = row.get::<String>(2).unwrap_or_default();
        let subtype = row.get::<String>(3).unwrap_or_default();
        let name = row.get::<String>(4).unwrap_or_default();
        let net_cr = row.get::<f64>(5).unwrap_or(0.0);
        let net_dr = row.get::<f64>(6).unwrap_or(0.0);

        if atype == "income" {
            let inc = net_cr.max(0.0);
            total_income += inc;
            if let Some(pt) = monthly_points.iter_mut().find(|p| p.month == m) {
                pt.income += inc;
            }
        } else if atype == "expense" {
            let is_cogs = code == "5001"
                || subtype == "cogs"
                || name.to_lowercase().contains("cost of goods")
                || name.to_lowercase().contains("cogs");
            let exp = net_dr.max(0.0);
            if is_cogs {
                total_cogs += exp;
                if let Some(pt) = monthly_points.iter_mut().find(|p| p.month == m) {
                    pt.cogs += exp;
                }
            } else {
                total_expenses += exp;
                if let Some(pt) = monthly_points.iter_mut().find(|p| p.month == m) {
                    pt.expenses += exp;
                }
            }
        }
    }

    // Direct expenses fallback check if journal lines had 0 expenses
    if total_expenses == 0.0 && total_cogs == 0.0 {
        let exp_stmt = conn
            .prepare(
                "SELECT
                   strftime('%Y-%m', expense_date, 'unixepoch') AS m,
                   COALESCE(SUM(total_amount), 0)
                 FROM fin_expenses
                 WHERE profile_id = ?1
                 GROUP BY m",
            )
            .await;

        if let Ok(stmt) = exp_stmt {
            if let Ok(mut erows) = stmt.query(crate::turso_params![profile_id.clone()]).await {
                while let Ok(Some(row)) = erows.next().await {
                    let m = row.get::<String>(0).unwrap_or_default();
                    let amt = row.get::<f64>(1).unwrap_or(0.0);
                    total_expenses += amt;
                    if let Some(pt) = monthly_points.iter_mut().find(|p| p.month == m) {
                        pt.expenses += amt;
                    }
                }
            }
        }
    }

    // Direct revenue fallback from shop_documents if journal lines had 0 income
    if total_income == 0.0 {
        let rev_stmt = conn
            .prepare(
                "SELECT
                   strftime('%Y-%m', doc_date, 'unixepoch') AS m,
                   COALESCE(SUM(grand_total), 0)
                 FROM shop_documents
                 WHERE profile_id = ?1
                   AND doc_type IN ('invoice', 'pos', 'sales_order')
                   AND status IN ('confirmed', 'paid', 'partial')
                 GROUP BY m",
            )
            .await;

        if let Ok(stmt) = rev_stmt {
            if let Ok(mut rrows) = stmt.query(crate::turso_params![profile_id.clone()]).await {
                while let Ok(Some(row)) = rrows.next().await {
                    let m = row.get::<String>(0).unwrap_or_default();
                    let amt = row.get::<f64>(1).unwrap_or(0.0);
                    total_income += amt;
                    if let Some(pt) = monthly_points.iter_mut().find(|p| p.month == m) {
                        pt.income += amt;
                    }
                }
            }
        }
    }

    for pt in monthly_points.iter_mut() {
        pt.gross_profit = pt.income - pt.cogs;
        pt.profit = pt.gross_profit - pt.expenses;
    }

    let gross_profit = total_income - total_cogs;
    let gross_margin_pct = if total_income > 0.0 {
        (gross_profit / total_income) * 100.0
    } else {
        0.0
    };

    let net_profit = gross_profit - total_expenses;
    let profit_margin_pct = if total_income > 0.0 {
        (net_profit / total_income) * 100.0
    } else {
        0.0
    };

    // 2. Query Balance Sheet sums
    let mut total_assets = 0.0;
    let mut total_liabilities = 0.0;
    let mut total_equity = 0.0;

    let bs_stmt = conn
        .prepare(
            "SELECT
               a.account_type,
               COALESCE(SUM(CASE WHEN a.account_type = 'asset' THEN (l.debit - l.credit) ELSE (l.credit - l.debit) END), 0) AS val
             FROM fin_accounts a
             LEFT JOIN fin_journal_lines l ON l.account_id = a.id
             LEFT JOIN fin_journal_entries e ON e.id = l.entry_id
             WHERE a.profile_id = ?1 AND a.account_type IN ('asset', 'liability', 'equity') AND a.is_active = 1
             GROUP BY a.account_type",
        )
        .await;

    if let Ok(stmt) = bs_stmt {
        if let Ok(mut bs_rows) = stmt.query(crate::turso_params![profile_id.clone()]).await {
            while let Ok(Some(row)) = bs_rows.next().await {
                let atype = row.get::<String>(0).unwrap_or_default();
                let val = row.get::<f64>(1).unwrap_or(0.0);
                match atype.as_str() {
                    "asset" => total_assets = val.max(0.0),
                    "liability" => total_liabilities = val.max(0.0),
                    "equity" => total_equity = val.max(0.0),
                    _ => {}
                }
            }
        }
    }

    // 3. Unreconciled bank transactions
    let mut unreconciled_txns = 0i64;
    let unrec_stmt = conn
        .prepare("SELECT COUNT(*) FROM fin_bank_transactions WHERE profile_id = ?1 AND is_reconciled = 0")
        .await;
    if let Ok(stmt) = unrec_stmt {
        if let Ok(mut urows) = stmt.query(crate::turso_params![profile_id.clone()]).await {
            if let Ok(Some(row)) = urows.next().await {
                unreconciled_txns = row.get::<i64>(0).unwrap_or(0);
            }
        }
    }

    // 4. Active accounts count
    let mut active_accounts_count = 0i64;
    let acc_stmt = conn
        .prepare("SELECT COUNT(*) FROM fin_accounts WHERE profile_id = ?1 AND is_active = 1")
        .await;
    if let Ok(stmt) = acc_stmt {
        if let Ok(mut arows) = stmt.query(crate::turso_params![profile_id.clone()]).await {
            if let Ok(Some(row)) = arows.next().await {
                active_accounts_count = row.get::<i64>(0).unwrap_or(0);
            }
        }
    }

    // 5. Daily 7d and 30d queries (distinguishing income, COGS 5001, and operating expenses)
    let mut pnl_30d_vec: Vec<DailyPnlPoint> = Vec::new();
    let mut pnl_7d_vec: Vec<DailyPnlPoint> = Vec::new();
    let offset_secs = chrono::Local::now().offset().local_minus_utc();
    let tz_mod = format!("{:+}", offset_secs) + " seconds";

    if let Ok(dstmt) = conn.prepare(
        "SELECT date(e.entry_date, 'unixepoch', ?3) AS d,
                COALESCE(SUM(CASE WHEN a.account_type = 'income' THEN (l.credit - l.debit) ELSE 0 END), 0) AS inc,
                COALESCE(SUM(CASE WHEN a.account_type = 'expense' AND (a.account_code = '5001' OR a.account_subtype = 'cogs' OR LOWER(a.name) LIKE '%cost of goods%' OR LOWER(a.name) LIKE '%cogs%') THEN (l.debit - l.credit) ELSE 0 END), 0) AS cogs,
                COALESCE(SUM(CASE WHEN a.account_type = 'expense' AND NOT (a.account_code = '5001' OR a.account_subtype = 'cogs' OR LOWER(a.name) LIKE '%cost of goods%' OR LOWER(a.name) LIKE '%cogs%') THEN (l.debit - l.credit) ELSE 0 END), 0) AS exp
         FROM fin_journal_lines l
         JOIN fin_journal_entries e ON e.id = l.entry_id
         JOIN fin_accounts a ON a.id = l.account_id
         WHERE e.profile_id = ?1 AND e.entry_date >= ?2
         GROUP BY d ORDER BY d"
    ).await {
        if let Ok(mut drows) = dstmt.query(crate::turso_params![profile_id.clone(), ts_30d, tz_mod]).await {
            while let Ok(Some(row)) = drows.next().await {
                let d = row.get::<String>(0).unwrap_or_default();
                let inc = row.get::<f64>(1).unwrap_or(0.0).max(0.0);
                let cogs = row.get::<f64>(2).unwrap_or(0.0).max(0.0);
                let exp = row.get::<f64>(3).unwrap_or(0.0).max(0.0);
                let gp = inc - cogs;
                let prf = gp - exp;
                let pt = DailyPnlPoint {
                    date: d.clone(),
                    income: inc,
                    cogs,
                    gross_profit: gp,
                    expenses: exp,
                    profit: prf,
                };
                pnl_30d_vec.push(pt.clone());
                if let Ok(entry_ts) = chrono::NaiveDate::parse_from_str(&d, "%Y-%m-%d") {
                    if entry_ts.and_hms_opt(0, 0, 0).map(|dt| dt.and_utc().timestamp()).unwrap_or(0) >= ts_7d {
                        pnl_7d_vec.push(pt);
                    }
                }
            }
        }
    }

    // 6. Yearly lifetime map
    let mut yearly_inc = std::collections::HashMap::new();
    let mut yearly_cogs = std::collections::HashMap::new();
    let mut yearly_exp = std::collections::HashMap::new();
    let mut yearly_prf = std::collections::HashMap::new();

    if let Ok(ystmt) = conn.prepare(
        "SELECT strftime('%Y', e.entry_date, 'unixepoch') AS y,
                COALESCE(SUM(CASE WHEN a.account_type = 'income' THEN (l.credit - l.debit) ELSE 0 END), 0) AS inc,
                COALESCE(SUM(CASE WHEN a.account_type = 'expense' AND (a.account_code = '5001' OR a.account_subtype = 'cogs' OR LOWER(a.name) LIKE '%cost of goods%' OR LOWER(a.name) LIKE '%cogs%') THEN (l.debit - l.credit) ELSE 0 END), 0) AS cogs,
                COALESCE(SUM(CASE WHEN a.account_type = 'expense' AND NOT (a.account_code = '5001' OR a.account_subtype = 'cogs' OR LOWER(a.name) LIKE '%cost of goods%' OR LOWER(a.name) LIKE '%cogs%') THEN (l.debit - l.credit) ELSE 0 END), 0) AS exp
         FROM fin_journal_lines l
         JOIN fin_journal_entries e ON e.id = l.entry_id
         JOIN fin_accounts a ON a.id = l.account_id
         WHERE e.profile_id = ?1
         GROUP BY y"
    ).await {
        if let Ok(mut yrows) = ystmt.query(crate::turso_params![profile_id.clone()]).await {
            while let Ok(Some(row)) = yrows.next().await {
                let y = row.get::<String>(0).unwrap_or_default();
                let inc = row.get::<f64>(1).unwrap_or(0.0).max(0.0);
                let cogs = row.get::<f64>(2).unwrap_or(0.0).max(0.0);
                let exp = row.get::<f64>(3).unwrap_or(0.0).max(0.0);
                if !y.is_empty() {
                    yearly_inc.insert(y.clone(), inc);
                    yearly_cogs.insert(y.clone(), cogs);
                    yearly_exp.insert(y.clone(), exp);
                    yearly_prf.insert(y, inc - cogs - exp);
                }
            }
        }
    }

    // 7. Expense breakdown by category: from fin_accounts/journal lines where account_type = 'expense', supplemented by fin_expenses
    let mut expense_map = std::collections::HashMap::new();

    let j_exp_stmt = conn
        .prepare(
            "SELECT a.name, COALESCE(SUM(l.debit - l.credit), 0) AS amt
             FROM fin_accounts a
             JOIN fin_journal_lines l ON l.account_id = a.id
             JOIN fin_journal_entries e ON e.id = l.entry_id
             WHERE e.profile_id = ?1 AND a.account_type = 'expense'
             GROUP BY a.id, a.name",
        )
        .await;

    if let Ok(stmt) = j_exp_stmt {
        if let Ok(mut jrows) = stmt.query(crate::turso_params![profile_id.clone()]).await {
            while let Ok(Some(row)) = jrows.next().await {
                let name = row.get::<String>(0).unwrap_or_default();
                let amt = row.get::<f64>(1).unwrap_or(0.0);
                if amt > 0.001 {
                    expense_map.insert(name, amt);
                }
            }
        }
    }

    // Direct expenses fallback for categories not in journal lines
    let exp_cat_stmt = conn
        .prepare(
            "SELECT category, COALESCE(SUM(total_amount), 0)
             FROM fin_expenses
             WHERE profile_id = ?1
             GROUP BY category",
        )
        .await;

    if let Ok(stmt) = exp_cat_stmt {
        if let Ok(mut erows) = stmt.query(crate::turso_params![profile_id.clone()]).await {
            while let Ok(Some(row)) = erows.next().await {
                let cat = row.get::<String>(0).unwrap_or_default();
                let amt = row.get::<f64>(1).unwrap_or(0.0);
                if !cat.is_empty() && amt > 0.001 {
                    expense_map.entry(cat).or_insert(amt);
                }
            }
        }
    }

    let income_7d = serde_json::to_string(&pnl_7d_vec.iter().map(|p| serde_json::json!({"date": p.date, "income": p.income})).collect::<Vec<_>>()).unwrap_or_else(|_| "[]".into());
    let income_30d = serde_json::to_string(&pnl_30d_vec.iter().map(|p| serde_json::json!({"date": p.date, "income": p.income})).collect::<Vec<_>>()).unwrap_or_else(|_| "[]".into());
    let income_12m = serde_json::to_string(&monthly_points.iter().map(|p| serde_json::json!({"month": p.month, "label": p.label, "income": p.income})).collect::<Vec<_>>()).unwrap_or_else(|_| "[]".into());

    let cogs_7d = serde_json::to_string(&pnl_7d_vec.iter().map(|p| serde_json::json!({"date": p.date, "cogs": p.cogs})).collect::<Vec<_>>()).unwrap_or_else(|_| "[]".into());
    let cogs_30d = serde_json::to_string(&pnl_30d_vec.iter().map(|p| serde_json::json!({"date": p.date, "cogs": p.cogs})).collect::<Vec<_>>()).unwrap_or_else(|_| "[]".into());
    let cogs_12m = serde_json::to_string(&monthly_points.iter().map(|p| serde_json::json!({"month": p.month, "label": p.label, "cogs": p.cogs})).collect::<Vec<_>>()).unwrap_or_else(|_| "[]".into());

    let expense_7d = serde_json::to_string(&pnl_7d_vec.iter().map(|p| serde_json::json!({"date": p.date, "expenses": p.expenses})).collect::<Vec<_>>()).unwrap_or_else(|_| "[]".into());
    let expense_30d = serde_json::to_string(&pnl_30d_vec.iter().map(|p| serde_json::json!({"date": p.date, "expenses": p.expenses})).collect::<Vec<_>>()).unwrap_or_else(|_| "[]".into());
    let expense_12m = serde_json::to_string(&monthly_points.iter().map(|p| serde_json::json!({"month": p.month, "label": p.label, "expenses": p.expenses})).collect::<Vec<_>>()).unwrap_or_else(|_| "[]".into());

    let profit_7d = serde_json::to_string(&pnl_7d_vec.iter().map(|p| serde_json::json!({"date": p.date, "profit": p.profit})).collect::<Vec<_>>()).unwrap_or_else(|_| "[]".into());
    let profit_30d = serde_json::to_string(&pnl_30d_vec.iter().map(|p| serde_json::json!({"date": p.date, "profit": p.profit})).collect::<Vec<_>>()).unwrap_or_else(|_| "[]".into());
    let profit_12m = serde_json::to_string(&monthly_points.iter().map(|p| serde_json::json!({"month": p.month, "label": p.label, "profit": p.profit})).collect::<Vec<_>>()).unwrap_or_else(|_| "[]".into());

    let pnl_7d = serde_json::to_string(&pnl_7d_vec).unwrap_or_else(|_| "[]".into());
    let pnl_30d = serde_json::to_string(&pnl_30d_vec).unwrap_or_else(|_| "[]".into());
    let pnl_12m = serde_json::to_string(&monthly_points).unwrap_or_else(|_| "[]".into());

    let income_lifetime = serde_json::to_string(&yearly_inc).unwrap_or_else(|_| "{}".into());
    let cogs_lifetime = serde_json::to_string(&yearly_cogs).unwrap_or_else(|_| "{}".into());
    let expense_lifetime = serde_json::to_string(&yearly_exp).unwrap_or_else(|_| "{}".into());
    let profit_lifetime = serde_json::to_string(&yearly_prf).unwrap_or_else(|_| "{}".into());
    let pnl_lifetime = serde_json::to_string(&yearly_prf).unwrap_or_else(|_| "{}".into());
    let expense_breakdown = serde_json::to_string(&expense_map).unwrap_or_else(|_| "{}".into());

    // 8. Upsert into fin_accounts_analytics
    conn.execute(
        "INSERT INTO fin_accounts_analytics
           (id, profile_id, total_income, total_cogs, gross_profit, gross_margin_pct,
            total_expenses, net_profit, profit_margin_pct,
            total_assets, total_liabilities, total_equity, unreconciled_txns, active_accounts_count,
            income_7d, income_30d, income_12m,
            cogs_7d, cogs_30d, cogs_12m,
            expense_7d, expense_30d, expense_12m,
            profit_7d, profit_30d, profit_12m,
            pnl_7d, pnl_30d, pnl_12m,
            income_lifetime, cogs_lifetime, expense_lifetime, profit_lifetime, pnl_lifetime,
            expense_breakdown, last_aggregated_at, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22, ?23, ?24, ?25, ?26, ?27, ?28, ?29, ?30, ?31, ?32, ?33, ?34, ?35, ?36, ?36, ?36)
         ON CONFLICT(profile_id) DO UPDATE SET
           total_income = excluded.total_income,
           total_cogs = excluded.total_cogs,
           gross_profit = excluded.gross_profit,
           gross_margin_pct = excluded.gross_margin_pct,
           total_expenses = excluded.total_expenses,
           net_profit = excluded.net_profit,
           profit_margin_pct = excluded.profit_margin_pct,
           total_assets = excluded.total_assets,
           total_liabilities = excluded.total_liabilities,
           total_equity = excluded.total_equity,
           unreconciled_txns = excluded.unreconciled_txns,
           active_accounts_count = excluded.active_accounts_count,
           income_7d = excluded.income_7d,
           income_30d = excluded.income_30d,
           income_12m = excluded.income_12m,
           cogs_7d = excluded.cogs_7d,
           cogs_30d = excluded.cogs_30d,
           cogs_12m = excluded.cogs_12m,
           expense_7d = excluded.expense_7d,
           expense_30d = excluded.expense_30d,
           expense_12m = excluded.expense_12m,
           profit_7d = excluded.profit_7d,
           profit_30d = excluded.profit_30d,
           profit_12m = excluded.profit_12m,
           pnl_7d = excluded.pnl_7d,
           pnl_30d = excluded.pnl_30d,
           pnl_12m = excluded.pnl_12m,
           income_lifetime = excluded.income_lifetime,
           cogs_lifetime = excluded.cogs_lifetime,
           expense_lifetime = excluded.expense_lifetime,
           profit_lifetime = excluded.profit_lifetime,
           pnl_lifetime = excluded.pnl_lifetime,
           expense_breakdown = excluded.expense_breakdown,
           last_aggregated_at = excluded.last_aggregated_at,
           updated_at = excluded.updated_at",
        crate::turso_params![
            analytics_id.clone(),
            profile_id.clone(),
            total_income,
            total_cogs,
            gross_profit,
            gross_margin_pct,
            total_expenses,
            net_profit,
            profit_margin_pct,
            total_assets,
            total_liabilities,
            total_equity,
            unreconciled_txns,
            active_accounts_count,
            income_7d.clone(),
            income_30d.clone(),
            income_12m.clone(),
            cogs_7d.clone(),
            cogs_30d.clone(),
            cogs_12m.clone(),
            expense_7d.clone(),
            expense_30d.clone(),
            expense_12m.clone(),
            profit_7d.clone(),
            profit_30d.clone(),
            profit_12m.clone(),
            pnl_7d.clone(),
            pnl_30d.clone(),
            pnl_12m.clone(),
            income_lifetime.clone(),
            cogs_lifetime.clone(),
            expense_lifetime.clone(),
            profit_lifetime.clone(),
            pnl_lifetime.clone(),
            expense_breakdown.clone(),
            now_iso.clone(),
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(AccountsAnalytics {
        id: analytics_id,
        profile_id,
        total_income,
        total_cogs,
        gross_profit,
        gross_margin_pct,
        total_expenses,
        net_profit,
        profit_margin_pct,
        total_assets,
        total_liabilities,
        total_equity,
        unreconciled_txns,
        active_accounts_count,
        income_7d,
        income_30d,
        income_12m,
        cogs_7d,
        cogs_30d,
        cogs_12m,
        expense_7d,
        expense_30d,
        expense_12m,
        profit_7d,
        profit_30d,
        profit_12m,
        pnl_7d,
        pnl_30d,
        pnl_12m,
        income_lifetime,
        cogs_lifetime,
        expense_lifetime,
        profit_lifetime,
        pnl_lifetime,
        expense_breakdown,
        last_aggregated_at: now_iso,
    })
}

#[tauri::command]
pub async fn fin_get_accounts_analytics(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<AccountsAnalytics, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let stmt = conn
        .prepare(
            "SELECT id, profile_id,
                    COALESCE(total_income, 0.0), COALESCE(total_cogs, 0.0), COALESCE(gross_profit, 0.0), COALESCE(gross_margin_pct, 0.0),
                    COALESCE(total_expenses, 0.0), COALESCE(net_profit, 0.0), COALESCE(profit_margin_pct, 0.0),
                    COALESCE(total_assets, 0.0), COALESCE(total_liabilities, 0.0), COALESCE(total_equity, 0.0),
                    COALESCE(unreconciled_txns, 0), COALESCE(active_accounts_count, 0),
                    COALESCE(income_7d, '[]'), COALESCE(income_30d, '[]'), COALESCE(income_12m, '[]'),
                    COALESCE(cogs_7d, '[]'), COALESCE(cogs_30d, '[]'), COALESCE(cogs_12m, '[]'),
                    COALESCE(expense_7d, '[]'), COALESCE(expense_30d, '[]'), COALESCE(expense_12m, '[]'),
                    COALESCE(profit_7d, '[]'), COALESCE(profit_30d, '[]'), COALESCE(profit_12m, '[]'),
                    COALESCE(pnl_7d, '[]'), COALESCE(pnl_30d, '[]'), COALESCE(pnl_12m, '[]'),
                    COALESCE(income_lifetime, '{}'), COALESCE(cogs_lifetime, '{}'), COALESCE(expense_lifetime, '{}'), COALESCE(profit_lifetime, '{}'), COALESCE(pnl_lifetime, '{}'),
                    COALESCE(expense_breakdown, '{}'), COALESCE(last_aggregated_at, '')
             FROM fin_accounts_analytics
             WHERE profile_id = ?1 LIMIT 1",
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut rows = stmt
        .query(crate::turso_params![profile_id.clone()])
        .await
        .map_err(|e| e.to_string())?;

    if let Ok(Some(row)) = rows.next().await {
        Ok(AccountsAnalytics {
            id: row.get::<String>(0).unwrap_or_default(),
            profile_id: row.get::<String>(1).unwrap_or_default(),
            total_income: row.get::<f64>(2).unwrap_or(0.0),
            total_cogs: row.get::<f64>(3).unwrap_or(0.0),
            gross_profit: row.get::<f64>(4).unwrap_or(0.0),
            gross_margin_pct: row.get::<f64>(5).unwrap_or(0.0),
            total_expenses: row.get::<f64>(6).unwrap_or(0.0),
            net_profit: row.get::<f64>(7).unwrap_or(0.0),
            profit_margin_pct: row.get::<f64>(8).unwrap_or(0.0),
            total_assets: row.get::<f64>(9).unwrap_or(0.0),
            total_liabilities: row.get::<f64>(10).unwrap_or(0.0),
            total_equity: row.get::<f64>(11).unwrap_or(0.0),
            unreconciled_txns: row.get::<i64>(12).unwrap_or(0),
            active_accounts_count: row.get::<i64>(13).unwrap_or(0),
            income_7d: row.get::<String>(14).unwrap_or_else(|_| "[]".into()),
            income_30d: row.get::<String>(15).unwrap_or_else(|_| "[]".into()),
            income_12m: row.get::<String>(16).unwrap_or_else(|_| "[]".into()),
            cogs_7d: row.get::<String>(17).unwrap_or_else(|_| "[]".into()),
            cogs_30d: row.get::<String>(18).unwrap_or_else(|_| "[]".into()),
            cogs_12m: row.get::<String>(19).unwrap_or_else(|_| "[]".into()),
            expense_7d: row.get::<String>(20).unwrap_or_else(|_| "[]".into()),
            expense_30d: row.get::<String>(21).unwrap_or_else(|_| "[]".into()),
            expense_12m: row.get::<String>(22).unwrap_or_else(|_| "[]".into()),
            profit_7d: row.get::<String>(23).unwrap_or_else(|_| "[]".into()),
            profit_30d: row.get::<String>(24).unwrap_or_else(|_| "[]".into()),
            profit_12m: row.get::<String>(25).unwrap_or_else(|_| "[]".into()),
            pnl_7d: row.get::<String>(26).unwrap_or_else(|_| "[]".into()),
            pnl_30d: row.get::<String>(27).unwrap_or_else(|_| "[]".into()),
            pnl_12m: row.get::<String>(28).unwrap_or_else(|_| "[]".into()),
            income_lifetime: row.get::<String>(29).unwrap_or_else(|_| "{}".into()),
            cogs_lifetime: row.get::<String>(30).unwrap_or_else(|_| "{}".into()),
            expense_lifetime: row.get::<String>(31).unwrap_or_else(|_| "{}".into()),
            profit_lifetime: row.get::<String>(32).unwrap_or_else(|_| "{}".into()),
            pnl_lifetime: row.get::<String>(33).unwrap_or_else(|_| "{}".into()),
            expense_breakdown: row.get::<String>(34).unwrap_or_else(|_| "{}".into()),
            last_aggregated_at: row.get::<String>(35).unwrap_or_default(),
        })
    } else {
        // Not aggregated yet — run aggregate on demand
        fin_aggregate_accounts_analytics(window.clone(), state).await
    }
}


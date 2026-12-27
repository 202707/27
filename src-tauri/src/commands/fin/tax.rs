// src-tauri/src/commands/fin/tax.rs
//
// Tax configuration commands — Phase 4, Step 1 & 2.
//
// Commands:
//   fin_get_tax_config          — get current tax config for this profile
//   fin_set_tax_regime          — one-time setup: GST / VAT / SalesTax / None
//   fin_list_tax_rates          — list all named rates (18% GST, 5% GST, etc.)
//   fin_create_tax_rate         — add a custom rate
//   fin_update_tax_rate         — rename / change percentage
//   fin_delete_tax_rate         — soft-delete (set is_active=0)
//   fin_assign_tax_rate_to_item — link a tax rate to a shop_item

use crate::AppState;
use chrono::{Datelike, Utc};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;

fn new_id() -> String {
    use std::time::{SystemTime, UNIX_EPOCH};
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .subsec_nanos() as u64;
    format!("fin-{:x}", ts ^ (rand_u32() as u64))
}

fn rand_u32() -> u32 {
    // Simple deterministic-ish ID — good enough for local UUIDs
    use std::collections::hash_map::DefaultHasher;
    use std::hash::{Hash, Hasher};
    let mut h = DefaultHasher::new();
    std::time::SystemTime::now().hash(&mut h);
    h.finish() as u32
}

// ── Types ─────────────────────────────────────────────────────────────────────

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct TaxConfig {
    pub id: String,
    pub profile_id: String,
    pub regime: String,
    pub country: String,
    pub currency: String,
    pub gstin: Option<String>,
    pub legal_name: Option<String>,
    pub dl_no: Option<String>,
    pub address: Option<String>,
    pub postal_code: Option<String>,
    pub invoice_terms: Option<String>,
    pub phone: Option<String>,
    pub state_code: Option<String>,
    pub default_bill_design: Option<String>,
    pub header_top_text: Option<String>,
    pub invoice_title_text: Option<String>,
    pub digital_sign_url: Option<String>,
    pub signatory_name: Option<String>,
    pub jurisdiction_city: Option<String>,
    pub auto_print_enabled: i64,
    pub pos_printer_type: Option<String>,
    pub pos_printer_ip: Option<String>,
    pub lut_number: Option<String>,
    pub lut_valid_until: Option<i64>,
    pub einvoice_enabled: i64,
    pub eway_enabled: i64,
    pub tax_mode: String, // 'item' | 'global'
    pub global_tax_rate: Option<f64>,
    pub global_tax_rate_id: Option<String>,
    pub tax_inclusive: i64,
    pub watermark: i64,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct TaxRate {
    pub id: String,
    pub profile_id: String,
    pub name: String,
    pub rate_pct: f64,
    pub components: String, // JSON: {"cgst":9,"sgst":9}
    pub is_active: i64,
    pub created_at: i64,
}

// ── fin_get_tax_config ────────────────────────────────────────────────────────

#[tauri::command]
pub async fn fin_get_tax_config(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Option<TaxConfig>, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let stmt = conn
        .prepare(
            "SELECT id, profile_id, regime, country, currency, gstin, legal_name,
                    dl_no, address, invoice_terms,
                    einvoice_enabled, eway_enabled, created_at, updated_at,
                    phone, state_code, default_bill_design, header_top_text,
                    invoice_title_text, digital_sign_url, signatory_name, jurisdiction_city,
                    auto_print_enabled, pos_printer_type, pos_printer_ip,
                    lut_number, lut_valid_until,
                    tax_mode, global_tax_rate, global_tax_rate_id, tax_inclusive, watermark,
                    postal_code
             FROM fin_tax_configs WHERE profile_id = ?1 LIMIT 1",
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut rows = stmt
        .query(crate::turso_params![profile_id])
        .await
        .map_err(|e| e.to_string())?;

    match rows.next().await {
        Ok(Some(row)) => Ok(Some(TaxConfig {
            id: row.get::<String>(0).unwrap_or_default(),
            profile_id: row.get::<String>(1).unwrap_or_default(),
            regime: row.get::<String>(2).unwrap_or_else(|_| "None".into()),
            country: row.get::<String>(3).unwrap_or_else(|_| "IN".into()),
            currency: row.get::<String>(4).unwrap_or_else(|_| "INR".into()),
            gstin: row.get::<String>(5).ok(),
            legal_name: row.get::<String>(6).ok(),
            dl_no: row.get::<String>(7).ok(),
            address: row.get::<String>(8).ok(),
            postal_code: row.get::<String>(32).ok().filter(|s| !s.trim().is_empty()),
            invoice_terms: row.get::<String>(9).ok(),
            einvoice_enabled: row.get::<i64>(10).unwrap_or(0),
            eway_enabled: row.get::<i64>(11).unwrap_or(0),
            created_at: row.get::<i64>(12).unwrap_or(0),
            updated_at: row.get::<i64>(13).unwrap_or(0),
            phone: row.get::<String>(14).ok(),
            state_code: row.get::<String>(15).ok(),
            default_bill_design: row.get::<String>(16).ok(),
            header_top_text: row.get::<String>(17).ok(),
            invoice_title_text: row.get::<String>(18).ok(),
            digital_sign_url: row.get::<String>(19).ok(),
            signatory_name: row.get::<String>(20).ok(),
            jurisdiction_city: row.get::<String>(21).ok(),
            auto_print_enabled: row.get::<i64>(22).unwrap_or(0),
            pos_printer_type: row.get::<String>(23).ok(),
            pos_printer_ip: row.get::<String>(24).ok(),
            lut_number: row.get::<String>(25).ok().filter(|s| !s.trim().is_empty()),
            lut_valid_until: row.get::<i64>(26).ok(),
            tax_mode: row.get::<String>(27).unwrap_or_else(|_| "item".into()),
            global_tax_rate: row.get::<f64>(28).ok(),
            global_tax_rate_id: row.get::<String>(29).ok(),
            tax_inclusive: row.get::<i64>(30).unwrap_or(0),
            watermark: row.get::<i64>(31).unwrap_or(1),
        })),
        _ => Ok(None),
    }
}

// ── fin_set_tax_regime ────────────────────────────────────────────────────────

#[derive(Debug, Deserialize)]
pub struct SetTaxRegimeArgs {
    pub regime: String,
    pub country: String,
    pub currency: String,
    pub gstin: Option<String>,
    pub legal_name: Option<String>,
    pub dl_no: Option<String>,
    pub address: Option<String>,
    pub postal_code: Option<String>,
    pub invoice_terms: Option<String>,
    pub phone: Option<String>,
    pub state_code: Option<String>,
    pub default_bill_design: Option<String>,
    pub header_top_text: Option<String>,
    pub invoice_title_text: Option<String>,
    pub digital_sign_url: Option<String>,
    pub signatory_name: Option<String>,
    pub jurisdiction_city: Option<String>,
    pub auto_print_enabled: Option<bool>,
    pub pos_printer_type: Option<String>,
    pub pos_printer_ip: Option<String>,
    pub lut_number: Option<String>,
    pub lut_valid_until: Option<i64>,
    pub einvoice_enabled: Option<bool>,
    pub eway_enabled: Option<bool>,
    pub tax_mode: Option<String>,
    pub global_tax_rate: Option<f64>,
    pub global_tax_rate_id: Option<String>,
    pub tax_inclusive: Option<bool>,
    pub watermark: Option<bool>,
}

#[tauri::command]
pub async fn fin_set_tax_regime(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
    args: SetTaxRegimeArgs,
) -> Result<TaxConfig, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let now = Utc::now().timestamp();
    let id = format!("tc-{}", &profile_id[..profile_id.len().min(16)]);
    let tax_mode = args.tax_mode.unwrap_or_else(|| "item".to_string());
    let tax_inclusive = args.tax_inclusive.unwrap_or(false) as i64;
    let watermark = args.watermark.unwrap_or(true) as i64;

    conn.execute(
        "INSERT INTO fin_tax_configs
             (id, profile_id, regime, country, currency, gstin, legal_name,
              dl_no, address, postal_code, invoice_terms,
              phone, state_code, default_bill_design, header_top_text,
              invoice_title_text, digital_sign_url, signatory_name, jurisdiction_city,
              auto_print_enabled, pos_printer_type, pos_printer_ip,
              lut_number, lut_valid_until,
              einvoice_enabled, eway_enabled, tax_mode, global_tax_rate, global_tax_rate_id, tax_inclusive, watermark, created_at, updated_at)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19,?20,?21,?22,?23,?24,?25,?26,?27,?28,?29,?30,?31,?32,?32)
         ON CONFLICT(profile_id) DO UPDATE SET
           regime=excluded.regime, country=excluded.country, currency=excluded.currency,
           gstin=excluded.gstin, legal_name=excluded.legal_name,
           dl_no=excluded.dl_no, address=excluded.address, postal_code=excluded.postal_code,
           invoice_terms=excluded.invoice_terms,
           phone=excluded.phone, state_code=excluded.state_code,
           default_bill_design=excluded.default_bill_design,
           header_top_text=excluded.header_top_text,
           invoice_title_text=excluded.invoice_title_text,
           digital_sign_url=excluded.digital_sign_url,
           signatory_name=excluded.signatory_name,
           jurisdiction_city=excluded.jurisdiction_city,
           auto_print_enabled=excluded.auto_print_enabled,
           pos_printer_type=excluded.pos_printer_type,
           pos_printer_ip=excluded.pos_printer_ip,
           lut_number=excluded.lut_number,
           lut_valid_until=excluded.lut_valid_until,
           einvoice_enabled=excluded.einvoice_enabled, eway_enabled=excluded.eway_enabled,
           tax_mode=excluded.tax_mode, global_tax_rate=excluded.global_tax_rate, global_tax_rate_id=excluded.global_tax_rate_id,
           tax_inclusive=excluded.tax_inclusive,
           watermark=excluded.watermark,
           updated_at=excluded.updated_at",
        crate::turso_params![
            id.clone(),
            profile_id.clone(),
            args.regime.clone(),
            args.country.clone(),
            args.currency.clone(),
            args.gstin.clone(),
            args.legal_name.clone(),
            args.dl_no.clone(),
            args.address.clone(),
            args.postal_code.clone(),
            args.invoice_terms.clone(),
            args.phone.clone(),
            args.state_code.clone(),
            args.default_bill_design.clone().unwrap_or_else(|| "dotmatrix".to_string()),
            args.header_top_text.clone().unwrap_or_else(|| "[ OM ]".to_string()),
            args.invoice_title_text.clone().unwrap_or_else(|| "[ GST INVOICE ]".to_string()),
            args.digital_sign_url.clone(),
            args.signatory_name.clone(),
            args.jurisdiction_city.clone(),
            args.auto_print_enabled.unwrap_or(false) as i64,
            args.pos_printer_type.clone().unwrap_or_else(|| "system".to_string()),
            args.pos_printer_ip.clone().unwrap_or_default(),
            args.lut_number.clone(),
            args.lut_valid_until,
            args.einvoice_enabled.unwrap_or(false) as i64,
            args.eway_enabled.unwrap_or(false) as i64,
            tax_mode.clone(),
            args.global_tax_rate,
            args.global_tax_rate_id.clone(),
            tax_inclusive,
            watermark,
            now,
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    // If GST is being set up for the first time, seed default rates
    if args.regime == "GST" {
        let _ = seed_gst_rates_internal(&conn, &profile_id, now).await;
    }

    // If Global Tax Mode is chosen, remove any default rate on individual items
    if tax_mode == "global" {
        let _ = conn
            .execute(
                "UPDATE fin_tax_rates SET is_default = 0 WHERE profile_id = ?1",
                crate::turso_params![profile_id.clone()],
            )
            .await;
    }

    Ok(TaxConfig {
        id,
        profile_id,
        regime: args.regime,
        country: args.country,
        currency: args.currency,
        gstin: args.gstin,
        legal_name: args.legal_name,
        dl_no: args.dl_no,
        address: args.address,
        postal_code: args.postal_code,
        invoice_terms: args.invoice_terms,
        phone: args.phone,
        state_code: args.state_code,
        default_bill_design: args.default_bill_design,
        header_top_text: args.header_top_text,
        invoice_title_text: args.invoice_title_text,
        digital_sign_url: args.digital_sign_url,
        signatory_name: args.signatory_name,
        jurisdiction_city: args.jurisdiction_city,
        auto_print_enabled: args.auto_print_enabled.unwrap_or(false) as i64,
        pos_printer_type: args.pos_printer_type,
        pos_printer_ip: args.pos_printer_ip,
        lut_number: args.lut_number,
        lut_valid_until: args.lut_valid_until,
        einvoice_enabled: args.einvoice_enabled.unwrap_or(false) as i64,
        eway_enabled: args.eway_enabled.unwrap_or(false) as i64,
        tax_mode,
        global_tax_rate: args.global_tax_rate,
        global_tax_rate_id: args.global_tax_rate_id,
        tax_inclusive,
        watermark,
        created_at: now,
        updated_at: now,
    })
}

// ── seed GST rates (internal, called from fin_set_tax_regime) ────────────────

async fn seed_gst_rates_internal(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    now: i64,
) -> Result<(), String> {
    let presets = [
        ("exempt", "Exempt / Nil", 0.0, r#"{"cgst":0,"sgst":0}"#),
        ("gst_5", "GST 5%", 5.0, r#"{"cgst":2.5,"sgst":2.5}"#),
        ("gst_12", "GST 12%", 12.0, r#"{"cgst":6,"sgst":6}"#),
        ("gst_18", "GST 18%", 18.0, r#"{"cgst":9,"sgst":9}"#),
        ("gst_28", "GST 28%", 28.0, r#"{"cgst":14,"sgst":14}"#),
    ];

    let mut requests = Vec::with_capacity(presets.len() + 1);
    for (slug, name, rate, components) in presets {
        let rate_id = format!("{}_{}", profile_id, slug);
        requests.push(serde_json::json!({
            "type": "execute",
            "stmt": {
                "sql": "INSERT INTO fin_tax_rates (id, profile_id, name, rate_pct, components, is_active, created_at) \
                        VALUES (?1, ?2, ?3, ?4, ?5, 1, ?6) \
                        ON CONFLICT(id) DO UPDATE SET \
                          name=excluded.name, \
                          rate_pct=excluded.rate_pct, \
                          components=excluded.components, \
                          is_active=1",
                "args": [
                    { "type": "text", "value": rate_id },
                    { "type": "text", "value": profile_id },
                    { "type": "text", "value": name },
                    { "type": "float", "value": rate },
                    { "type": "text", "value": components },
                    { "type": "integer", "value": now.to_string() },
                ]
            }
        }));
    }
    requests.push(serde_json::json!({ "type": "close" }));
    let body = serde_json::json!({ "requests": requests });
    conn.send_pipeline_request(&body)
        .await
        .map_err(|e| e.to_string())?;

    Ok(())
}

// ── fin_seed_gst_rates ────────────────────────────────────────────────────────
// Public command — reseed GST rates (useful if user deleted them)

#[tauri::command]
pub async fn fin_seed_gst_rates(window: tauri::WebviewWindow,state: State<'_, Arc<AppState>>) -> Result<(), String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let now = Utc::now().timestamp();
    seed_gst_rates_internal(&conn, &profile_id, now).await
}

// ── fin_set_default_tax_rate ──────────────────────────────────────────────────
// Sets is_default=1 on one rate, clears all others for this profile.
// Called from Tax → Settings when user picks a default slab.

#[tauri::command]
pub async fn fin_set_default_tax_rate(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
    rate_id: String,
) -> Result<(), String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // Clear all defaults first
    conn.execute(
        "UPDATE fin_tax_rates SET is_default = 0 WHERE profile_id = ?1",
        crate::turso_params![profile_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    // Set the chosen one if non-empty
    let r_id = rate_id.trim();
    if !r_id.is_empty() && r_id != "none" {
        conn.execute(
            "UPDATE fin_tax_rates SET is_default = 1 WHERE id = ?1 AND profile_id = ?2",
            crate::turso_params![r_id.to_string(), profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;
    }

    Ok(())
}

// ── fin_get_default_tax_rate ──────────────────────────────────────────────────
// Returns the id of the current default rate, or null if none set.

#[tauri::command]
pub async fn fin_get_default_tax_rate(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<Option<String>, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id FROM fin_tax_rates WHERE profile_id = ?1 AND is_default = 1 LIMIT 1",
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Ok(Some(row)) = rows.next().await {
        Ok(row.get::<String>(0).ok())
    } else {
        Ok(None)
    }
}

// ── fin_list_tax_rates ────────────────────────────────────────────────────────

#[tauri::command]
pub async fn fin_list_tax_rates(window: tauri::WebviewWindow,state: State<'_, Arc<AppState>>) -> Result<Vec<TaxRate>, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let stmt = conn
        .prepare(
            "SELECT id, profile_id, name, rate_pct, components, is_active, created_at
             FROM fin_tax_rates WHERE profile_id = ?1 AND is_active = 1
             ORDER BY rate_pct ASC",
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut rows = stmt
        .query(crate::turso_params![profile_id.clone()])
        .await
        .map_err(|e| e.to_string())?;
    let mut out = Vec::new();

    while let Ok(Some(row)) = rows.next().await {
        out.push(TaxRate {
            id: row.get::<String>(0).unwrap_or_default(),
            profile_id: row.get::<String>(1).unwrap_or_default(),
            name: row.get::<String>(2).unwrap_or_default(),
            rate_pct: row.get::<f64>(3).unwrap_or(0.0),
            components: row.get::<String>(4).unwrap_or_else(|_| "{}".into()),
            is_active: row.get::<i64>(5).unwrap_or(1),
            created_at: row.get::<i64>(6).unwrap_or(0),
        });
    }

    if out.is_empty() {
        let now = chrono::Utc::now().timestamp();
        let _ = seed_gst_rates_internal(&conn, &profile_id, now).await;
        if let Ok(mut new_rows) = stmt.query(crate::turso_params![profile_id]).await {
            while let Ok(Some(row)) = new_rows.next().await {
                out.push(TaxRate {
                    id: row.get::<String>(0).unwrap_or_default(),
                    profile_id: row.get::<String>(1).unwrap_or_default(),
                    name: row.get::<String>(2).unwrap_or_default(),
                    rate_pct: row.get::<f64>(3).unwrap_or(0.0),
                    components: row.get::<String>(4).unwrap_or_else(|_| "{}".into()),
                    is_active: row.get::<i64>(5).unwrap_or(1),
                    created_at: row.get::<i64>(6).unwrap_or(0),
                });
            }
        }
    }

    Ok(out)
}

// ── fin_create_tax_rate ───────────────────────────────────────────────────────

#[derive(Debug, Deserialize)]
pub struct CreateTaxRateArgs {
    pub name: String,
    pub rate_pct: f64,
    pub components: Option<String>, // JSON {"cgst":9,"sgst":9}
}

#[tauri::command]
pub async fn fin_create_tax_rate(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
    args: CreateTaxRateArgs,
) -> Result<TaxRate, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let now = Utc::now().timestamp();
    let id = new_id();
    let components = args.components.unwrap_or_else(|| "{}".into());

    conn.execute(
        "INSERT INTO fin_tax_rates (id, profile_id, name, rate_pct, components, is_active, created_at)
         VALUES (?1,?2,?3,?4,?5,1,?6)",
        crate::turso_params![id.clone(), profile_id.clone(), args.name.clone(), args.rate_pct, components.clone(), now],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(TaxRate {
        id,
        profile_id,
        name: args.name,
        rate_pct: args.rate_pct,
        components,
        is_active: 1,
        created_at: now,
    })
}

// ── fin_delete_tax_rate (soft) ────────────────────────────────────────────────

#[tauri::command]
pub async fn fin_delete_tax_rate(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
    rate_id: String,
) -> Result<(), String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE fin_tax_rates SET is_active = 0 WHERE id = ?1 AND profile_id = ?2",
        crate::turso_params![rate_id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(())
}

// ── fin_assign_tax_rate_to_item ───────────────────────────────────────────────

#[tauri::command]
pub async fn fin_assign_tax_rate_to_item(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
    item_id: String,
    rate_id: Option<String>,
) -> Result<(), String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE shop_items SET tax_rate_id = ?1 WHERE id = ?2 AND profile_id = ?3",
        crate::turso_params![rate_id, item_id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(())
}

// ── fin_get_item_tax_rate ─────────────────────────────────────────────────────

#[derive(Debug, Serialize)]
pub struct ItemTaxRate {
    pub tax_rate_id: String,
    pub name: String,
    pub rate_pct: f64,
}

/// Returns the tax rate currently assigned to a shop item, or null if none.
#[tauri::command]
pub async fn fin_get_item_tax_rate(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
    item_id: String,
) -> Result<Option<ItemTaxRate>, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT tr.id, tr.name, tr.rate_pct \
         FROM shop_items si \
         JOIN fin_tax_rates tr ON tr.id = si.tax_rate_id \
         WHERE si.id = ?1 AND si.profile_id = ?2 \
         LIMIT 1",
            crate::turso_params![item_id, profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Ok(Some(row)) = rows.next().await {
        Ok(Some(ItemTaxRate {
            tax_rate_id: row.get::<String>(0).unwrap_or_default(),
            name: row.get::<String>(1).unwrap_or_default(),
            rate_pct: row.get::<f64>(2).unwrap_or(0.0),
        }))
    } else {
        Ok(None)
    }
}

// ── Tax Analytics ────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TaxAnalytics {
    pub id: String,
    pub profile_id: String,
    pub total_tax_collected: f64,
    pub total_taxable_amount: f64,
    pub total_itc_claimed: f64,
    pub net_tax_liability: f64,
    pub total_tax_invoices: i64,
    pub tax_7d: String,
    pub tax_30d: String,
    pub tax_12m: String,
    pub liability_7d: String,
    pub liability_30d: String,
    pub liability_12m: String,
    pub tax_lifetime: String,
    pub liability_lifetime: String,
    pub itc_lifetime: String,
    pub slab_breakdown: String,
    pub last_aggregated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MonthlyTaxPoint {
    pub month: String,      // "2026-05"
    pub label: String,      // "May"
    pub tax: f64,          // tax collected
    pub taxable: f64,      // taxable turnover
    pub itc: f64,          // input tax credit
    pub liability: f64,    // net tax liability
    pub invoices: i64,     // invoice count
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DailyTaxPoint {
    pub date: String,       // "YYYY-MM-DD"
    pub tax: f64,
    pub taxable: f64,
    pub itc: f64,
    pub liability: f64,
    pub invoices: i64,
}

#[tauri::command]
pub async fn fin_aggregate_tax_analytics(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<TaxAnalytics, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let now = Utc::now();
    let now_ts = now.timestamp();
    let now_iso = now.format("%Y-%m-%dT%H:%M:%SZ").to_string();
    let analytics_id = format!("ta-{}", &profile_id[..profile_id.len().min(32)]);

    let ts_7d = now_ts - 7 * 86_400;
    let ts_30d = now_ts - 30 * 86_400;

    // Prepare 12 month buckets
    let mut monthly_points: Vec<MonthlyTaxPoint> = Vec::with_capacity(12);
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

        monthly_points.push(MonthlyTaxPoint {
            month: m_str,
            label,
            tax: 0.0,
            taxable: 0.0,
            itc: 0.0,
            liability: 0.0,
            invoices: 0,
        });
    }

    // 1. Query Sales Tax (Monthly + Lifetime)
    let sales_stmt = conn
        .prepare(
            "SELECT
               strftime('%Y-%m', doc_date, 'unixepoch') AS m,
               COALESCE(SUM(tax_amount), 0) AS tax_sum,
               COALESCE(SUM(taxable_amt), 0) AS taxable_sum,
               COUNT(*) AS inv_cnt
             FROM shop_documents
             WHERE profile_id = ?1
               AND doc_type IN ('invoice', 'pos', 'sales_order')
               AND status IN ('confirmed', 'paid', 'partial')
             GROUP BY m",
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut sales_rows = sales_stmt
        .query(crate::turso_params![profile_id.clone()])
        .await
        .map_err(|e| e.to_string())?;

    let mut total_tax_collected = 0.0;
    let mut total_taxable_amount = 0.0;
    let mut total_tax_invoices = 0i64;

    while let Ok(Some(row)) = sales_rows.next().await {
        let m = row.get::<String>(0).unwrap_or_default();
        let tax_sum = row.get::<f64>(1).unwrap_or(0.0);
        let taxable_sum = row.get::<f64>(2).unwrap_or(0.0);
        let inv_cnt = row.get::<i64>(3).unwrap_or(0);

        total_tax_collected += tax_sum;
        total_taxable_amount += taxable_sum;
        total_tax_invoices += inv_cnt;

        if let Some(pt) = monthly_points.iter_mut().find(|p| p.month == m) {
            pt.tax += tax_sum;
            pt.taxable += taxable_sum;
            pt.invoices += inv_cnt;
        }
    }

    // 2. Query Inward ITC (Monthly + Lifetime)
    let itc_stmt = conn
        .prepare(
            "SELECT
               strftime('%Y-%m', doc_date, 'unixepoch') AS m,
               COALESCE(SUM(tax_amount), 0) AS itc_sum
             FROM shop_documents
             WHERE profile_id = ?1
               AND doc_type IN ('vendor_bill', 'purchase_order', 'goods_receipt', 'expense')
               AND status IN ('confirmed', 'paid', 'partial')
             GROUP BY m",
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut itc_rows = itc_stmt
        .query(crate::turso_params![profile_id.clone()])
        .await
        .map_err(|e| e.to_string())?;

    let mut total_itc_claimed = 0.0;

    while let Ok(Some(row)) = itc_rows.next().await {
        let m = row.get::<String>(0).unwrap_or_default();
        let itc_sum = row.get::<f64>(1).unwrap_or(0.0);

        total_itc_claimed += itc_sum;

        if let Some(pt) = monthly_points.iter_mut().find(|p| p.month == m) {
            pt.itc += itc_sum;
        }
    }

    // 3. Compute net liability for each month and total
    for pt in monthly_points.iter_mut() {
        pt.liability = (pt.tax - pt.itc).max(0.0);
    }
    let net_tax_liability = (total_tax_collected - total_itc_claimed).max(0.0);

    // 4. Rate slab breakdown
    let slab_stmt = conn
        .prepare(
            "SELECT
               COALESCE(NULLIF(tr.name, ''), 'Standard') AS slab,
               COALESCE(SUM(l.tax_amount), 0) AS slab_tax
             FROM shop_document_lines l
             JOIN shop_documents d ON d.id = l.document_id
             LEFT JOIN fin_tax_rates tr ON tr.id = l.tax_rate_id
             WHERE d.profile_id = ?1
               AND d.doc_type IN ('invoice', 'pos', 'sales_order')
               AND d.status IN ('confirmed', 'paid', 'partial')
             GROUP BY slab",
        )
        .await;

    let mut slab_map = std::collections::HashMap::new();
    if let Ok(stmt) = slab_stmt {
        if let Ok(mut srows) = stmt.query(crate::turso_params![profile_id.clone()]).await {
            while let Ok(Some(row)) = srows.next().await {
                let slab_name = row.get::<String>(0).unwrap_or_default();
                let slab_tax = row.get::<f64>(1).unwrap_or(0.0);
                if !slab_name.is_empty() {
                    slab_map.insert(slab_name, slab_tax);
                }
            }
        }
    }

    // 5. Daily 7d and 30d queries
    let mut tax_7d_vec: Vec<DailyTaxPoint> = Vec::new();
    let mut tax_30d_vec: Vec<DailyTaxPoint> = Vec::new();
    let offset_secs = chrono::Local::now().offset().local_minus_utc();
    let tz_mod = format!("{:+}", offset_secs) + " seconds";

    if let Ok(dstmt) = conn.prepare(
        "SELECT date(doc_date, 'unixepoch', ?3) AS d, COALESCE(SUM(tax_amount), 0), COALESCE(SUM(taxable_amt), 0), COUNT(*)
         FROM shop_documents
         WHERE profile_id = ?1 AND doc_type IN ('invoice', 'pos', 'sales_order') AND status IN ('confirmed', 'paid', 'partial') AND doc_date >= ?2
         GROUP BY d ORDER BY d"
    ).await {
        if let Ok(mut drows) = dstmt.query(crate::turso_params![profile_id.clone(), ts_30d, tz_mod]).await {
            while let Ok(Some(row)) = drows.next().await {
                let d = row.get::<String>(0).unwrap_or_default();
                let tax = row.get::<f64>(1).unwrap_or(0.0);
                let taxable = row.get::<f64>(2).unwrap_or(0.0);
                let invs = row.get::<i64>(3).unwrap_or(0);
                tax_30d_vec.push(DailyTaxPoint {
                    date: d.clone(),
                    tax,
                    taxable,
                    itc: 0.0,
                    liability: tax,
                    invoices: invs,
                });
                if let Ok(entry_ts) = chrono::NaiveDate::parse_from_str(&d, "%Y-%m-%d") {
                    if entry_ts.and_hms_opt(0, 0, 0).map(|dt| dt.and_utc().timestamp()).unwrap_or(0) >= ts_7d {
                        tax_7d_vec.push(DailyTaxPoint {
                            date: d,
                            tax,
                            taxable,
                            itc: 0.0,
                            liability: tax,
                            invoices: invs,
                        });
                    }
                }
            }
        }
    }

    // 6. Yearly lifetime map
    let mut yearly_map = std::collections::HashMap::new();
    let mut yearly_liab_map = std::collections::HashMap::new();
    let mut yearly_itc_map = std::collections::HashMap::new();
    if let Ok(ystmt) = conn.prepare(
        "SELECT strftime('%Y', doc_date, 'unixepoch') AS y, COALESCE(SUM(tax_amount), 0)
         FROM shop_documents
         WHERE profile_id = ?1 AND doc_type IN ('invoice', 'pos', 'sales_order') AND status IN ('confirmed', 'paid', 'partial')
         GROUP BY y"
    ).await {
        if let Ok(mut yrows) = ystmt.query(crate::turso_params![profile_id.clone()]).await {
            while let Ok(Some(row)) = yrows.next().await {
                let y = row.get::<String>(0).unwrap_or_default();
                let t = row.get::<f64>(1).unwrap_or(0.0);
                if !y.is_empty() {
                    yearly_map.insert(y.clone(), t);
                    yearly_liab_map.insert(y, t);
                }
            }
        }
    }

    if let Ok(ystmt2) = conn.prepare(
        "SELECT strftime('%Y', doc_date, 'unixepoch') AS y, COALESCE(SUM(tax_amount), 0)
         FROM shop_documents
         WHERE profile_id = ?1 AND doc_type IN ('vendor_bill', 'purchase_order', 'goods_receipt', 'expense') AND status IN ('confirmed', 'paid', 'partial')
         GROUP BY y"
    ).await {
        if let Ok(mut yrows2) = ystmt2.query(crate::turso_params![profile_id.clone()]).await {
            while let Ok(Some(row)) = yrows2.next().await {
                let y = row.get::<String>(0).unwrap_or_default();
                let itc = row.get::<f64>(1).unwrap_or(0.0);
                if !y.is_empty() {
                    yearly_itc_map.insert(y.clone(), itc);
                    if let Some(l) = yearly_liab_map.get_mut(&y) {
                        *l = (*l - itc).max(0.0);
                    }
                }
            }
        }
    }

    let slab_breakdown = serde_json::to_string(&slab_map).unwrap_or_else(|_| "{}".into());
    let tax_7d = serde_json::to_string(&tax_7d_vec.iter().map(|p| serde_json::json!({"date": p.date, "tax": p.tax})).collect::<Vec<_>>()).unwrap_or_else(|_| "[]".into());
    let tax_30d = serde_json::to_string(&tax_30d_vec.iter().map(|p| serde_json::json!({"date": p.date, "tax": p.tax})).collect::<Vec<_>>()).unwrap_or_else(|_| "[]".into());
    let liability_7d = serde_json::to_string(&tax_7d_vec.iter().map(|p| serde_json::json!({"date": p.date, "liability": p.liability})).collect::<Vec<_>>()).unwrap_or_else(|_| "[]".into());
    let liability_30d = serde_json::to_string(&tax_30d_vec.iter().map(|p| serde_json::json!({"date": p.date, "liability": p.liability})).collect::<Vec<_>>()).unwrap_or_else(|_| "[]".into());

    let tax_12m = serde_json::to_string(&monthly_points.iter().map(|p| serde_json::json!({
        "month": p.month,
        "label": p.label,
        "tax": p.tax,
        "taxable": p.taxable,
        "itc": p.itc,
        "liability": p.liability,
        "invoices": p.invoices
    })).collect::<Vec<_>>()).unwrap_or_else(|_| "[]".into());
    let liability_12m = serde_json::to_string(&monthly_points.iter().map(|p| serde_json::json!({"month": p.month, "label": p.label, "liability": p.liability})).collect::<Vec<_>>()).unwrap_or_else(|_| "[]".into());

    let tax_lifetime = serde_json::to_string(&yearly_map).unwrap_or_else(|_| "{}".into());
    let liability_lifetime = serde_json::to_string(&yearly_liab_map).unwrap_or_else(|_| "{}".into());
    let itc_lifetime = serde_json::to_string(&yearly_itc_map).unwrap_or_else(|_| "{}".into());

    // 7. Upsert into fin_tax_analytics
    conn.execute(
        "INSERT INTO fin_tax_analytics
           (id, profile_id, total_tax_collected, total_taxable_amount, total_itc_claimed,
            net_tax_liability, total_tax_invoices, tax_7d, tax_30d, tax_12m,
            liability_7d, liability_30d, liability_12m,
            tax_lifetime, liability_lifetime, itc_lifetime, slab_breakdown,
            last_aggregated_at, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?18, ?18)
         ON CONFLICT(profile_id) DO UPDATE SET
           total_tax_collected = excluded.total_tax_collected,
           total_taxable_amount = excluded.total_taxable_amount,
           total_itc_claimed = excluded.total_itc_claimed,
           net_tax_liability = excluded.net_tax_liability,
           total_tax_invoices = excluded.total_tax_invoices,
           tax_7d = excluded.tax_7d,
           tax_30d = excluded.tax_30d,
           tax_12m = excluded.tax_12m,
           liability_7d = excluded.liability_7d,
           liability_30d = excluded.liability_30d,
           liability_12m = excluded.liability_12m,
           tax_lifetime = excluded.tax_lifetime,
           liability_lifetime = excluded.liability_lifetime,
           itc_lifetime = excluded.itc_lifetime,
           slab_breakdown = excluded.slab_breakdown,
           last_aggregated_at = excluded.last_aggregated_at,
           updated_at = excluded.updated_at",
        crate::turso_params![
            analytics_id.clone(),
            profile_id.clone(),
            total_tax_collected,
            total_taxable_amount,
            total_itc_claimed,
            net_tax_liability,
            total_tax_invoices,
            tax_7d.clone(),
            tax_30d.clone(),
            tax_12m.clone(),
            liability_7d.clone(),
            liability_30d.clone(),
            liability_12m.clone(),
            tax_lifetime.clone(),
            liability_lifetime.clone(),
            itc_lifetime.clone(),
            slab_breakdown.clone(),
            now_iso.clone(),
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(TaxAnalytics {
        id: analytics_id,
        profile_id,
        total_tax_collected,
        total_taxable_amount,
        total_itc_claimed,
        net_tax_liability,
        total_tax_invoices,
        tax_7d,
        tax_30d,
        tax_12m,
        liability_7d,
        liability_30d,
        liability_12m,
        tax_lifetime,
        liability_lifetime,
        itc_lifetime,
        slab_breakdown,
        last_aggregated_at: now_iso,
    })
}

#[tauri::command]
pub async fn fin_get_tax_analytics(
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<TaxAnalytics, String> {
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let stmt = conn
        .prepare(
            "SELECT id, profile_id, total_tax_collected, total_taxable_amount, total_itc_claimed,
                    net_tax_liability, total_tax_invoices,
                    COALESCE(tax_7d, '[]'), COALESCE(tax_30d, '[]'), COALESCE(tax_12m, '[]'),
                    COALESCE(liability_7d, '[]'), COALESCE(liability_30d, '[]'), COALESCE(liability_12m, '[]'),
                    COALESCE(tax_lifetime, '{}'), COALESCE(liability_lifetime, '{}'), COALESCE(itc_lifetime, '{}'),
                    slab_breakdown,
                    last_aggregated_at
             FROM fin_tax_analytics
             WHERE profile_id = ?1 LIMIT 1",
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut rows = stmt
        .query(crate::turso_params![profile_id.clone()])
        .await
        .map_err(|e| e.to_string())?;

    if let Ok(Some(row)) = rows.next().await {
        Ok(TaxAnalytics {
            id: row.get::<String>(0).unwrap_or_default(),
            profile_id: row.get::<String>(1).unwrap_or_default(),
            total_tax_collected: row.get::<f64>(2).unwrap_or(0.0),
            total_taxable_amount: row.get::<f64>(3).unwrap_or(0.0),
            total_itc_claimed: row.get::<f64>(4).unwrap_or(0.0),
            net_tax_liability: row.get::<f64>(5).unwrap_or(0.0),
            total_tax_invoices: row.get::<i64>(6).unwrap_or(0),
            tax_7d: row.get::<String>(7).unwrap_or_else(|_| "[]".into()),
            tax_30d: row.get::<String>(8).unwrap_or_else(|_| "[]".into()),
            tax_12m: row.get::<String>(9).unwrap_or_else(|_| "[]".into()),
            liability_7d: row.get::<String>(10).unwrap_or_else(|_| "[]".into()),
            liability_30d: row.get::<String>(11).unwrap_or_else(|_| "[]".into()),
            liability_12m: row.get::<String>(12).unwrap_or_else(|_| "[]".into()),
            tax_lifetime: row.get::<String>(13).unwrap_or_else(|_| "{}".into()),
            liability_lifetime: row.get::<String>(14).unwrap_or_else(|_| "{}".into()),
            itc_lifetime: row.get::<String>(15).unwrap_or_else(|_| "{}".into()),
            slab_breakdown: row.get::<String>(16).unwrap_or_else(|_| "{}".into()),
            last_aggregated_at: row.get::<String>(17).unwrap_or_default(),
        })
    } else {
        // Not aggregated yet — run aggregate on demand
        fin_aggregate_tax_analytics(window.clone(), state).await
    }
}


// src-tauri/src/commands/fin/eway.rs — e-way bill stub (India)
// Required for goods movement > ₹50,000 between states.
use crate::AppState;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;

#[derive(Debug, Serialize, Deserialize)]
pub struct EWayBill {
    pub id: String,
    pub document_id: String,
    pub ewb_number: String,
    pub vehicle_number: Option<String>,
    pub transport_mode: String,
    pub distance_km: f64,
    pub valid_upto: i64,
    pub status: String,
    pub created_at: i64,
}

#[derive(Debug, Deserialize)]
pub struct GenerateEwayBillArgs {
    pub document_id: String,
    pub vehicle_number: Option<String>,
    pub transport_mode: Option<String>,
    pub distance_km: Option<f64>,
}

#[tauri::command]
pub async fn fin_generate_eway_bill(
    state: State<'_, Arc<AppState>>,
    args: GenerateEwayBillArgs,
) -> Result<EWayBill, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let now = Utc::now().timestamp();

    let ewb_number = format!("EWB{}", now);
    let id = format!("eway-{:x}", now as u32);
    let distance = args.distance_km.unwrap_or(0.0);
    let mode = args.transport_mode.as_deref().unwrap_or("road").to_string();
    // Validity: 1 day per 200km for road, or 1 day minimum
    let validity_days = ((distance / 200.0).ceil() as i64).max(1);
    let valid_upto = now + validity_days * 86400;

    conn.execute(
        "INSERT OR IGNORE INTO fin_eway_bill_log
         (id, profile_id, document_id, ewb_number, vehicle_number, transport_mode,
          distance_km, valid_upto, status, created_at)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,'generated',?9)",
        crate::turso_params![
            id.clone(),
            profile_id,
            args.document_id.clone(),
            ewb_number.clone(),
            args.vehicle_number.clone(),
            mode.clone(),
            distance,
            valid_upto,
            now
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(EWayBill {
        id,
        document_id: args.document_id,
        ewb_number,
        vehicle_number: args.vehicle_number,
        transport_mode: mode,
        distance_km: distance,
        valid_upto,
        status: "generated".into(),
        created_at: now,
    })
}

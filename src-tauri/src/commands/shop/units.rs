// src-tauri/src/commands/shop/units.rs
//
// Shop units commands — Phase 1
//
// What this file does:
//   Units define how quantity is measured (pcs, kg, litre, hour, etc.).
//   A default "Piece" unit is seeded on shop install.
//   list_units is the only command needed in Phase 1 — units are rarely changed.
//
// Tables used: shop_units
// Commands: list_units

use crate::AppState;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;

// ── Types ─────────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShopUnit {
    pub id: String,
    pub profile_id: String,
    pub name: String,
    pub symbol: String,
    pub unit_type: String,
    pub is_decimal: i64,
    pub is_active: i64,
}

// ── Commands ──────────────────────────────────────────────────────────────────

/// List all active units for the active profile.
#[tauri::command]
pub async fn shop_list_units(state: State<'_, Arc<AppState>>) -> Result<Vec<ShopUnit>, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id, profile_id, name, symbol, unit_type, is_decimal, is_active \
         FROM shop_units \
         WHERE profile_id = ? AND is_active = 1 \
         ORDER BY name ASC",
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut units = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        units.push(ShopUnit {
            id: row.get(0).unwrap_or_default(),
            profile_id: row.get(1).unwrap_or_default(),
            name: row.get(2).unwrap_or_default(),
            symbol: row.get(3).unwrap_or_default(),
            unit_type: row.get(4).unwrap_or_else(|_| "count".to_string()),
            is_decimal: row.get(5).unwrap_or(0),
            is_active: row.get(6).unwrap_or(1),
        });
    }

    Ok(units)
}

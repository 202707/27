// src-tauri/src/commands/shop/restaurant.rs
//
// WHAT:  Restaurant, Café & Cloud Kitchen management commands — Phase 5 (Book Time).
//
// DOMAIN SCHEMA TARGETS:
//   shop_locations      — Physical dining spots (tables, counters, private rooms)
//   shop_reservations   — Anti-double-booking time slot reservation ledger
//   shop_documents      — Used for KOT (doc_type='kot') & Restaurant Invoices
//   shop_document_lines — Items included in KOT / Bill
//   shop_bom_headers    — Recipe header for finished menu dishes
//   shop_bom_lines      — Raw ingredients required per recipe yield
//
// RULES: No server$, pure Rust Tauri commands using AppState. Zero system keychain dependencies.

use crate::AppState;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::State;

// ── Structs & Data Types ──────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShopTable {
    pub id: String,
    pub profile_id: String,
    pub location_type: String, // 'table' | 'room' | 'counter'
    pub name: String,          // e.g. "Table 4"
    pub number: Option<String>,
    pub floor: Option<String>, // e.g. "Main Floor", "Terrace"
    pub capacity: i64,
    pub base_rate: f64,
    pub amenities: String,     // JSON string e.g. '["AC", "Window"]'
    pub status: String,        // 'available' | 'occupied' | 'reserved' | 'maintenance'
    pub is_active: i64,
    pub sort_order: i64,
}

#[derive(Debug, Deserialize)]
pub struct CreateTableData {
    pub name: String,
    pub number: Option<String>,
    pub floor: Option<String>,
    pub capacity: Option<i64>,
    pub base_rate: Option<f64>,
    pub amenities: Option<Vec<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShopReservation {
    pub id: String,
    pub profile_id: String,
    pub item_id: String,
    pub item_type: String,     // 'table' | 'service' | 'stay'
    pub location_id: Option<String>,
    pub staff_id: Option<String>,
    pub order_id: Option<String>,
    pub document_id: Option<String>,
    pub customer_id: Option<String>,
    pub status: String,        // 'hold' | 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled'
    pub slot_start: i64,
    pub slot_end: i64,
    pub party_size: i64,
    pub notes: Option<String>,
    pub confirmed_at: Option<i64>,
    pub created_at: i64,
}

#[derive(Debug, Deserialize)]
pub struct CreateReservationData {
    pub item_id: String,
    pub location_id: Option<String>,
    pub staff_id: Option<String>,
    pub customer_id: Option<String>,
    pub slot_start: i64,
    pub slot_end: i64,
    pub party_size: Option<i64>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KOTLineItem {
    pub id: String,
    pub item_id: String,
    pub item_name: String,
    pub qty: f64,
    pub unit_price: Option<f64>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShopKOT {
    pub id: String,
    pub profile_id: String,
    pub doc_number: String,
    pub location_id: Option<String>,
    pub location_name: Option<String>,
    pub waiter_name: Option<String>,
    pub status: String, // 'pending' | 'cooking' | 'ready' | 'served' | 'cancelled'
    pub lines: Vec<KOTLineItem>,
    pub notes: Option<String>,
    pub created_at: i64,
}

#[derive(Debug, Deserialize)]
pub struct SendKOTData {
    pub location_id: Option<String>,
    pub waiter_name: Option<String>,
    pub lines: Vec<KOTLineItem>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BOMLine {
    pub id: String,
    pub component_item_id: String,
    pub component_item_name: String,
    pub qty_required: f64,
    pub unit: Option<String>,
    pub wastage_pct: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShopRecipe {
    pub id: String,
    pub profile_id: String,
    pub item_id: String,
    pub item_name: String,
    pub yield_qty: f64,
    pub yield_unit: Option<String>,
    pub lines: Vec<BOMLine>,
    pub notes: Option<String>,
    pub is_active: i64,
}

#[derive(Debug, Deserialize)]
pub struct SaveRecipeData {
    pub item_id: String,
    pub yield_qty: f64,
    pub yield_unit: Option<String>,
    pub lines: Vec<BOMLine>,
    pub notes: Option<String>,
}

fn now_ts() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64
}

fn now_micros() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_micros()
}

async fn ensure_restaurant_tables(conn: &crate::db::turso::TursoConn) {
    let stmts = [
        r#"CREATE TABLE IF NOT EXISTS shop_locations (
            id TEXT PRIMARY KEY,
            profile_id TEXT NOT NULL,
            location_type TEXT NOT NULL,
            name TEXT NOT NULL,
            number TEXT,
            floor TEXT,
            capacity INTEGER NOT NULL DEFAULT 1,
            base_rate REAL NOT NULL DEFAULT 0,
            amenities TEXT NOT NULL DEFAULT '[]',
            media_id TEXT,
            status TEXT NOT NULL DEFAULT 'available',
            is_active INTEGER NOT NULL DEFAULT 1,
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
            updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
        )"#,
        r#"CREATE TABLE IF NOT EXISTS shop_reservations (
            id TEXT PRIMARY KEY,
            profile_id TEXT NOT NULL,
            item_id TEXT NOT NULL,
            item_type TEXT NOT NULL DEFAULT 'table',
            location_id TEXT,
            staff_id TEXT,
            order_id TEXT,
            document_id TEXT,
            customer_id TEXT,
            status TEXT NOT NULL DEFAULT 'confirmed',
            slot_start INTEGER NOT NULL,
            slot_end INTEGER NOT NULL,
            party_size INTEGER NOT NULL DEFAULT 1,
            notes TEXT,
            confirmed_at INTEGER,
            created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
            updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
        )"#,
        r#"CREATE TABLE IF NOT EXISTS shop_staff (
            id TEXT PRIMARY KEY,
            profile_id TEXT NOT NULL,
            user_id TEXT,
            first_name TEXT,
            last_name TEXT,
            display_name TEXT,
            name TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'waiter',
            department TEXT,
            phone TEXT,
            email TEXT,
            commission_pct REAL NOT NULL DEFAULT 0,
            is_active INTEGER NOT NULL DEFAULT 1,
            created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
            updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
        )"#,
        r#"CREATE TABLE IF NOT EXISTS shop_bom_headers (
            id TEXT PRIMARY KEY,
            profile_id TEXT NOT NULL,
            item_id TEXT NOT NULL,
            variant_id TEXT,
            name TEXT NOT NULL,
            yield_qty REAL NOT NULL DEFAULT 1.0,
            yield_unit_id TEXT,
            is_default INTEGER NOT NULL DEFAULT 1,
            is_active INTEGER NOT NULL DEFAULT 1,
            created_at INTEGER NOT NULL DEFAULT (strftime('%s','now')),
            updated_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
        )"#,
        r#"CREATE TABLE IF NOT EXISTS shop_bom_lines (
            id TEXT PRIMARY KEY,
            bom_id TEXT NOT NULL,
            raw_item_id TEXT NOT NULL,
            raw_variant_id TEXT,
            qty REAL NOT NULL DEFAULT 1.0,
            unit_id TEXT,
            wastage_pct REAL NOT NULL DEFAULT 0.0,
            cost_allocation_pct REAL NOT NULL DEFAULT 100.0,
            sort_order INTEGER NOT NULL DEFAULT 0
        )"#,
    ];

    for s in stmts {
        let _ = conn.execute(s, vec![]).await;
    }
}

// ── Tables / Locations Commands ───────────────────────────────────────────────

#[tauri::command]
pub async fn shop_list_restaurant_tables(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<ShopTable>, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    ensure_restaurant_tables(&conn).await;

    let mut rows = conn
        .query(
            "SELECT id, profile_id, location_type, name, number, floor, capacity, \
                    base_rate, amenities, status, is_active, sort_order \
             FROM shop_locations \
             WHERE profile_id = ? AND (location_type IS NULL OR location_type IN ('table', 'room', 'counter', '')) AND (is_active = 1 OR is_active IS NULL) \
             ORDER BY sort_order ASC, name ASC",
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut tables = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        tables.push(ShopTable {
            id: row.get(0).unwrap_or_default(),
            profile_id: row.get(1).unwrap_or_default(),
            location_type: row.get(2).unwrap_or_else(|_| "table".into()),
            name: row.get(3).unwrap_or_default(),
            number: row.get(4).ok(),
            floor: row.get(5).ok(),
            capacity: row.get(6).unwrap_or(1),
            base_rate: row.get(7).unwrap_or(0.0),
            amenities: row.get(8).unwrap_or_else(|_| "[]".into()),
            status: row.get(9).unwrap_or_else(|_| "available".into()),
            is_active: row.get(10).unwrap_or(1),
            sort_order: row.get(11).unwrap_or(0),
        });
    }
    Ok(tables)
}

#[tauri::command]
pub async fn shop_create_restaurant_table(
    data: CreateTableData,
    state: State<'_, Arc<AppState>>,
) -> Result<ShopTable, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    ensure_restaurant_tables(&conn).await;

    let id = format!("tbl-{}", now_micros());
    let amenities_json = serde_json::to_string(&data.amenities.unwrap_or_default())
        .unwrap_or_else(|_| "[]".into());
    let capacity = data.capacity.unwrap_or(4);
    let base_rate = data.base_rate.unwrap_or(0.0);

    conn.execute(
        "INSERT INTO shop_locations \
         (id, profile_id, location_type, name, number, floor, capacity, base_rate, amenities, status, is_active) \
         VALUES (?, ?, 'table', ?, ?, ?, ?, ?, ?, 'available', 1)",
        crate::turso_params![
            id.clone(),
            profile_id.clone(),
            data.name.clone(),
            data.number.clone(),
            data.floor.clone(),
            capacity,
            base_rate,
            amenities_json.clone(),
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(ShopTable {
        id,
        profile_id,
        location_type: "table".into(),
        name: data.name,
        number: data.number,
        floor: data.floor,
        capacity,
        base_rate,
        amenities: amenities_json,
        status: "available".into(),
        is_active: 1,
        sort_order: 0,
    })
}

#[tauri::command]
pub async fn shop_update_table_status(
    table_id: String,
    status: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE shop_locations SET status = ?, updated_at = (strftime('%s','now')) \
         WHERE id = ? AND profile_id = ?",
        crate::turso_params![status, table_id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
pub async fn shop_delete_restaurant_table(
    table_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE shop_locations SET is_active = 0 WHERE id = ? AND profile_id = ?",
        crate::turso_params![table_id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(())
}

// ── Reservations & Availability Commands ──────────────────────────────────────

#[tauri::command]
pub async fn shop_check_table_availability(
    location_id: String,
    slot_start: i64,
    slot_end: i64,
    state: State<'_, Arc<AppState>>,
) -> Result<bool, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT COUNT(*) FROM shop_reservations \
             WHERE profile_id = ? AND location_id = ? AND status IN ('hold', 'confirmed', 'checked_in') \
               AND ((slot_start <= ? AND slot_end > ?) OR (slot_start < ? AND slot_end >= ?) OR (slot_start >= ? AND slot_end <= ?))",
            crate::turso_params![
                profile_id,
                location_id,
                slot_start,
                slot_start,
                slot_end,
                slot_end,
                slot_start,
                slot_end
            ],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Ok(Some(row)) = rows.next().await {
        let count: i64 = row.get(0).unwrap_or(0);
        return Ok(count == 0);
    }

    Ok(true)
}

#[tauri::command]
pub async fn shop_list_restaurant_reservations(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<ShopReservation>, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id, profile_id, item_id, item_type, location_id, staff_id, order_id, document_id, \
                    customer_id, status, slot_start, slot_end, party_size, notes, confirmed_at, created_at \
             FROM shop_reservations \
             WHERE profile_id = ? \
             ORDER BY slot_start DESC",
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut list = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        list.push(ShopReservation {
            id: row.get(0).unwrap_or_default(),
            profile_id: row.get(1).unwrap_or_default(),
            item_id: row.get(2).unwrap_or_default(),
            item_type: row.get(3).unwrap_or_else(|_| "table".into()),
            location_id: row.get(4).ok(),
            staff_id: row.get(5).ok(),
            order_id: row.get(6).ok(),
            document_id: row.get(7).ok(),
            customer_id: row.get(8).ok(),
            status: row.get(9).unwrap_or_else(|_| "confirmed".into()),
            slot_start: row.get(10).unwrap_or(0),
            slot_end: row.get(11).unwrap_or(0),
            party_size: row.get(12).unwrap_or(1),
            notes: row.get(13).ok(),
            confirmed_at: row.get(14).ok(),
            created_at: row.get(15).unwrap_or(0),
        });
    }
    Ok(list)
}

#[tauri::command]
pub async fn shop_create_table_reservation(
    data: CreateReservationData,
    state: State<'_, Arc<AppState>>,
) -> Result<ShopReservation, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    if let Some(loc_id) = &data.location_id {
        let is_avail = shop_check_table_availability(
            loc_id.clone(),
            data.slot_start,
            data.slot_end,
            state.clone(),
        )
        .await?;
        if !is_avail {
            return Err("Selected table is already reserved or occupied for this time slot".into());
        }
    }

    let id = format!("res-{}", now_micros());
    let ts = now_ts();

    conn.execute(
        "INSERT INTO shop_reservations \
         (id, profile_id, item_id, item_type, location_id, staff_id, customer_id, status, slot_start, slot_end, party_size, notes, confirmed_at, created_at) \
         VALUES (?, ?, ?, 'table', ?, ?, ?, 'confirmed', ?, ?, ?, ?, ?, ?)",
        crate::turso_params![
            id.clone(),
            profile_id.clone(),
            data.item_id.clone(),
            data.location_id.clone(),
            data.staff_id.clone(),
            data.customer_id.clone(),
            data.slot_start,
            data.slot_end,
            data.party_size.unwrap_or(1),
            data.notes.clone(),
            ts,
            ts,
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    // If location assigned, update table status to 'reserved'
    if let Some(loc_id) = &data.location_id {
        let _ = conn.execute(
            "UPDATE shop_locations SET status = 'reserved' WHERE id = ? AND profile_id = ?",
            crate::turso_params![loc_id.clone(), profile_id.clone()],
        ).await;
    }

    Ok(ShopReservation {
        id,
        profile_id,
        item_id: data.item_id,
        item_type: "table".into(),
        location_id: data.location_id,
        staff_id: data.staff_id,
        order_id: None,
        document_id: None,
        customer_id: data.customer_id,
        status: "confirmed".into(),
        slot_start: data.slot_start,
        slot_end: data.slot_end,
        party_size: data.party_size.unwrap_or(1),
        notes: data.notes,
        confirmed_at: Some(ts),
        created_at: ts,
    })
}

#[tauri::command]
pub async fn shop_update_reservation_status(
    reservation_id: String,
    status: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE shop_reservations SET status = ?, updated_at = (strftime('%s','now')) WHERE id = ? AND profile_id = ?",
        crate::turso_params![status, reservation_id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(())
}

// ── Kitchen Order Tickets (KOT) Commands ─────────────────────────────────────

#[tauri::command]
pub async fn shop_send_kot(
    data: SendKOTData,
    state: State<'_, Arc<AppState>>,
) -> Result<ShopKOT, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    ensure_restaurant_tables(&conn).await;

    let ts = now_ts();
    let id = format!("kot-{}", now_micros());
    let doc_number = format!("KOT-{}", ts % 100000);

    // Save master document (doc_type = 'kot') with waiter_name stored in staff_id column
    conn.execute(
        "INSERT INTO shop_documents \
         (id, profile_id, doc_type, doc_number, location_id, staff_id, status, notes, created_at, updated_at) \
         VALUES (?, ?, 'kot', ?, ?, ?, 'pending', ?, ?, ?)",
        crate::turso_params![
            id.clone(),
            profile_id.clone(),
            doc_number.clone(),
            data.location_id.clone(),
            data.waiter_name.clone(),
            data.notes.clone(),
            ts,
            ts,
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    // Get location name if provided
    let mut loc_name = None;
    if let Some(loc_id) = &data.location_id {
        let mut r = conn
            .query(
                "SELECT name FROM shop_locations WHERE id = ? AND profile_id = ?",
                crate::turso_params![loc_id.clone(), profile_id.clone()],
            )
            .await
            .map_err(|e| e.to_string())?;
        if let Ok(Some(row)) = r.next().await {
            loc_name = row.get::<String>(0).ok();
        }
        // Mark table as occupied
        let _ = conn.execute(
            "UPDATE shop_locations SET status = 'occupied' WHERE id = ? AND profile_id = ?",
            crate::turso_params![loc_id.clone(), profile_id.clone()],
        ).await;
    }

    // Save lines (dish name is stored in description, custom notes in line_meta)
    let mut inserted_lines = Vec::new();
    for line in &data.lines {
        let line_id = if !line.id.is_empty() && !line.id.starts_with("line-") {
            line.id.clone()
        } else {
            format!("line-{}", now_micros())
        };
        let notes_str = line.notes.clone().unwrap_or_default();
        let uprice = line.unit_price.unwrap_or(0.0);
        let ltotal = uprice * line.qty;
        let _ = conn
            .execute(
                "INSERT INTO shop_document_lines \
                 (id, profile_id, document_id, item_id, description, qty, unit_price, line_meta, line_total) \
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                crate::turso_params![
                    line_id.clone(),
                    profile_id.clone(),
                    id.clone(),
                    line.item_id.clone(),
                    line.item_name.clone(),
                    line.qty,
                    uprice,
                    notes_str,
                    ltotal,
                ],
            )
            .await;
        inserted_lines.push(KOTLineItem {
            id: line_id,
            item_id: line.item_id.clone(),
            item_name: line.item_name.clone(),
            qty: line.qty,
            unit_price: if uprice > 0.0 { Some(uprice) } else { None },
            notes: line.notes.clone(),
        });
    }

    Ok(ShopKOT {
        id,
        profile_id,
        doc_number,
        location_id: data.location_id,
        location_name: loc_name,
        waiter_name: data.waiter_name,
        status: "pending".into(),
        lines: inserted_lines,
        notes: data.notes,
        created_at: ts,
    })
}

#[tauri::command]
pub async fn shop_list_kots(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<ShopKOT>, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    ensure_restaurant_tables(&conn).await;

    let mut rows = conn
        .query(
            "SELECT d.id, d.profile_id, d.doc_number, d.status, d.notes, d.created_at, d.location_id, l.name, d.staff_id \
             FROM shop_documents d \
             LEFT JOIN shop_locations l ON l.id = d.location_id \
             WHERE d.profile_id = ? AND d.doc_type = 'kot' \
             ORDER BY d.created_at DESC",
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut kots = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        let kot_id: String = row.get(0).unwrap_or_default();
        let prof_id: String = row.get(1).unwrap_or_default();
        let doc_num: String = row.get(2).unwrap_or_default();
        let status: String = row.get(3).unwrap_or_else(|_| "pending".into());
        let notes: Option<String> = row.get(4).ok();
        let created_at: i64 = row.get(5).unwrap_or(0);
        let loc_id: Option<String> = row.get(6).ok();
        let loc_name: Option<String> = row.get(7).ok();
        let waiter_name: Option<String> = row.get::<Option<String>>(8).unwrap_or(None).filter(|s| !s.trim().is_empty());

        // Fetch lines for this KOT with dish name and unit price fallback from shop_items
        let mut line_rows = conn
            .query(
                "SELECT l.id, l.item_id, COALESCE(NULLIF(l.description, ''), i.name, 'Dish'), l.qty, l.line_meta, COALESCE(NULLIF(l.unit_price, 0), i.price, 0) \
                 FROM shop_document_lines l \
                 LEFT JOIN shop_items i ON l.item_id = i.id \
                 WHERE l.document_id = ?",
                crate::turso_params![kot_id.clone()],
            )
            .await
            .map_err(|e| e.to_string())?;

        let mut lines = Vec::new();
        while let Ok(Some(lr)) = line_rows.next().await {
            let note_val: Option<String> = lr.get(4).ok();
            let uprice: f64 = lr.get(5).unwrap_or(0.0);
            lines.push(KOTLineItem {
                id: lr.get(0).unwrap_or_default(),
                item_id: lr.get(1).unwrap_or_default(),
                item_name: lr.get(2).unwrap_or_default(),
                qty: lr.get(3).unwrap_or(1.0),
                unit_price: if uprice > 0.0 { Some(uprice) } else { None },
                notes: if note_val.as_deref() == Some("") || note_val.as_deref() == Some("{}") { None } else { note_val },
            });
        }

        kots.push(ShopKOT {
            id: kot_id,
            profile_id: prof_id,
            doc_number: doc_num,
            location_id: loc_id,
            location_name: loc_name,
            waiter_name,
            status,
            lines,
            notes,
            created_at,
        });
    }

    Ok(kots)
}

#[tauri::command]
pub async fn shop_update_kot_status(
    kot_id: String,
    status: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE shop_documents SET status = ?, updated_at = (strftime('%s','now')) WHERE id = ? AND profile_id = ?",
        crate::turso_params![status, kot_id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
pub async fn shop_update_kot_line(
    line_id: String,
    kot_id: Option<String>,
    item_id: Option<String>,
    qty: f64,
    notes: Option<String>,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    let _profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    if qty <= 0.0 {
        if let (Some(k), Some(i)) = (&kot_id, &item_id) {
            let _ = conn.execute(
                "DELETE FROM shop_document_lines WHERE id = ? OR (document_id = ? AND item_id = ?)",
                crate::turso_params![line_id, k, i],
            ).await;
        } else {
            let _ = conn.execute(
                "DELETE FROM shop_document_lines WHERE id = ?",
                crate::turso_params![line_id],
            ).await;
        }
    } else {
        if let (Some(k), Some(i)) = (&kot_id, &item_id) {
            if let Some(n) = notes {
                let _ = conn.execute(
                    "UPDATE shop_document_lines SET qty = ?, line_total = ? * COALESCE(unit_price, 0), line_meta = ? WHERE id = ? OR (document_id = ? AND item_id = ?)",
                    crate::turso_params![qty, qty, n, line_id, k, i],
                ).await;
            } else {
                let _ = conn.execute(
                    "UPDATE shop_document_lines SET qty = ?, line_total = ? * COALESCE(unit_price, 0) WHERE id = ? OR (document_id = ? AND item_id = ?)",
                    crate::turso_params![qty, qty, line_id, k, i],
                ).await;
            }
        } else {
            if let Some(n) = notes {
                let _ = conn.execute(
                    "UPDATE shop_document_lines SET qty = ?, line_total = ? * COALESCE(unit_price, 0), line_meta = ? WHERE id = ?",
                    crate::turso_params![qty, qty, n, line_id],
                ).await;
            } else {
                let _ = conn.execute(
                    "UPDATE shop_document_lines SET qty = ?, line_total = ? * COALESCE(unit_price, 0) WHERE id = ?",
                    crate::turso_params![qty, qty, line_id],
                ).await;
            }
        }
    }

    Ok(())
}

#[tauri::command]
pub async fn shop_delete_kot_line(
    line_id: String,
    kot_id: Option<String>,
    item_id: Option<String>,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    let _profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    if let (Some(k), Some(i)) = (&kot_id, &item_id) {
        let _ = conn.execute(
            "DELETE FROM shop_document_lines WHERE id = ? OR (document_id = ? AND item_id = ?)",
            crate::turso_params![line_id, k, i],
        ).await;
    } else {
        let _ = conn.execute(
            "DELETE FROM shop_document_lines WHERE id = ?",
            crate::turso_params![line_id],
        ).await;
    }

    Ok(())
}

// ── Recipe / BOM Commands ─────────────────────────────────────────────────────

#[tauri::command]
pub async fn shop_list_recipes(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<ShopRecipe>, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT b.id, b.profile_id, b.item_id, COALESCE(i.name, 'Dish') AS item_name, b.yield_qty, b.yield_unit_id, b.notes, b.is_active \
             FROM shop_bom_headers b \
             LEFT JOIN shop_items i ON b.item_id = i.id \
             WHERE b.profile_id = ? AND b.is_active = 1 \
             ORDER BY b.created_at DESC",
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut recipes = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        let bom_id: String = row.get(0).unwrap_or_default();
        let prof_id: String = row.get(1).unwrap_or_default();
        let item_id: String = row.get(2).unwrap_or_default();
        let item_name: String = row.get(3).unwrap_or_else(|_| "Dish".into());
        let yield_qty: f64 = row.get(4).unwrap_or(1.0);
        let yield_unit: Option<String> = row.get(5).ok();
        let notes: Option<String> = row.get(6).ok();
        let is_active: i64 = row.get(7).unwrap_or(1);

        // Fetch ingredients
        let mut line_rows = conn
            .query(
                "SELECT l.id, l.component_item_id, COALESCE(i.name, 'Ingredient') AS comp_name, l.qty_required, l.unit_id, l.wastage_pct \
                 FROM shop_bom_lines l \
                 LEFT JOIN shop_items i ON l.component_item_id = i.id \
                 WHERE l.bom_id = ?",
                crate::turso_params![bom_id.clone()],
            )
            .await
            .map_err(|e| e.to_string())?;

        let mut lines = Vec::new();
        while let Ok(Some(lr)) = line_rows.next().await {
            lines.push(BOMLine {
                id: lr.get(0).unwrap_or_default(),
                component_item_id: lr.get(1).unwrap_or_default(),
                component_item_name: lr.get(2).unwrap_or_else(|_| "Ingredient".into()),
                qty_required: lr.get(3).unwrap_or(0.0),
                unit: lr.get(4).ok(),
                wastage_pct: lr.get(5).unwrap_or(0.0),
            });
        }

        recipes.push(ShopRecipe {
            id: bom_id,
            profile_id: prof_id,
            item_id,
            item_name,
            yield_qty,
            yield_unit,
            lines,
            notes,
            is_active,
        });
    }

    Ok(recipes)
}

#[tauri::command]
pub async fn shop_save_recipe(
    data: SaveRecipeData,
    state: State<'_, Arc<AppState>>,
) -> Result<ShopRecipe, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let bom_id = format!("bom-{}", now_micros());

    // Deactivate previous active recipes for this item
    let _ = conn.execute(
        "UPDATE shop_bom_headers SET is_active = 0 WHERE item_id = ? AND profile_id = ?",
        crate::turso_params![data.item_id.clone(), profile_id.clone()],
    ).await;

    conn.execute(
        "INSERT INTO shop_bom_headers \
         (id, profile_id, item_id, version, yield_qty, yield_unit_id, notes, is_active) \
         VALUES (?, ?, ?, 'v1', ?, ?, ?, 1)",
        crate::turso_params![
            bom_id.clone(),
            profile_id.clone(),
            data.item_id.clone(),
            data.yield_qty,
            data.yield_unit.clone(),
            data.notes.clone(),
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    // Insert lines
    for line in &data.lines {
        let line_id = format!("boml-{}", now_micros());
        let _ = conn
            .execute(
                "INSERT INTO shop_bom_lines \
                 (id, profile_id, bom_id, component_item_id, qty_required, unit_id, wastage_pct) \
                 VALUES (?, ?, ?, ?, ?, ?, ?)",
                crate::turso_params![
                    line_id,
                    profile_id.clone(),
                    bom_id.clone(),
                    line.component_item_id.clone(),
                    line.qty_required,
                    line.unit.clone(),
                    line.wastage_pct,
                ],
            )
            .await;
    }

    // Get dish name
    let mut dish_name = "Dish".to_string();
    let mut r = conn
        .query(
            "SELECT name FROM shop_items WHERE id = ? AND profile_id = ?",
            crate::turso_params![data.item_id.clone(), profile_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    if let Ok(Some(row)) = r.next().await {
        dish_name = row.get(0).unwrap_or_else(|_| "Dish".into());
    }

    Ok(ShopRecipe {
        id: bom_id,
        profile_id,
        item_id: data.item_id,
        item_name: dish_name,
        yield_qty: data.yield_qty,
        yield_unit: data.yield_unit,
        lines: data.lines,
        notes: data.notes,
        is_active: 1,
    })
}

#[tauri::command]
pub async fn shop_delete_recipe(
    recipe_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE shop_bom_headers SET is_active = 0 WHERE id = ? AND profile_id = ?",
        crate::turso_params![recipe_id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(())
}

// ── Staff Management ──────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShopStaff {
    pub id: String,
    pub profile_id: String,
    pub user_id: Option<String>,
    pub first_name: Option<String>,
    pub last_name: Option<String>,
    pub display_name: Option<String>,
    pub name: String,
    pub role: String, // 'waiter' | 'chef' | 'manager' | 'cashier' | 'driver' | 'staff'
    pub department: Option<String>,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub commission_pct: f64,
    pub is_active: i64,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Deserialize)]
pub struct CreateStaffData {
    pub name: Option<String>,
    pub first_name: Option<String>,
    pub last_name: Option<String>,
    pub display_name: Option<String>,
    pub user_id: Option<String>,
    pub role: Option<String>,
    pub department: Option<String>,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub commission_pct: Option<f64>,
}

#[tauri::command]
pub async fn shop_list_staff(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<ShopStaff>, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    ensure_restaurant_tables(&conn).await;

    let stmt = conn
        .prepare(
            "SELECT id, profile_id, user_id, first_name, last_name, display_name, name, role, department, phone, email, commission_pct, is_active, created_at, updated_at
             FROM shop_staff
             WHERE profile_id = ?1 AND is_active = 1
             ORDER BY name ASC",
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut rows = stmt
        .query(crate::turso_params![profile_id])
        .await
        .map_err(|e| e.to_string())?;

    let mut list = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        list.push(ShopStaff {
            id: row.get::<String>(0).unwrap_or_default(),
            profile_id: row.get::<String>(1).unwrap_or_default(),
            user_id: row.get::<Option<String>>(2).unwrap_or(None),
            first_name: row.get::<Option<String>>(3).unwrap_or(None),
            last_name: row.get::<Option<String>>(4).unwrap_or(None),
            display_name: row.get::<Option<String>>(5).unwrap_or(None),
            name: row.get::<String>(6).unwrap_or_default(),
            role: row.get::<String>(7).unwrap_or_else(|_| "staff".into()),
            department: row.get::<Option<String>>(8).unwrap_or(None),
            phone: row.get::<Option<String>>(9).unwrap_or(None),
            email: row.get::<Option<String>>(10).unwrap_or(None),
            commission_pct: row.get::<f64>(11).unwrap_or(0.0),
            is_active: row.get::<i64>(12).unwrap_or(1),
            created_at: row.get::<i64>(13).unwrap_or(0),
            updated_at: row.get::<i64>(14).unwrap_or(0),
        });
    }

    Ok(list)
}

#[tauri::command]
pub async fn shop_create_staff(
    data: CreateStaffData,
    state: State<'_, Arc<AppState>>,
) -> Result<ShopStaff, String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    ensure_restaurant_tables(&conn).await;

    let id = format!("staff-{}", uuid::Uuid::new_v4());
    let now = chrono::Utc::now().timestamp();

    let full_name = data.name
        .or_else(|| {
            let f = data.first_name.clone().unwrap_or_default();
            let l = data.last_name.clone().unwrap_or_default();
            let combined = format!("{f} {l}").trim().to_string();
            if combined.is_empty() { None } else { Some(combined) }
        })
        .unwrap_or_else(|| "Staff Member".into());

    let role = data.role.unwrap_or_else(|| "waiter".into());
    let commission_pct = data.commission_pct.unwrap_or(0.0);

    conn.execute(
        "INSERT INTO shop_staff (id, profile_id, user_id, first_name, last_name, display_name, name, role, department, phone, email, commission_pct, is_active, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, 1, ?13, ?13)",
        crate::turso_params![
            id.clone(),
            profile_id.clone(),
            data.user_id.clone(),
            data.first_name.clone(),
            data.last_name.clone(),
            data.display_name.clone(),
            full_name.clone(),
            role.clone(),
            data.department.clone(),
            data.phone.clone(),
            data.email.clone(),
            commission_pct,
            now
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(ShopStaff {
        id,
        profile_id,
        user_id: data.user_id,
        first_name: data.first_name,
        last_name: data.last_name,
        display_name: data.display_name,
        name: full_name,
        role,
        department: data.department,
        phone: data.phone,
        email: data.email,
        commission_pct,
        is_active: 1,
        created_at: now,
        updated_at: now,
    })
}

#[tauri::command]
pub async fn shop_update_staff(
    staff_id: String,
    data: CreateStaffData,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let now = chrono::Utc::now().timestamp();

    let full_name = data.name
        .or_else(|| {
            let f = data.first_name.clone().unwrap_or_default();
            let l = data.last_name.clone().unwrap_or_default();
            let combined = format!("{f} {l}").trim().to_string();
            if combined.is_empty() { None } else { Some(combined) }
        })
        .unwrap_or_else(|| "Staff Member".into());

    let role = data.role.unwrap_or_else(|| "waiter".into());
    let commission_pct = data.commission_pct.unwrap_or(0.0);

    conn.execute(
        "UPDATE shop_staff
         SET user_id = ?1, first_name = ?2, last_name = ?3, display_name = ?4, name = ?5, role = ?6, department = ?7, phone = ?8, email = ?9, commission_pct = ?10, updated_at = ?11
         WHERE id = ?12 AND profile_id = ?13",
        crate::turso_params![
            data.user_id,
            data.first_name,
            data.last_name,
            data.display_name,
            full_name,
            role,
            data.department,
            data.phone,
            data.email,
            commission_pct,
            now,
            staff_id,
            profile_id
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
pub async fn shop_delete_staff(
    staff_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE shop_staff SET is_active = 0 WHERE id = ?1 AND profile_id = ?2",
        crate::turso_params![staff_id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
pub async fn shop_update_table_waiter(
    table_id: String,
    waiter_name: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let tid = table_id.trim();

    conn.execute(
        "UPDATE shop_documents SET staff_id = ?, updated_at = (strftime('%s','now')) \
         WHERE profile_id = ? AND doc_type = 'kot' AND status != 'cancelled' AND \
         (location_id = ? OR LOWER(location_id) = LOWER(?) OR \
          location_id IN (SELECT id FROM shop_locations WHERE id = ? OR LOWER(name) = LOWER(?)))",
        crate::turso_params![waiter_name, profile_id, tid, tid, tid, tid],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(())
}


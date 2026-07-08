// src-tauri/src/commands/analytics.rs
//
// WHAT:  Analytics read commands — profile visits, link clicks, product views,
//        social icon clicks, and aggregate breakdowns.
//
// HOW:   All data is already stored in UserDB by the CF Worker (which handles
//        public traffic). The desktop app reads these tables to power the
//        analytics dashboard. No writes here — analytics are recorded by the
//        deployed Worker, not the desktop app.
//
// FLOW:
//   Frontend calls get_analytics_summary →
//     reads profile_analytics (1 row per profile, trigger-maintained totals)
//     reads link_analytics  (1 row per link)
//     reads product_analytics (1 row per product)
//   Returns typed aggregate structs.
//
// TABLES READ (never written by desktop):
//   profile_analytics  — total visits, unique visits, clicks, link clicks, revenue
//   link_analytics     — per-link click count + referrer breakdown
//   product_analytics  — per-product views, sales, revenue, email stats
//   page_analytics     — per-page views, unique views, bot views

use tauri::State;
use std::sync::Arc;
use serde::Serialize;
use crate::AppState;

// ── Data types ────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize)]
pub struct ProfileAnalyticsRow {
    pub profile_id: String,
    pub total_visits: i64,
    pub unique_visits: i64,
    pub total_link_clicks: i64,
    pub total_product_views: i64,
    pub total_revenue: i64,         // cents
    pub top_countries: String,      // JSON {}
    pub top_referrers: String,      // JSON {}
    pub device_breakdown: String,   // JSON {}
    pub visits_7d: String,          // JSON []
    pub visits_30d: String,         // JSON []
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct LinkAnalyticsRow {
    pub link_id: String,
    pub profile_id: String,
    pub total_clicks: i64,
    pub unique_clicks: i64,
    pub top_referrers: String,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct ProductAnalyticsRow {
    pub product_id: String,
    pub profile_id: String,
    pub total_views: i64,
    pub unique_views: i64,
    pub total_sales: i64,
    pub total_revenue: i64,
    pub email_open: i64,
    pub email_clicks: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct PageAnalyticsRow {
    pub page_id: String,
    pub profile_id: String,
    pub views: i64,
    pub unique_views: i64,
    pub bot_views: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct CategoryAnalyticsRow {
    pub category_id: String,
    pub category_slug: Option<String>,
    pub profile_id: String,
    pub total_links: i64,
    pub active_links: i64,
    pub total_clicks: i64,
    pub total_views: i64,
    pub updated_at: String,
}

// ── Commands ──────────────────────────────────────────────────────────────────

/// Get the top-level profile analytics row (visits, clicks, revenue totals).
#[tauri::command]
pub async fn get_profile_analytics(
    state: State<'_, Arc<AppState>>,
) -> Result<Option<ProfileAnalyticsRow>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT profile_id, total_visits, unique_visits, total_link_clicks,
                total_product_views, total_revenue,
                COALESCE(top_countries,'{}'), COALESCE(top_referrers,'{}'),
                COALESCE(device_breakdown,'{}'),
                COALESCE(visits_7d,'[]'), COALESCE(visits_30d,'[]'),
                updated_at
         FROM profile_analytics WHERE profile_id = ?1 LIMIT 1",
        libsql::params![profile_id],
    ).await.map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        Ok(Some(ProfileAnalyticsRow {
            profile_id:          row.get(0).map_err(|e| e.to_string())?,
            total_visits:        row.get::<i64>(1).unwrap_or(0),
            unique_visits:       row.get::<i64>(2).unwrap_or(0),
            total_link_clicks:   row.get::<i64>(3).unwrap_or(0),
            total_product_views: row.get::<i64>(4).unwrap_or(0),
            total_revenue:       row.get::<i64>(5).unwrap_or(0),
            top_countries:       row.get::<String>(6).unwrap_or_else(|_| "{}".into()),
            top_referrers:       row.get::<String>(7).unwrap_or_else(|_| "{}".into()),
            device_breakdown:    row.get::<String>(8).unwrap_or_else(|_| "{}".into()),
            visits_7d:           row.get::<String>(9).unwrap_or_else(|_| "[]".into()),
            visits_30d:          row.get::<String>(10).unwrap_or_else(|_| "[]".into()),
            updated_at:          row.get::<i64>(11).unwrap_or(0),
        }))
    } else {
        Ok(None)
    }
}

/// Get link analytics for all links belonging to the active profile.
#[tauri::command]
pub async fn get_link_analytics(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<LinkAnalyticsRow>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT link_id, profile_id, total_clicks, unique_clicks,
                COALESCE(top_referrers,'{}'), updated_at
         FROM link_analytics WHERE profile_id = ?1
         ORDER BY total_clicks DESC",
        libsql::params![profile_id],
    ).await.map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        items.push(LinkAnalyticsRow {
            link_id:       row.get(0).map_err(|e| e.to_string())?,
            profile_id:    row.get(1).map_err(|e| e.to_string())?,
            total_clicks:  row.get::<i64>(2).unwrap_or(0),
            unique_clicks: row.get::<i64>(3).unwrap_or(0),
            top_referrers: row.get::<String>(4).unwrap_or_else(|_| "{}".into()),
            updated_at:    row.get::<i64>(5).unwrap_or(0),
        });
    }
    Ok(items)
}

/// Get category analytics for all categories belonging to the active profile.
#[tauri::command]
pub async fn get_category_analytics(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<CategoryAnalyticsRow>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT a.category_id, a.profile_id, a.total_links, a.active_links,
                a.total_clicks, a.total_views, a.updated_at, c.slug
         FROM link_analytics_by_category a
         LEFT JOIN categories c ON c.id = a.category_id
         WHERE a.profile_id = ?1
         ORDER BY a.total_clicks DESC",
        libsql::params![profile_id],
    ).await.map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        items.push(CategoryAnalyticsRow {
            category_id:   row.get(0).map_err(|e| e.to_string())?,
            profile_id:    row.get(1).map_err(|e| e.to_string())?,
            total_links:   row.get::<i64>(2).unwrap_or(0),
            active_links:  row.get::<i64>(3).unwrap_or(0),
            total_clicks:  row.get::<i64>(4).unwrap_or(0),
            total_views:   row.get::<i64>(5).unwrap_or(0),
            updated_at:    row.get::<String>(6).unwrap_or_else(|_| "".into()),
            category_slug: row.get(7).ok(),
        });
    }
    Ok(items)
}

/// Get product analytics for all products belonging to the active profile.
#[tauri::command]
pub async fn get_product_analytics(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<ProductAnalyticsRow>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT product_id, profile_id, total_views, unique_views,
                total_sales, total_revenue, email_open, email_clicks, updated_at
         FROM product_analytics WHERE profile_id = ?1
         ORDER BY total_revenue DESC",
        libsql::params![profile_id],
    ).await.map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        items.push(ProductAnalyticsRow {
            product_id:    row.get(0).map_err(|e| e.to_string())?,
            profile_id:    row.get(1).map_err(|e| e.to_string())?,
            total_views:   row.get::<i64>(2).unwrap_or(0),
            unique_views:  row.get::<i64>(3).unwrap_or(0),
            total_sales:   row.get::<i64>(4).unwrap_or(0),
            total_revenue: row.get::<i64>(5).unwrap_or(0),
            email_open:    row.get::<i64>(6).unwrap_or(0),
            email_clicks:  row.get::<i64>(7).unwrap_or(0),
            updated_at:    row.get::<i64>(8).unwrap_or(0),
        });
    }
    Ok(items)
}

/// Get page analytics for all pages belonging to the active profile.
#[tauri::command]
pub async fn get_page_analytics(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<PageAnalyticsRow>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT page_id, profile_id, views, unique_views, bot_views, updated_at
         FROM page_analytics WHERE profile_id = ?1
         ORDER BY views DESC",
        libsql::params![profile_id],
    ).await.map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        items.push(PageAnalyticsRow {
            page_id:      row.get(0).map_err(|e| e.to_string())?,
            profile_id:   row.get(1).map_err(|e| e.to_string())?,
            views:        row.get::<i64>(2).unwrap_or(0),
            unique_views: row.get::<i64>(3).unwrap_or(0),
            bot_views:    row.get::<i64>(4).unwrap_or(0),
            updated_at:   row.get::<i64>(5).unwrap_or(0),
        });
    }
    Ok(items)
}

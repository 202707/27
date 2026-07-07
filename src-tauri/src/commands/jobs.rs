// src-tauri/src/commands/jobs.rs
//
// WHAT:  Job board management — listings and applications.
//
// HOW:   Reads/writes job_listings and job_applications tables in UserDB.
//        The CF Worker serves public job listings and accepts applications.
//        The desktop app is the admin panel: create listings, review applications,
//        update status.
//
// FLOW:
//   create_job_listing   → INSERT job_listings (status=draft)
//   publish_job_listing  → UPDATE status='published'
//   list_job_listings    → SELECT with optional status filter
//   list_applications    → SELECT job_applications WHERE listing_id = ?
//   update_application   → UPDATE status (reviewing|shortlisted|rejected|hired)
//
// TABLES TOUCHED:
//   job_listings      — job post definitions (title, description, type, location)
//   job_applications  — inbound applications (resume URL, cover letter, status)
//   job_analytics     — per-listing view and application counts
//
// REFERENCE: src/lib/jobs.ts

use tauri::State;
use std::sync::Arc;
use serde::{Deserialize, Serialize};
use uuid::Uuid;
use crate::AppState;

// ── Data types ────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JobListingRow {
    pub id: String,
    pub profile_id: String,
    pub title: String,
    pub description: Option<String>,
    pub job_type: String,           // fulltime|parttime|contract|freelance|internship
    pub location: Option<String>,
    pub is_remote: bool,
    pub salary_min: Option<i64>,
    pub salary_max: Option<i64>,
    pub salary_currency: Option<String>,
    pub status: String,             // draft|published|closed|archived
    pub tags: String,               // JSON []
    pub application_count: i64,
    pub view_count: i64,
    pub expires_at: Option<i64>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApplicationRow {
    pub id: String,
    pub listing_id: String,
    pub profile_id: String,
    pub applicant_name: String,
    pub applicant_email: String,
    pub cover_letter: Option<String>,
    pub resume_url: Option<String>,
    pub linkedin_url: Option<String>,
    pub portfolio_url: Option<String>,
    pub status: String,             // new|reviewing|shortlisted|rejected|hired
    pub notes: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateJobData {
    pub title: String,
    pub description: Option<String>,
    pub job_type: String,
    pub location: Option<String>,
    pub is_remote: Option<bool>,
    pub salary_min: Option<i64>,
    pub salary_max: Option<i64>,
    pub salary_currency: Option<String>,
    pub tags: Option<String>,
    pub expires_at: Option<i64>,
}

// ── Row extractors ────────────────────────────────────────────────────────────

fn listing_from_row(row: &libsql::Row) -> Result<JobListingRow, String> {
    Ok(JobListingRow {
        id:               row.get(0).map_err(|e| e.to_string())?,
        profile_id:       row.get(1).map_err(|e| e.to_string())?,
        title:            row.get(2).map_err(|e| e.to_string())?,
        description:      row.get(3).map_err(|e| e.to_string())?,
        job_type:         row.get(4).map_err(|e| e.to_string())?,
        location:         row.get(5).map_err(|e| e.to_string())?,
        is_remote:        row.get::<i64>(6).unwrap_or(0) != 0,
        salary_min:       row.get(7).map_err(|e| e.to_string())?,
        salary_max:       row.get(8).map_err(|e| e.to_string())?,
        salary_currency:  row.get(9).map_err(|e| e.to_string())?,
        status:           row.get(10).map_err(|e| e.to_string())?,
        tags:             row.get::<String>(11).unwrap_or_else(|_| "[]".into()),
        application_count:row.get::<i64>(12).unwrap_or(0),
        view_count:       row.get::<i64>(13).unwrap_or(0),
        expires_at:       row.get(14).map_err(|e| e.to_string())?,
        created_at:       row.get::<i64>(15).unwrap_or(0),
        updated_at:       row.get::<i64>(16).unwrap_or(0),
    })
}

fn application_from_row(row: &libsql::Row) -> Result<ApplicationRow, String> {
    Ok(ApplicationRow {
        id:               row.get(0).map_err(|e| e.to_string())?,
        listing_id:       row.get(1).map_err(|e| e.to_string())?,
        profile_id:       row.get(2).map_err(|e| e.to_string())?,
        applicant_name:   row.get(3).map_err(|e| e.to_string())?,
        applicant_email:  row.get(4).map_err(|e| e.to_string())?,
        cover_letter:     row.get(5).map_err(|e| e.to_string())?,
        resume_url:       row.get(6).map_err(|e| e.to_string())?,
        linkedin_url:     row.get(7).map_err(|e| e.to_string())?,
        portfolio_url:    row.get(8).map_err(|e| e.to_string())?,
        status:           row.get(9).map_err(|e| e.to_string())?,
        notes:            row.get(10).map_err(|e| e.to_string())?,
        created_at:       row.get::<i64>(11).unwrap_or(0),
        updated_at:       row.get::<i64>(12).unwrap_or(0),
    })
}

// ── Commands ──────────────────────────────────────────────────────────────────

/// List job listings. Filter by status (draft|published|closed|archived).
#[tauri::command]
pub async fn list_job_listings(
    status: Option<String>,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<JobListingRow>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT id, profile_id, title, description, type, location, is_remote,
                salary_min, salary_max, salary_currency, status,
                COALESCE(tags,'[]'), application_count, view_count,
                expires_at, created_at, updated_at
         FROM job_listings WHERE profile_id=?1 AND (?2 IS NULL OR status=?2)
         ORDER BY created_at DESC",
        libsql::params![profile_id, status],
    ).await.map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        items.push(listing_from_row(&row)?);
    }
    Ok(items)
}

/// Create a new job listing (status=draft).
#[tauri::command]
pub async fn create_job_listing(
    data: CreateJobData,
    state: State<'_, Arc<AppState>>,
) -> Result<JobListingRow, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let id = Uuid::new_v4().to_string();

    conn.execute(
        "INSERT INTO job_listings
           (id, profile_id, title, description, type, location, is_remote,
            salary_min, salary_max, salary_currency, status,
            tags, application_count, view_count, expires_at,
            created_at, updated_at)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,'draft',
                 COALESCE(?11,'[]'),0,0,?12, unixepoch(), unixepoch())",
        libsql::params![
            id.clone(), profile_id, data.title, data.description, data.job_type,
            data.location, data.is_remote.unwrap_or(false) as i64,
            data.salary_min, data.salary_max, data.salary_currency,
            data.tags, data.expires_at
        ],
    ).await.map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT id, profile_id, title, description, type, location, is_remote,
                salary_min, salary_max, salary_currency, status,
                COALESCE(tags,'[]'), application_count, view_count,
                expires_at, created_at, updated_at
         FROM job_listings WHERE id=?1",
        libsql::params![id],
    ).await.map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        listing_from_row(&row)
    } else {
        Err("Job listing insert failed".to_string())
    }
}

/// Publish a job listing (makes it live on the public profile).
#[tauri::command]
pub async fn publish_job_listing(
    listing_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE job_listings SET status='published', updated_at=unixepoch()
         WHERE id=?1 AND profile_id=?2",
        libsql::params![listing_id, profile_id],
    ).await.map_err(|e| e.to_string())?;
    Ok(())
}

/// Close a job listing (stops accepting new applications).
#[tauri::command]
pub async fn close_job_listing(
    listing_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE job_listings SET status='closed', updated_at=unixepoch()
         WHERE id=?1 AND profile_id=?2",
        libsql::params![listing_id, profile_id],
    ).await.map_err(|e| e.to_string())?;
    Ok(())
}

/// List applications for a specific job listing.
#[tauri::command]
pub async fn list_applications(
    listing_id: String,
    status: Option<String>,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<ApplicationRow>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT id, listing_id, profile_id, applicant_name, applicant_email,
                cover_letter, resume_url, linkedin_url, portfolio_url,
                status, notes, created_at, updated_at
         FROM job_applications
         WHERE listing_id=?1 AND profile_id=?2 AND (?3 IS NULL OR status=?3)
         ORDER BY created_at DESC",
        libsql::params![listing_id, profile_id, status],
    ).await.map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        items.push(application_from_row(&row)?);
    }
    Ok(items)
}

/// Update the status of an application and optionally add notes.
/// status: new | reviewing | shortlisted | rejected | hired
#[tauri::command]
pub async fn update_application_status(
    application_id: String,
    status: String,
    notes: Option<String>,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE job_applications SET
           status = ?1, notes = COALESCE(?2, notes), updated_at = unixepoch()
         WHERE id=?3 AND profile_id=?4",
        libsql::params![status, notes, application_id, profile_id],
    ).await.map_err(|e| e.to_string())?;
    Ok(())
}

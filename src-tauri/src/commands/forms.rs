// src-tauri/src/commands/forms.rs
//
// WHAT:  Form builder + submission management commands.
//
// HOW:   Reads/writes forms, questions, submissions, and form_analytics tables.
//        The CF Worker handles public form submissions (POST) → stores in UserDB.
//        The desktop app is used to create forms, read submissions, and check stats.
//
// FLOW:
//   create_form     → INSERT forms (status=draft)
//   add_question    → INSERT questions belonging to a form
//   publish_form    → UPDATE forms SET status='published'
//   list_submissions→ SELECT submissions WHERE form_id = ? ORDER BY created_at DESC
//   get_form_stats  → SELECT form_analytics WHERE form_id = ?
//
// TABLES TOUCHED:
//   forms           — form definitions (title, description, settings)
//   questions       — questions belonging to forms (type, label, options, validation)
//   submissions     — one row per form submission (answers as JSON)
//   form_analytics  — aggregate stats (views, starts, completions, conversion rate)
//
// REFERENCE: src/lib/forms.ts + src/lib/forms-service.ts

use tauri::State;
use std::sync::Arc;
use serde::{Deserialize, Serialize};
use uuid::Uuid;
use crate::AppState;

// ── Data types ────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FormRow {
    pub id: String,
    pub profile_id: String,
    pub title: String,
    pub description: Option<String>,
    pub slug: String,
    pub status: String,             // draft | published | archived
    pub redirect_url: Option<String>,
    pub success_message: Option<String>,
    pub requires_email: bool,
    pub submission_count: i64,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct QuestionRow {
    pub id: String,
    pub form_id: String,
    pub label: String,
    pub question_type: String,      // text|email|number|select|multiselect|textarea|rating|date
    pub placeholder: Option<String>,
    pub options: String,            // JSON [] for select types
    pub is_required: bool,
    pub sort_order: i64,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SubmissionRow {
    pub id: String,
    pub form_id: String,
    pub profile_id: String,
    pub answers: String,            // JSON { question_id: answer }
    pub email: Option<String>,
    pub name: Option<String>,
    pub ip_country: Option<String>,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FormAnalyticsRow {
    pub form_id: String,
    pub profile_id: String,
    pub views: i64,
    pub starts: i64,
    pub completions: i64,
    pub conversion_rate: f64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateFormData {
    pub title: String,
    pub slug: String,
    pub description: Option<String>,
    pub redirect_url: Option<String>,
    pub success_message: Option<String>,
    pub requires_email: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateQuestionData {
    pub form_id: String,
    pub label: String,
    pub question_type: String,
    pub placeholder: Option<String>,
    pub options: Option<String>,
    pub is_required: Option<bool>,
    pub sort_order: Option<i64>,
}

// ── Row extractors ────────────────────────────────────────────────────────────

fn form_from_row(row: &libsql::Row) -> Result<FormRow, String> {
    Ok(FormRow {
        id:               row.get(0).map_err(|e| e.to_string())?,
        profile_id:       row.get(1).map_err(|e| e.to_string())?,
        title:            row.get(2).map_err(|e| e.to_string())?,
        description:      row.get(3).map_err(|e| e.to_string())?,
        slug:             row.get(4).map_err(|e| e.to_string())?,
        status:           row.get(5).map_err(|e| e.to_string())?,
        redirect_url:     row.get(6).map_err(|e| e.to_string())?,
        success_message:  row.get(7).map_err(|e| e.to_string())?,
        requires_email:   row.get::<i64>(8).unwrap_or(0) != 0,
        submission_count: row.get::<i64>(9).unwrap_or(0),
        created_at:       row.get::<i64>(10).unwrap_or(0),
        updated_at:       row.get::<i64>(11).unwrap_or(0),
    })
}

fn question_from_row(row: &libsql::Row) -> Result<QuestionRow, String> {
    Ok(QuestionRow {
        id:            row.get(0).map_err(|e| e.to_string())?,
        form_id:       row.get(1).map_err(|e| e.to_string())?,
        label:         row.get(2).map_err(|e| e.to_string())?,
        question_type: row.get(3).map_err(|e| e.to_string())?,
        placeholder:   row.get(4).map_err(|e| e.to_string())?,
        options:       row.get::<String>(5).unwrap_or_else(|_| "[]".into()),
        is_required:   row.get::<i64>(6).unwrap_or(0) != 0,
        sort_order:    row.get::<i64>(7).unwrap_or(0),
        created_at:    row.get::<i64>(8).unwrap_or(0),
    })
}

fn submission_from_row(row: &libsql::Row) -> Result<SubmissionRow, String> {
    Ok(SubmissionRow {
        id:         row.get(0).map_err(|e| e.to_string())?,
        form_id:    row.get(1).map_err(|e| e.to_string())?,
        profile_id: row.get(2).map_err(|e| e.to_string())?,
        answers:    row.get::<String>(3).unwrap_or_else(|_| "{}".into()),
        email:      row.get(4).map_err(|e| e.to_string())?,
        name:       row.get(5).map_err(|e| e.to_string())?,
        ip_country: row.get(6).map_err(|e| e.to_string())?,
        created_at: row.get::<i64>(7).unwrap_or(0),
    })
}

// ── Commands ──────────────────────────────────────────────────────────────────

/// List all forms for the active profile.
#[tauri::command]
pub async fn list_forms(
    status: Option<String>,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<FormRow>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT id, profile_id, title, description, slug, status,
                redirect_url, success_message, requires_email,
                submission_count, created_at, updated_at
         FROM forms WHERE profile_id=?1 AND (?2 IS NULL OR status=?2)
         ORDER BY updated_at DESC",
        libsql::params![profile_id, status],
    ).await.map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        items.push(form_from_row(&row)?);
    }
    Ok(items)
}

/// Create a new form (status=draft).
#[tauri::command]
pub async fn create_form(
    data: CreateFormData,
    state: State<'_, Arc<AppState>>,
) -> Result<FormRow, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let id = Uuid::new_v4().to_string();

    conn.execute(
        "INSERT INTO forms
           (id, profile_id, title, description, slug, status,
            redirect_url, success_message, requires_email,
            submission_count, created_at, updated_at)
         VALUES (?1,?2,?3,?4,?5,'draft',?6,?7,?8,0, unixepoch(), unixepoch())",
        libsql::params![
            id.clone(), profile_id, data.title, data.description, data.slug,
            data.redirect_url, data.success_message,
            data.requires_email.unwrap_or(true) as i64
        ],
    ).await.map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT id, profile_id, title, description, slug, status,
                redirect_url, success_message, requires_email,
                submission_count, created_at, updated_at
         FROM forms WHERE id=?1",
        libsql::params![id],
    ).await.map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        form_from_row(&row)
    } else {
        Err("Form insert failed".to_string())
    }
}

/// Publish a form (makes it publicly accessible via CF Worker).
#[tauri::command]
pub async fn publish_form(
    form_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE forms SET status='published', updated_at=unixepoch()
         WHERE id=?1 AND profile_id=?2",
        libsql::params![form_id, profile_id],
    ).await.map_err(|e| e.to_string())?;
    Ok(())
}

/// Add a question to a form.
#[tauri::command]
pub async fn add_form_question(
    data: CreateQuestionData,
    state: State<'_, Arc<AppState>>,
) -> Result<QuestionRow, String> {
    state.require_license().await?;
    state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let id = Uuid::new_v4().to_string();

    conn.execute(
        "INSERT INTO questions
           (id, form_id, label, type, placeholder, options, is_required, sort_order, created_at)
         VALUES (?1,?2,?3,?4,?5,COALESCE(?6,'[]'),?7,?8, unixepoch())",
        libsql::params![
            id.clone(), data.form_id, data.label, data.question_type,
            data.placeholder, data.options,
            data.is_required.unwrap_or(false) as i64,
            data.sort_order.unwrap_or(0)
        ],
    ).await.map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT id, form_id, label, type, placeholder, COALESCE(options,'[]'),
                is_required, sort_order, created_at
         FROM questions WHERE id=?1",
        libsql::params![id],
    ).await.map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        question_from_row(&row)
    } else {
        Err("Question insert failed".to_string())
    }
}

/// List all questions for a form, ordered by sort_order.
#[tauri::command]
pub async fn list_form_questions(
    form_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<QuestionRow>, String> {
    state.require_license().await?;
    state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT id, form_id, label, type, placeholder, COALESCE(options,'[]'),
                is_required, sort_order, created_at
         FROM questions WHERE form_id=?1 ORDER BY sort_order ASC",
        libsql::params![form_id],
    ).await.map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        items.push(question_from_row(&row)?);
    }
    Ok(items)
}

/// List submissions for a form. Newest first.
#[tauri::command]
pub async fn list_submissions(
    form_id: String,
    limit: Option<i64>,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<SubmissionRow>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT id, form_id, profile_id, COALESCE(answers,'{}'),
                email, name, ip_country, created_at
         FROM submissions WHERE form_id=?1 AND profile_id=?2
         ORDER BY created_at DESC LIMIT ?3",
        libsql::params![form_id, profile_id, limit.unwrap_or(100)],
    ).await.map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        items.push(submission_from_row(&row)?);
    }
    Ok(items)
}

/// Get aggregate analytics for a form.
#[tauri::command]
pub async fn get_form_analytics(
    form_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<Option<FormAnalyticsRow>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT form_id, profile_id, views, starts, completions,
                conversion_rate, updated_at
         FROM form_analytics WHERE form_id=?1 AND profile_id=?2 LIMIT 1",
        libsql::params![form_id, profile_id],
    ).await.map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        Ok(Some(FormAnalyticsRow {
            form_id:         row.get(0).map_err(|e| e.to_string())?,
            profile_id:      row.get(1).map_err(|e| e.to_string())?,
            views:           row.get::<i64>(2).unwrap_or(0),
            starts:          row.get::<i64>(3).unwrap_or(0),
            completions:     row.get::<i64>(4).unwrap_or(0),
            conversion_rate: row.get::<f64>(5).unwrap_or(0.0),
            updated_at:      row.get::<i64>(6).unwrap_or(0),
        }))
    } else {
        Ok(None)
    }
}

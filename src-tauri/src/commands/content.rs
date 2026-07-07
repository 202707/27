// src-tauri/src/commands/content.rs
//
// WHAT:  CMS / blog / content management commands.
//
// HOW:   Queries the UserDB `content` and `cms` tables.
//        Content = blog posts, notes, guides, skill docs (all types share one table
//        distinguished by `content_type` column).
//        CMS = page builder sections / custom structured content blocks.
//
// FLOW:
//   Frontend calls "list_content" with optional content_type + status filters →
//     require_license + require_profile →
//       SELECT * FROM content WHERE profile_id = ? AND ... →
//         return Vec<ContentRow>
//
//   Publishing flow:
//     create_content (status = "draft") →
//     update_content (edit body/metadata) →
//     publish_content (sets published=1, published_at=now)
//
// TABLES TOUCHED:
//   content          — all post types (blog|note|guide|skill|prompt|newsletter|doc)
//   content_reaction — likes/reactions on content items
//   content_comment  — comments on content items
//   content_analytics— per-content view/click/engagement stats
//   cms              — custom structured content blocks (page builder)
//
// REFERENCE: src/lib/content.ts + src/lib/content-service.ts

use tauri::State;
use std::sync::Arc;
use serde::{Deserialize, Serialize};
use uuid::Uuid;
use crate::AppState;

// ── Data types ────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContentRow {
    pub id: String,
    pub profile_id: String,
    pub content_type: String,       // blog|note|guide|skill|prompt|newsletter|doc
    pub title: String,
    pub slug: String,
    pub body: Option<String>,
    pub excerpt: Option<String>,
    pub cover_image: Option<String>,
    pub status: String,             // draft|published|archived
    pub published: bool,
    pub published_at: Option<i64>,
    pub scheduled_at: Option<i64>,
    pub tags: String,               // JSON string[]
    pub category_id: Option<String>,
    pub collection_id: Option<String>,
    pub seo_title: Option<String>,
    pub seo_description: Option<String>,
    pub ai_summary: Option<String>,
    pub word_count: Option<i64>,
    pub reading_time_min: Option<i64>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateContentData {
    pub content_type: String,
    pub title: String,
    pub slug: String,
    pub body: Option<String>,
    pub excerpt: Option<String>,
    pub cover_image: Option<String>,
    pub tags: Option<String>,
    pub category_id: Option<String>,
    pub collection_id: Option<String>,
    pub seo_title: Option<String>,
    pub seo_description: Option<String>,
    pub scheduled_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateContentData {
    pub title: Option<String>,
    pub body: Option<String>,
    pub excerpt: Option<String>,
    pub cover_image: Option<String>,
    pub tags: Option<String>,
    pub seo_title: Option<String>,
    pub seo_description: Option<String>,
    pub ai_summary: Option<String>,
    pub scheduled_at: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ContentAnalyticsRow {
    pub id: String,
    pub content_id: String,
    pub profile_id: String,
    pub views: i64,
    pub unique_views: i64,
    pub clicks: i64,
    pub avg_read_time_sec: i64,
    pub shares: i64,
    pub updated_at: i64,
}

// ── Commands ──────────────────────────────────────────────────────────────────

/// List content entries. Optionally filter by content_type and/or status.
/// Returns newest first, limited to `limit` rows (default 50).
#[tauri::command]
pub async fn list_content(
    content_type: Option<String>,
    status: Option<String>,
    limit: Option<i64>,
    offset: Option<i64>,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<ContentRow>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT id, profile_id, content_type, title, slug, body, excerpt, cover_image,
                status, published, published_at, scheduled_at,
                COALESCE(tags,'[]'), category_id, collection_id,
                seo_title, seo_description, ai_summary, word_count, reading_time_min,
                created_at, updated_at
         FROM content
         WHERE profile_id = ?1
           AND (?2 IS NULL OR content_type = ?2)
           AND (?3 IS NULL OR status = ?3)
         ORDER BY updated_at DESC
         LIMIT ?4 OFFSET ?5",
        libsql::params![profile_id, content_type, status, limit.unwrap_or(50), offset.unwrap_or(0)],
    ).await.map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        items.push(content_from_row(&row).map_err(|e| e.to_string())?);
    }
    Ok(items)
}

/// Get a single content entry by ID.
#[tauri::command]
pub async fn get_content(
    content_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<ContentRow, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT id, profile_id, content_type, title, slug, body, excerpt, cover_image,
                status, published, published_at, scheduled_at,
                COALESCE(tags,'[]'), category_id, collection_id,
                seo_title, seo_description, ai_summary, word_count, reading_time_min,
                created_at, updated_at
         FROM content WHERE id = ?1 AND profile_id = ?2",
        libsql::params![content_id, profile_id],
    ).await.map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        content_from_row(&row).map_err(|e| e.to_string())
    } else {
        Err("Content not found".to_string())
    }
}

/// Create a new content entry (status = "draft" by default).
#[tauri::command]
pub async fn create_content(
    data: CreateContentData,
    state: State<'_, Arc<AppState>>,
) -> Result<ContentRow, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let id = Uuid::new_v4().to_string();

    conn.execute(
        "INSERT INTO content
           (id, profile_id, content_type, title, slug, excerpt, cover_image,
            tags, category_id, collection_id, seo_title, seo_description,
            scheduled_at, status, published, created_at, updated_at)
         VALUES (?1,?2,?3,?4,?5,?6,?7,COALESCE(?8,'[]'),?9,?10,?11,?12,?13,
                 'draft', 0, unixepoch(), unixepoch())",
        libsql::params![
            id.clone(), profile_id, data.content_type, data.title, data.slug,
            data.excerpt, data.cover_image, data.tags, data.category_id,
            data.collection_id, data.seo_title, data.seo_description, data.scheduled_at
        ],
    ).await.map_err(|e| e.to_string())?;

    get_content(id, state).await
}

/// Update a content entry — only supplied (Some) fields change.
#[tauri::command]
pub async fn update_content(
    content_id: String,
    data: UpdateContentData,
    state: State<'_, Arc<AppState>>,
) -> Result<ContentRow, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE content SET
           title            = COALESCE(?1, title),
           body             = COALESCE(?2, body),
           excerpt          = COALESCE(?3, excerpt),
           cover_image      = COALESCE(?4, cover_image),
           tags             = COALESCE(?5, tags),
           seo_title        = COALESCE(?6, seo_title),
           seo_description  = COALESCE(?7, seo_description),
           ai_summary       = COALESCE(?8, ai_summary),
           scheduled_at     = COALESCE(?9, scheduled_at),
           updated_at       = unixepoch()
         WHERE id = ?10 AND profile_id = ?11",
        libsql::params![
            data.title, data.body, data.excerpt, data.cover_image, data.tags,
            data.seo_title, data.seo_description, data.ai_summary, data.scheduled_at,
            content_id.clone(), profile_id
        ],
    ).await.map_err(|e| e.to_string())?;

    get_content(content_id, state).await
}

/// Publish a content entry — sets published=1 and published_at=now.
#[tauri::command]
pub async fn publish_content(
    content_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE content SET
           published = 1, status = 'published',
           published_at = unixepoch(), updated_at = unixepoch()
         WHERE id = ?1 AND profile_id = ?2",
        libsql::params![content_id, profile_id],
    ).await.map_err(|e| e.to_string())?;
    Ok(())
}

/// Unpublish a content entry — sets published=0, status = "draft".
#[tauri::command]
pub async fn unpublish_content(
    content_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE content SET published = 0, status = 'draft', updated_at = unixepoch()
         WHERE id = ?1 AND profile_id = ?2",
        libsql::params![content_id, profile_id],
    ).await.map_err(|e| e.to_string())?;
    Ok(())
}

/// Archive a content entry (soft-delete).
#[tauri::command]
pub async fn archive_content(
    content_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE content SET status = 'archived', published = 0, updated_at = unixepoch()
         WHERE id = ?1 AND profile_id = ?2",
        libsql::params![content_id, profile_id],
    ).await.map_err(|e| e.to_string())?;
    Ok(())
}

/// Get analytics for a content entry (views, clicks, avg read time, shares).
#[tauri::command]
pub async fn get_content_analytics(
    content_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<Option<ContentAnalyticsRow>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT id, content_id, profile_id, views, unique_views, clicks,
                avg_read_time_sec, shares, updated_at
         FROM content_analytics WHERE content_id = ?1 AND profile_id = ?2 LIMIT 1",
        libsql::params![content_id, profile_id],
    ).await.map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        Ok(Some(ContentAnalyticsRow {
            id:               row.get(0).map_err(|e| e.to_string())?,
            content_id:       row.get(1).map_err(|e| e.to_string())?,
            profile_id:       row.get(2).map_err(|e| e.to_string())?,
            views:            row.get::<i64>(3).unwrap_or(0),
            unique_views:     row.get::<i64>(4).unwrap_or(0),
            clicks:           row.get::<i64>(5).unwrap_or(0),
            avg_read_time_sec:row.get::<i64>(6).unwrap_or(0),
            shares:           row.get::<i64>(7).unwrap_or(0),
            updated_at:       row.get(8).map_err(|e| e.to_string())?,
        }))
    } else {
        Ok(None)
    }
}

// ── Row extractor ─────────────────────────────────────────────────────────────

fn content_from_row(row: &libsql::Row) -> Result<ContentRow, String> {
    Ok(ContentRow {
        id:              row.get(0).map_err(|e| e.to_string())?,
        profile_id:      row.get(1).map_err(|e| e.to_string())?,
        content_type:    row.get(2).map_err(|e| e.to_string())?,
        title:           row.get(3).map_err(|e| e.to_string())?,
        slug:            row.get(4).map_err(|e| e.to_string())?,
        body:            row.get(5).map_err(|e| e.to_string())?,
        excerpt:         row.get(6).map_err(|e| e.to_string())?,
        cover_image:     row.get(7).map_err(|e| e.to_string())?,
        status:          row.get(8).map_err(|e| e.to_string())?,
        published:       row.get::<i64>(9).unwrap_or(0) != 0,
        published_at:    row.get(10).map_err(|e| e.to_string())?,
        scheduled_at:    row.get(11).map_err(|e| e.to_string())?,
        tags:            row.get::<String>(12).unwrap_or_else(|_| "[]".to_string()),
        category_id:     row.get(13).map_err(|e| e.to_string())?,
        collection_id:   row.get(14).map_err(|e| e.to_string())?,
        seo_title:       row.get(15).map_err(|e| e.to_string())?,
        seo_description: row.get(16).map_err(|e| e.to_string())?,
        ai_summary:      row.get(17).map_err(|e| e.to_string())?,
        word_count:      row.get(18).map_err(|e| e.to_string())?,
        reading_time_min:row.get(19).map_err(|e| e.to_string())?,
        created_at:      row.get(20).map_err(|e| e.to_string())?,
        updated_at:      row.get(21).map_err(|e| e.to_string())?,
    })
}

// src-tauri/src/commands/community.rs
//
// WHAT:  Community management commands — spaces, members, posts, events, leaderboard.
//
// HOW:   All queries run against the UserDB community_* tables.
//        No external API calls — the desktop app manages the community data locally
//        then the deployed CF Worker serves it publicly.
//
// FLOW:
//   list_communities → SELECT communities WHERE profile_id = active
//   get_community_members → SELECT community_members WHERE community_id = ? (paginated)
//   list_community_posts → SELECT community_posts WHERE community_id = ? (paginated, filtered)
//   get_community_leaderboard → SELECT community_leaderboard WHERE community_id = ?
//                               ordered by points DESC (trigger-maintained)
//
//   Member approval flow (if community requires approval):
//     member joins → status = "pending" →
//     admin calls approve_member → status = "active"
//
// TABLES TOUCHED:
//   communities              — community spaces (one profile can have many)
//   community_categories     — post category/topic tags
//   community_members        — member roster + roles + points
//   community_posts          — posts within community spaces
//   community_comments       — comments on community posts
//   community_events         — scheduled events + RSVP tracking
//   community_leaderboard    — trigger-maintained rank table
//
// REFERENCE: src/lib/community.ts + src/lib/community-service.ts
//            src/lib/community-triggers.ts (leaderboard triggers)

use tauri::State;
use std::sync::Arc;
use serde::{Deserialize, Serialize};
use uuid::Uuid;
use crate::AppState;

// ── Data types ────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CommunityRow {
    pub id: String,
    pub profile_id: String,
    pub name: String,
    pub slug: String,
    pub description: Option<String>,
    pub icon: Option<String>,
    pub cover_image: Option<String>,
    pub is_private: bool,
    pub requires_approval: bool,
    pub member_count: i64,
    pub post_count: i64,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateCommunityData {
    pub name: String,
    pub slug: String,
    pub description: Option<String>,
    pub icon: Option<String>,
    pub cover_image: Option<String>,
    pub is_private: Option<bool>,
    pub requires_approval: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CommunityMemberRow {
    pub id: String,
    pub community_id: String,
    pub profile_id: String,
    pub user_id: Option<String>,
    pub email: Option<String>,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    pub role: String,
    pub status: String,
    pub points: i64,
    pub post_count: i64,
    pub joined_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CommunityPostRow {
    pub id: String,
    pub community_id: String,
    pub profile_id: String,
    pub member_id: Option<String>,
    pub category_id: Option<String>,
    pub title: String,
    pub body: Option<String>,
    pub media_urls: String,
    pub post_type: String,
    pub status: String,
    pub is_pinned: bool,
    pub reaction_count: i64,
    pub comment_count: i64,
    pub view_count: i64,
    pub published_at: Option<i64>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LeaderboardRow {
    pub id: String,
    pub community_id: String,
    pub member_id: String,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    pub points: i64,
    pub rank: i64,
    pub post_count: i64,
    pub comment_count: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CommunityEventRow {
    pub id: String,
    pub community_id: String,
    pub profile_id: String,
    pub title: String,
    pub description: Option<String>,
    pub starts_at: i64,
    pub ends_at: Option<i64>,
    pub location: Option<String>,
    pub is_online: bool,
    pub meeting_url: Option<String>,
    pub rsvp_count: i64,
    pub created_at: i64,
}

// ── Row extractors (return String error — compatible with command return type) ─

fn community_from_row(row: &libsql::Row) -> Result<CommunityRow, String> {
    Ok(CommunityRow {
        id:                row.get(0).map_err(|e| e.to_string())?,
        profile_id:        row.get(1).map_err(|e| e.to_string())?,
        name:              row.get(2).map_err(|e| e.to_string())?,
        slug:              row.get(3).map_err(|e| e.to_string())?,
        description:       row.get(4).map_err(|e| e.to_string())?,
        icon:              row.get(5).map_err(|e| e.to_string())?,
        cover_image:       row.get(6).map_err(|e| e.to_string())?,
        is_private:        row.get::<i64>(7).unwrap_or(0) != 0,
        requires_approval: row.get::<i64>(8).unwrap_or(0) != 0,
        member_count:      row.get::<i64>(9).unwrap_or(0),
        post_count:        row.get::<i64>(10).unwrap_or(0),
        created_at:        row.get(11).map_err(|e| e.to_string())?,
        updated_at:        row.get(12).map_err(|e| e.to_string())?,
    })
}

fn member_from_row(row: &libsql::Row) -> Result<CommunityMemberRow, String> {
    Ok(CommunityMemberRow {
        id:           row.get(0).map_err(|e| e.to_string())?,
        community_id: row.get(1).map_err(|e| e.to_string())?,
        profile_id:   row.get(2).map_err(|e| e.to_string())?,
        user_id:      row.get(3).map_err(|e| e.to_string())?,
        email:        row.get(4).map_err(|e| e.to_string())?,
        display_name: row.get(5).map_err(|e| e.to_string())?,
        avatar_url:   row.get(6).map_err(|e| e.to_string())?,
        role:         row.get(7).map_err(|e| e.to_string())?,
        status:       row.get(8).map_err(|e| e.to_string())?,
        points:       row.get::<i64>(9).unwrap_or(0),
        post_count:   row.get::<i64>(10).unwrap_or(0),
        joined_at:    row.get(11).map_err(|e| e.to_string())?,
    })
}

fn community_post_from_row(row: &libsql::Row) -> Result<CommunityPostRow, String> {
    Ok(CommunityPostRow {
        id:             row.get(0).map_err(|e| e.to_string())?,
        community_id:   row.get(1).map_err(|e| e.to_string())?,
        profile_id:     row.get(2).map_err(|e| e.to_string())?,
        member_id:      row.get(3).map_err(|e| e.to_string())?,
        category_id:    row.get(4).map_err(|e| e.to_string())?,
        title:          row.get(5).map_err(|e| e.to_string())?,
        body:           row.get(6).map_err(|e| e.to_string())?,
        media_urls:     row.get::<String>(7).unwrap_or_else(|_| "[]".to_string()),
        post_type:      row.get(8).map_err(|e| e.to_string())?,
        status:         row.get(9).map_err(|e| e.to_string())?,
        is_pinned:      row.get::<i64>(10).unwrap_or(0) != 0,
        reaction_count: row.get::<i64>(11).unwrap_or(0),
        comment_count:  row.get::<i64>(12).unwrap_or(0),
        view_count:     row.get::<i64>(13).unwrap_or(0),
        published_at:   row.get(14).map_err(|e| e.to_string())?,
        created_at:     row.get(15).map_err(|e| e.to_string())?,
        updated_at:     row.get(16).map_err(|e| e.to_string())?,
    })
}

fn leaderboard_from_row(row: &libsql::Row) -> Result<LeaderboardRow, String> {
    Ok(LeaderboardRow {
        id:            row.get(0).map_err(|e| e.to_string())?,
        community_id:  row.get(1).map_err(|e| e.to_string())?,
        member_id:     row.get(2).map_err(|e| e.to_string())?,
        display_name:  row.get(3).map_err(|e| e.to_string())?,
        avatar_url:    row.get(4).map_err(|e| e.to_string())?,
        points:        row.get::<i64>(5).unwrap_or(0),
        rank:          row.get::<i64>(6).unwrap_or(0),
        post_count:    row.get::<i64>(7).unwrap_or(0),
        comment_count: row.get::<i64>(8).unwrap_or(0),
        updated_at:    row.get(9).map_err(|e| e.to_string())?,
    })
}

fn event_from_row(row: &libsql::Row) -> Result<CommunityEventRow, String> {
    Ok(CommunityEventRow {
        id:           row.get(0).map_err(|e| e.to_string())?,
        community_id: row.get(1).map_err(|e| e.to_string())?,
        profile_id:   row.get(2).map_err(|e| e.to_string())?,
        title:        row.get(3).map_err(|e| e.to_string())?,
        description:  row.get(4).map_err(|e| e.to_string())?,
        starts_at:    row.get(5).map_err(|e| e.to_string())?,
        ends_at:      row.get(6).map_err(|e| e.to_string())?,
        location:     row.get(7).map_err(|e| e.to_string())?,
        is_online:    row.get::<i64>(8).unwrap_or(0) != 0,
        meeting_url:  row.get(9).map_err(|e| e.to_string())?,
        rsvp_count:   row.get::<i64>(10).unwrap_or(0),
        created_at:   row.get(11).map_err(|e| e.to_string())?,
    })
}

// ── Commands ──────────────────────────────────────────────────────────────────

/// List all community spaces for the active profile.
#[tauri::command]
pub async fn list_communities(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<CommunityRow>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT id, profile_id, name, slug, description, icon, cover_image,
                is_private, requires_approval, member_count, post_count,
                created_at, updated_at
         FROM communities WHERE profile_id = ?1 ORDER BY created_at DESC",
        libsql::params![profile_id],
    ).await.map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        items.push(community_from_row(&row)?);
    }
    Ok(items)
}

/// Create a new community space.
#[tauri::command]
pub async fn create_community(
    data: CreateCommunityData,
    state: State<'_, Arc<AppState>>,
) -> Result<CommunityRow, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let id = Uuid::new_v4().to_string();

    conn.execute(
        "INSERT INTO communities
           (id, profile_id, name, slug, description, icon, cover_image,
            is_private, requires_approval, member_count, post_count,
            created_at, updated_at)
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,0,0, unixepoch(), unixepoch())",
        libsql::params![
            id.clone(), profile_id, data.name, data.slug, data.description,
            data.icon, data.cover_image,
            data.is_private.unwrap_or(false) as i64,
            data.requires_approval.unwrap_or(false) as i64
        ],
    ).await.map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT id, profile_id, name, slug, description, icon, cover_image,
                is_private, requires_approval, member_count, post_count,
                created_at, updated_at
         FROM communities WHERE id = ?1",
        libsql::params![id],
    ).await.map_err(|e| e.to_string())?;

    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        community_from_row(&row)
    } else {
        Err("Community insert failed".to_string())
    }
}

/// Get members for a community. Optionally filter by status or role.
/// status: "active" | "pending" | "banned" | "all" (default = "active")
#[tauri::command]
pub async fn get_community_members(
    community_id: String,
    status: Option<String>,
    limit: Option<i64>,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<CommunityMemberRow>, String> {
    state.require_license().await?;
    state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT id, community_id, profile_id, user_id, email, display_name,
                avatar_url, role, status, points, post_count, joined_at
         FROM community_members
         WHERE community_id = ?1 AND (?2 IS NULL OR status = ?2)
         ORDER BY points DESC LIMIT ?3",
        libsql::params![community_id, status, limit.unwrap_or(100)],
    ).await.map_err(|e| e.to_string())?;

    let mut members = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        members.push(member_from_row(&row)?);
    }
    Ok(members)
}

/// Approve a pending member.
#[tauri::command]
pub async fn approve_member(
    member_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE community_members SET status = 'active' WHERE id = ?1",
        libsql::params![member_id],
    ).await.map_err(|e| e.to_string())?;
    Ok(())
}

/// Ban a member from a community.
#[tauri::command]
pub async fn ban_member(
    member_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE community_members SET status = 'banned' WHERE id = ?1",
        libsql::params![member_id],
    ).await.map_err(|e| e.to_string())?;
    Ok(())
}

/// List posts within a community. Optionally filter by post_type or pinned.
#[tauri::command]
pub async fn list_community_posts(
    community_id: String,
    post_type: Option<String>,
    pinned_only: Option<bool>,
    limit: Option<i64>,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<CommunityPostRow>, String> {
    state.require_license().await?;
    state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let pin_filter = if pinned_only.unwrap_or(false) { "AND is_pinned = 1" } else { "" };
    let sql = format!(
        "SELECT id, community_id, profile_id, member_id, category_id, title, body,
                COALESCE(media_urls,'[]'), type, status, is_pinned,
                reaction_count, comment_count, view_count, published_at,
                created_at, updated_at
         FROM community_posts
         WHERE community_id = ?1 AND status != 'archived'
           AND (?2 IS NULL OR type = ?2) {}
         ORDER BY is_pinned DESC, created_at DESC LIMIT ?3",
        pin_filter
    );
    let mut rows = conn.query(&sql, libsql::params![community_id, post_type, limit.unwrap_or(50)])
        .await.map_err(|e| e.to_string())?;

    let mut posts = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        posts.push(community_post_from_row(&row)?);
    }
    Ok(posts)
}

/// Get the leaderboard for a community (ordered by points DESC).
/// The leaderboard table is maintained by DB triggers defined in community-triggers.ts.
#[tauri::command]
pub async fn get_community_leaderboard(
    community_id: String,
    limit: Option<i64>,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<LeaderboardRow>, String> {
    state.require_license().await?;
    state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT l.id, l.community_id, l.member_id,
                m.display_name, m.avatar_url,
                l.points, l.rank, l.post_count, l.comment_count, l.updated_at
         FROM community_leaderboard l
         LEFT JOIN community_members m ON l.member_id = m.id
         WHERE l.community_id = ?1
         ORDER BY l.rank ASC LIMIT ?2",
        libsql::params![community_id, limit.unwrap_or(50)],
    ).await.map_err(|e| e.to_string())?;

    let mut board = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        board.push(leaderboard_from_row(&row)?);
    }
    Ok(board)
}

/// List community events (upcoming by default — starts_at >= now).
/// Pass include_past=true to include historical events.
#[tauri::command]
pub async fn list_community_events(
    community_id: String,
    include_past: Option<bool>,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<CommunityEventRow>, String> {
    state.require_license().await?;
    state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let time_filter = if include_past.unwrap_or(false) { "" } else { "AND starts_at >= unixepoch()" };
    let sql = format!(
        "SELECT id, community_id, profile_id, title, description,
                starts_at, ends_at, location, is_online, meeting_url,
                rsvp_count, created_at
         FROM community_events WHERE community_id = ?1 {}
         ORDER BY starts_at ASC",
        time_filter
    );
    let mut rows = conn.query(&sql, libsql::params![community_id])
        .await.map_err(|e| e.to_string())?;

    let mut events = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        events.push(event_from_row(&row)?);
    }
    Ok(events)
}

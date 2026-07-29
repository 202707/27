// src-tauri/src/commands/team.rs
use crate::AppState;
use aws_config::meta::region::RegionProviderChain;
use aws_config::BehaviorVersion;
use aws_sdk_sesv2::config::Region;
use aws_sdk_sesv2::types::{Body, Content, Destination, EmailContent, Message};
use aws_sdk_sesv2::Client;
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use tauri::State;
use uuid::Uuid;

#[derive(Serialize, Deserialize)]
pub struct InvitePayload {
    email: String,
    role: String,
    app_access: String,
}

#[tauri::command]
pub async fn invite_member(
    state: State<'_, Arc<AppState>>,
    email: String,
    role: String,
    _app_access: String, // JSON array string
) -> Result<(), String> {
    let profile_id = state.require_profile().await?;

    // Check if current user is owner or admin
    let rbac = crate::rbac::get_user_access(&state, &profile_id).await?;
    if rbac.role != "owner" && rbac.role != "admin" {
        return Err("Only owners and admins can invite members.".to_string());
    }

    // Insert into Central DB (team_invites)
    let central = state.cdb().await?;
    let conn = central.conn().map_err(|e| e.to_string())?;

    let token = Uuid::new_v4().to_string();
    let now = chrono::Utc::now().timestamp();

    let auth_info = crate::commands::auth::auth_status()
        .map_err(|_| "Not authenticated".to_string())?
        .ok_or_else(|| "Not authenticated".to_string())?;
    let inviter_user_id = auth_info.user.id;

    // Read plan from license status

    let plan = {
        let lic = state.license.read().await;
        lic.plan.clone()
    };

    let max_members = match plan.to_uppercase().as_str() {
        "BUSINESS" => 10,
        "PRO" => 2,
        _ => 0, // FREE and Basic allow 0 extra team members
    };

    if max_members > 0 {
        let user_db = state.require_user_db().await?;
        let uconn = user_db.conn().map_err(|e| e.to_string())?;

        let mut members_count = 0;
        // Count unique users across all profiles in this organization (excluding the owner)
        if let Ok(mut rows) = uconn
            .query(
                "SELECT COUNT(DISTINCT user_id) FROM team_access WHERE role != 'owner'",
                libsql::params![],
            )
            .await
        {
            if let Ok(Some(row)) = rows.next().await {
                members_count = row.get::<i64>(0).unwrap_or(0);
            }
        }

        // Get all profile IDs in this org to check central DB invites
        let mut profile_ids = vec![];
        if let Ok(mut rows) = uconn
            .query("SELECT id FROM profiles", libsql::params![])
            .await
        {
            while let Ok(Some(row)) = rows.next().await {
                if let Ok(pid) = row.get::<String>(0) {
                    profile_ids.push(pid);
                }
            }
        }

        let mut invites_count = 0;
        if !profile_ids.is_empty() {
            let profile_ids_str = profile_ids
                .iter()
                .map(|id| format!("'{}'", id))
                .collect::<Vec<_>>()
                .join(",");
            let invites_query = format!("SELECT COUNT(DISTINCT email) FROM team_invites WHERE team_id IN ({}) AND status = 'pending'", profile_ids_str);
            if let Ok(mut rows) = conn.query(&invites_query, libsql::params![]).await {
                if let Ok(Some(row)) = rows.next().await {
                    invites_count = row.get::<i64>(0).unwrap_or(0);
                }
            }
        }

        if (members_count + invites_count) >= max_members {
            return Err(format!(
                "Plan limit reached: You can only invite up to {} unique team members across all profiles on your current plan.",
                max_members
            ));
        }
    } else {
        return Err("Plan limit reached: Your current plan does not support team members. Please upgrade to Pro or Business.".to_string());
    }

    conn.execute(
        "INSERT INTO team_invites (id, team_id, email, role, app_access, status, token, invited_by, expires_at, created_at, updated_at) 
         VALUES (?1, ?2, ?3, ?4, ?5, 'pending', ?6, ?7, ?8, ?9, ?10)",
        libsql::params![
            Uuid::new_v4().to_string(),
            profile_id.clone(),
            email.clone(),
            role.clone(),
            _app_access,
            token.clone(),
            inviter_user_id,
            now + (7 * 24 * 60 * 60), // 7 days expiration
            now,
            now
        ]
    ).await.map_err(|e| format!("Failed to create invite: {}", e))?;

    // Get the workspace name
    let mut workspace_name = "a BusinessKit".to_string();
    if let Ok(mut rows) = conn
        .query(
            "SELECT title FROM profiles WHERE id = ?1",
            libsql::params![profile_id.clone()],
        )
        .await
    {
        if let Ok(Some(row)) = rows.next().await {
            if let Ok(title) = row.get::<String>(0) {
                if !title.trim().is_empty() {
                    workspace_name = title;
                }
            }
        }
    }

    // Send email via AWS SES
    let region = std::env::var("SES_REGION").unwrap_or_else(|_| "us-east-1".to_string());
    let from_email = std::env::var("SES_FROM_EMAIL")
        .unwrap_or_else(|_| "orders@customers.businesskit.io".to_string());

    let region_provider = RegionProviderChain::first_try(Region::new(region))
        .or_default_provider()
        .or_else("us-east-1");

    // Set AWS standard env vars so aws-config picks them up
    if let Ok(access_key) = std::env::var("SES_ACCESS_KEY") {
        std::env::set_var("AWS_ACCESS_KEY_ID", access_key);
    }
    if let Ok(secret_key) = std::env::var("SES_SECRET_KEY") {
        std::env::set_var("AWS_SECRET_ACCESS_KEY", secret_key);
    }

    let config = aws_config::defaults(BehaviorVersion::latest())
        .region(region_provider)
        .load()
        .await;

    let client = Client::new(&config);

    let subject = format!("You've been invited to join {}", workspace_name);
    let body_html = format!(
        "<h1>You've been invited!</h1><p>You have been invited to join the <strong>{}</strong> workspace as a <strong>{}</strong>.</p><p><a href=\"https://businesskit.io/invite?token={}\">Click here to accept the invitation</a></p><p><small>If the link above doesn't work, copy and paste this into your browser: https://businesskit.io/invite?token={}</small></p>",
        workspace_name, role, token, token
    );

    client
        .send_email()
        .from_email_address(from_email)
        .destination(Destination::builder().to_addresses(email).build())
        .content(
            EmailContent::builder()
                .simple(
                    Message::builder()
                        .subject(
                            Content::builder()
                                .data(subject)
                                .charset("UTF-8")
                                .build()
                                .map_err(|e| e.to_string())?,
                        )
                        .body(
                            Body::builder()
                                .html(
                                    Content::builder()
                                        .data(body_html)
                                        .charset("UTF-8")
                                        .build()
                                        .map_err(|e| e.to_string())?,
                                )
                                .build(),
                        )
                        .build(),
                )
                .build(),
        )
        .send()
        .await
        .map_err(|e| format!("Failed to send email via SES: {:?}", e))?;

    Ok(())
}

#[derive(Serialize, Deserialize)]
pub struct TeamInviteRow {
    pub id: String,
    pub email: String,
    pub role: String,
    pub status: String,
    pub token: String,
    pub expires_at: i64,
    pub created_at: i64,
}

#[tauri::command]
pub async fn get_pending_invites(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<TeamInviteRow>, String> {
    let profile_id = state.require_profile().await?;

    // Check if current user is owner or admin
    let rbac = crate::rbac::get_user_access(&state, &profile_id).await?;
    if rbac.role != "owner" && rbac.role != "admin" {
        return Err("Only owners and admins can view invites.".to_string());
    }

    let central = state.cdb().await?;
    let conn = central.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query(
        "SELECT id, email, role, status, token, expires_at, created_at FROM team_invites WHERE team_id = ?1 AND status = 'pending' ORDER BY created_at DESC",
        libsql::params![profile_id.clone()]
    ).await.map_err(|e| e.to_string())?;

    let mut invites = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        invites.push(TeamInviteRow {
            id: row.get(0).unwrap_or_default(),
            email: row.get(1).unwrap_or_default(),
            role: row.get(2).unwrap_or_default(),
            status: row.get(3).unwrap_or_default(),
            token: row.get(4).unwrap_or_default(),
            expires_at: row.get(5).unwrap_or_default(),
            created_at: row.get(6).unwrap_or_default(),
        });
    }

    Ok(invites)
}

#[tauri::command]
pub async fn delete_invite(
    state: State<'_, Arc<AppState>>,
    invite_id: String,
) -> Result<(), String> {
    let profile_id = state.require_profile().await?;

    // Check if current user is owner or admin
    let rbac = crate::rbac::get_user_access(&state, &profile_id).await?;
    if rbac.role != "owner" && rbac.role != "admin" {
        return Err("Only owners and admins can delete invites.".to_string());
    }

    let central = state.cdb().await?;
    let conn = central.conn().map_err(|e| e.to_string())?;

    conn.execute(
        "DELETE FROM team_invites WHERE id = ?1 AND team_id = ?2",
        libsql::params![invite_id, profile_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(())
}

#[derive(Serialize, Deserialize)]
pub struct MyPendingInvite {
    pub id: String,
    pub team_id: String,
    pub team_name: String,
    pub role: String,
    pub app_access: String,
    pub invited_by: String,
    pub created_at: i64,
}

#[tauri::command]
pub async fn get_my_pending_invites(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<MyPendingInvite>, String> {
    // 1. We just need to know the currently authenticated user's email.
    // Instead of querying WorkOS again, let's load it from the central DB users table using `license::load_cached_user_id()`.
    let user_id =
        crate::license::load_cached_user_id().ok_or_else(|| "Not logged in".to_string())?;

    let central = state.cdb().await?;
    let conn = central.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT email FROM users WHERE id = ?1",
            libsql::params![user_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let email = if let Ok(Some(row)) = rows.next().await {
        row.get::<String>(0).unwrap_or_default()
    } else {
        return Err("User not found".to_string());
    };

    if email.is_empty() {
        return Ok(Vec::new());
    }

    let mut rows = conn
        .query(
            "SELECT i.id, i.team_id, p.title, i.role, i.app_access, i.invited_by, i.created_at 
         FROM team_invites i
         LEFT JOIN profiles p ON p.id = i.team_id
         WHERE i.email = ?1 AND i.status = 'pending' ORDER BY i.created_at DESC",
            libsql::params![email],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut invites = Vec::new();
    while let Ok(Some(row)) = rows.next().await {
        invites.push(MyPendingInvite {
            id: row.get(0).unwrap_or_default(),
            team_id: row.get(1).unwrap_or_default(),
            team_name: row
                .get(2)
                .unwrap_or_else(|_| "Unknown Workspace".to_string()),
            role: row.get(3).unwrap_or_default(),
            app_access: row.get(4).unwrap_or_default(),
            invited_by: row.get(5).unwrap_or_default(),
            created_at: row.get(6).unwrap_or_default(),
        });
    }

    Ok(invites)
}

#[tauri::command]
pub async fn accept_my_invite(
    state: State<'_, Arc<AppState>>,
    invite_id: String,
) -> Result<(), String> {
    let user_id =
        crate::license::load_cached_user_id().ok_or_else(|| "Not logged in".to_string())?;

    let central = state.cdb().await?;
    let conn = central.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT email FROM users WHERE id = ?1",
            libsql::params![user_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;
    let email = if let Ok(Some(row)) = rows.next().await {
        row.get::<String>(0).unwrap_or_default()
    } else {
        return Err("User not found".to_string());
    };

    if email.is_empty() {
        return Err("User has no email".to_string());
    }

    let mut rows = conn.query(
        "SELECT team_id, role, app_access, invited_by FROM team_invites WHERE id = ?1 AND email = ?2 AND status = 'pending'",
        libsql::params![invite_id.clone(), email]
    ).await.map_err(|e| e.to_string())?;

    let (team_id, role, app_access, invited_by) = if let Ok(Some(row)) = rows.next().await {
        (
            row.get::<String>(0).unwrap_or_default(),
            row.get::<String>(1).unwrap_or_default(),
            row.get::<String>(2).unwrap_or_else(|_| "[]".to_string()),
            row.get::<String>(3).unwrap_or_default(),
        )
    } else {
        return Err("Invite not found or already processed".to_string());
    };

    let now = chrono::Utc::now().timestamp();

    // Mark as accepted
    conn.execute(
        "UPDATE team_invites SET status = 'accepted', updated_at = ?1 WHERE id = ?2",
        libsql::params![now, invite_id],
    )
    .await
    .map_err(|e| e.to_string())?;

    // Insert into team_members
    conn.execute(
        "INSERT INTO team_members (id, team_id, user_id, role, app_access, invited_by, invited_at, joined_at, status, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 'accepted', ?8, ?8)",
        libsql::params![
            uuid::Uuid::new_v4().to_string(),
            team_id,
            user_id,
            role,
            app_access,
            invited_by,
            now, // invited_at fallback
            now  // joined_at
        ]
    ).await.map_err(|e| e.to_string())?;

    Ok(())
}

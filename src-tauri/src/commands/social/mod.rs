// src-tauri/src/commands/social.rs
//
// WHAT:  Social media account management + post scheduling commands.
//
// HOW:   Reads/writes the UserDB social_* tables via raw libsql queries.
//        No external API calls here — this layer is pure local data management.
//        Actual platform OAuth + posting is handled by the n8n webhook or a
//        future CF Worker. The desktop app stores account tokens + queues posts;
//        the sending side lives outside this process.
//
// FLOW:
//   Frontend invokes e.g. "list_social_accounts" →
//     require_license + require_profile →
//       query social_accounts WHERE profile_id = active →
//         return Vec<SocialAccountRow> as JSON
//
// TABLES TOUCHED:
//   social_accounts       — connected platform accounts (tokens, stats)
//   social_posts          — post drafts, scheduled posts, published records
//   social_post_groups    — groups of posts for cross-platform publishing
//   social_queue          — scheduled queue slots per platform
//   social_inbox          — incoming DMs, mentions, comments
//   social_analytics      — per-account aggregate stats
//
// REFERENCE: src/lib/social.ts + src/lib/social-service.ts

use serde::{Deserialize, Serialize};

pub mod accounts;
pub mod agent;
pub mod analytics;
pub mod competitors;
pub mod dispatch;
pub mod inbox;
pub mod posts;
pub mod sequences;

pub use accounts::*;
pub use agent::*;
pub use analytics::*;
pub use competitors::*;
pub use dispatch::*;
pub use inbox::*;
pub use posts::*;
pub use sequences::*;

// ── Data types ────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SocialAccountRow {
    pub id: String,
    pub profile_id: String,
    pub platform: String,
    pub platform_user_id: Option<String>,
    pub username: Option<String>,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    pub platform_bio: Option<String>,
    pub platform_verified: i64,
    pub platform_data: Option<String>,
    pub token_expires_at: Option<i64>,
    pub is_connected: bool,
    pub follower_count: Option<i64>,
    pub following_count: Option<i64>,
    pub post_count: Option<i64>,
    pub connection_id: Option<String>,
    pub external_account_id: Option<String>,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SocialPostRow {
    pub id: String,
    pub profile_id: String,
    pub group_id: Option<String>,
    pub account_id: Option<String>,
    pub platform: String,
    pub content: String,
    pub media_items: String,
    pub status: String,
    pub scheduled_for: Option<i64>,
    pub published_at: Option<i64>,
    pub platform_post_id: Option<String>,
    pub platform_post_url: Option<String>,
    pub error_message: Option<String>,
    pub likes: Option<i64>,
    pub comments: Option<i64>,
    pub shares: Option<i64>,
    pub impressions: Option<i64>,
    pub scheduled_via: String,
    pub created_at: i64,
    pub updated_at: i64,
    pub approval_status: String,
    pub source: String,
    pub source_id: Option<String>,
    pub ai_generated: bool,
    pub ai_label: Option<String>,
    pub labels: String,
    pub idempotency_key: Option<String>,
    pub content_version: i64,
    pub approved_by: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreatePostData {
    pub id: Option<String>,
    pub account_id: Option<String>,
    pub platform: String,
    pub content: String,
    pub media_items: Option<String>,
    pub scheduled_for: Option<i64>,
    pub group_id: Option<String>,
    pub mode: Option<String>,
    pub connection_id: Option<String>,
    pub source: Option<String>,
    pub source_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SocialConversationRow {
    pub id: String,
    pub profile_id: String,
    pub account_id: String,
    pub inbox_source: String,
    pub platform: String,
    pub external_conversation_id: Option<String>,
    pub platform_conversation_id: Option<String>,
    pub crm_contact_id: Option<String>,
    pub participant_platform_id: Option<String>,
    pub participant_username: Option<String>,
    pub participant_name: Option<String>,
    pub participant_picture: Option<String>,
    pub participant_profile_url: Option<String>,
    pub participant_follower_count: Option<i64>,
    pub status: String,
    pub unread_count: i64,
    pub is_pinned: bool,
    pub last_message_preview: Option<String>,
    pub last_message_at: Option<i64>,
    pub last_message_id: Option<String>,
    pub assigned_to: Option<String>,
    pub assigned_at: Option<i64>,
    pub snoozed_until: Option<i64>,
    pub labels: String,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SocialMessageRow {
    pub id: String,
    pub profile_id: String,
    pub conversation_id: String,
    pub account_id: String,
    pub inbox_source: String,
    pub external_message_id: Option<String>,
    pub platform_message_id: Option<String>,
    pub message_type: String, // 'type' is a reserved keyword in Rust
    pub platform: String,
    pub sender_platform_id: Option<String>,
    pub sender_username: Option<String>,
    pub sender_display_name: Option<String>,
    pub sender_avatar_url: Option<String>,
    pub sender_profile_url: Option<String>,
    pub is_own: bool,
    pub in_reply_to_message_id: Option<String>,
    pub post_id: Option<String>,
    pub platform_post_id: Option<String>,
    pub content: Option<String>,
    pub media_urls: String,
    pub rating: Option<i64>,
    pub review_title: Option<String>,
    pub status: String,
    pub is_starred: bool,
    pub is_pinned: bool,
    pub sentiment: Option<String>,
    pub read_at: Option<i64>,
    pub reply_content: Option<String>,
    pub replied_at: Option<i64>,
    pub replied_by: Option<String>,
    pub agent_draft: Option<String>,
    pub agent_sentiment: Option<String>,
    pub agent_suggested_action: Option<String>,
    pub agent_processed: bool,
    pub approval_status: String,
    pub auto_reply_sent: bool,
    pub auto_reply_automation_id: Option<String>,
    pub auto_reply_sent_at: Option<i64>,
    pub email_message_id: Option<String>,
    pub email_thread_id: Option<String>,
    pub email_subject: Option<String>,
    pub email_from: Option<String>,
    pub email_to: Option<String>,
    pub received_at: i64,
    pub created_at: i64,
    pub updated_at: i64,
}

// ── Row extractors ────────────────────────────────────────────────────────────

pub(super) fn account_from_row(row: &crate::db::turso::TursoRow) -> Result<SocialAccountRow, String> {
    Ok(SocialAccountRow {
        id: row.get(0).map_err(|e| e.to_string())?,
        profile_id: row.get(1).map_err(|e| e.to_string())?,
        platform: row.get(2).map_err(|e| e.to_string())?,
        platform_user_id: row.get(3).map_err(|e| e.to_string())?,
        username: row.get(4).map_err(|e| e.to_string())?,
        display_name: row.get(5).map_err(|e| e.to_string())?,
        avatar_url: row.get(6).map_err(|e| e.to_string())?,
        platform_bio: row.get(7).map_err(|e| e.to_string())?,
        platform_verified: row.get(8).unwrap_or(0),
        platform_data: row.get(9).map_err(|e| e.to_string())?,
        token_expires_at: row.get(10).map_err(|e| e.to_string())?,
        is_connected: row.get::<i64>(11).unwrap_or(0) != 0,
        follower_count: row.get(12).map_err(|e| e.to_string())?,
        following_count: row.get(13).map_err(|e| e.to_string())?,
        post_count: row.get(14).map_err(|e| e.to_string())?,
        connection_id: row.get(15).map_err(|e| e.to_string())?,
        external_account_id: row.get(16).map_err(|e| e.to_string())?,
        created_at: row.get(17).map_err(|e| e.to_string())?,
        updated_at: row.get(18).map_err(|e| e.to_string())?,
    })
}

pub(crate) fn post_from_row(row: &crate::db::turso::TursoRow) -> Result<SocialPostRow, String> {
    Ok(SocialPostRow {
        id: row.get::<String>(0).map_err(|e| e.to_string())?,
        profile_id: row.get::<String>(1).map_err(|e| e.to_string())?,
        group_id: row.get::<String>(2).ok(),
        account_id: row.get::<String>(3).ok(),
        platform: row.get::<String>(4).map_err(|e| e.to_string())?,
        content: row.get::<String>(5).map_err(|e| e.to_string())?,
        media_items: row.get::<String>(6).unwrap_or_else(|_| "[]".to_string()),
        status: row.get::<String>(7).map_err(|e| e.to_string())?,
        scheduled_for: row.get::<String>(8).ok().and_then(|s| s.parse().ok()),
        published_at: row.get::<String>(9).ok().and_then(|s| s.parse().ok()),
        platform_post_id: row.get::<String>(10).ok(),
        platform_post_url: row.get::<String>(11).ok(),
        error_message: row.get::<String>(12).ok(),
        likes: row.get::<String>(13).ok().and_then(|s| s.parse().ok()),
        comments: row.get::<String>(14).ok().and_then(|s| s.parse().ok()),
        shares: row.get::<String>(15).ok().and_then(|s| s.parse().ok()),
        impressions: row.get::<String>(16).ok().and_then(|s| s.parse().ok()),
        scheduled_via: row.get::<String>(17).unwrap_or_else(|_| "byok".to_string()),
        created_at: row
            .get::<String>(18)
            .ok()
            .and_then(|s| s.parse().ok())
            .unwrap_or_default(),
        updated_at: row
            .get::<String>(19)
            .ok()
            .and_then(|s| s.parse().ok())
            .unwrap_or_default(),
        approval_status: row
            .get::<String>(20)
            .unwrap_or_else(|_| "auto_sent".to_string()),
        source: row
            .get::<String>(21)
            .unwrap_or_else(|_| "manual".to_string()),
        source_id: row.get::<String>(22).ok(),
        ai_generated: row
            .get::<String>(23)
            .ok()
            .and_then(|s| s.parse::<i64>().ok())
            .unwrap_or(0)
            != 0,
        ai_label: row.get::<String>(24).ok(),
        labels: row
            .get::<String>(25)
            .unwrap_or_else(|_| "[]".to_string()),
        idempotency_key: row.get::<String>(26).ok(),
        content_version: row
            .get::<String>(27)
            .ok()
            .and_then(|s| s.parse::<i64>().ok())
            .unwrap_or(1),
        approved_by: row.get::<String>(28).ok(),
    })
}

pub(super) fn conversation_from_row(row: &crate::db::turso::TursoRow) -> Result<SocialConversationRow, String> {
    Ok(SocialConversationRow {
        id: row.get(0).map_err(|e| e.to_string())?,
        profile_id: row.get(1).map_err(|e| e.to_string())?,
        account_id: row.get(2).map_err(|e| e.to_string())?,
        inbox_source: row.get(3).map_err(|e| e.to_string())?,
        platform: row.get(4).map_err(|e| e.to_string())?,
        external_conversation_id: row.get(5).ok(),
        platform_conversation_id: row.get(6).ok(),
        crm_contact_id: row.get(7).ok(),
        participant_platform_id: row.get(8).ok(),
        participant_username: row.get(9).ok(),
        participant_name: row.get(10).ok(),
        participant_picture: row.get(11).ok(),
        participant_profile_url: row.get(12).ok(),
        participant_follower_count: row.get(13).ok(),
        status: row.get(14).map_err(|e| e.to_string())?,
        unread_count: row.get(15).map_err(|e| e.to_string())?,
        is_pinned: row.get::<i64>(16).unwrap_or(0) != 0,
        last_message_preview: row.get(17).ok(),
        last_message_at: row.get(18).ok(),
        last_message_id: row.get(19).ok(),
        assigned_to: row.get(20).ok(),
        assigned_at: row.get(21).ok(),
        snoozed_until: row.get(22).ok(),
        labels: row.get(23).map_err(|e| e.to_string())?,
        created_at: row.get(24).map_err(|e| e.to_string())?,
        updated_at: row.get(25).map_err(|e| e.to_string())?,
    })
}

pub(super) fn message_from_row(row: &crate::db::turso::TursoRow) -> Result<SocialMessageRow, String> {
    Ok(SocialMessageRow {
        id: row.get(0).unwrap_or_default(),
        profile_id: row.get(1).unwrap_or_default(),
        conversation_id: row.get(2).unwrap_or_default(),
        account_id: row.get(3).unwrap_or_default(),
        inbox_source: row.get(4).unwrap_or_default(),
        external_message_id: row.get(5).ok(),
        platform_message_id: row.get(6).ok(),
        message_type: row.get(7).unwrap_or_default(),
        platform: row.get(8).unwrap_or_default(),
        sender_platform_id: row.get(9).ok(),
        sender_username: row.get(10).ok(),
        sender_display_name: row.get(11).ok(),
        sender_avatar_url: row.get(12).ok(),
        sender_profile_url: row.get(13).ok(),
        is_own: row.get::<i64>(14).unwrap_or(0) != 0,
        in_reply_to_message_id: row.get(15).ok(),
        post_id: row.get(16).ok(),
        platform_post_id: row.get(17).ok(),
        content: row.get(18).ok(),
        media_urls: row.get(19).unwrap_or_else(|_| "[]".to_string()),
        rating: row.get(20).ok(),
        review_title: row.get(21).ok(),
        status: row.get(22).unwrap_or_default(),
        is_starred: row.get::<i64>(23).unwrap_or(0) != 0,
        is_pinned: row.get::<i64>(24).unwrap_or(0) != 0,
        sentiment: row.get(25).ok(),
        read_at: row.get(26).ok(),
        reply_content: row.get(27).ok(),
        replied_at: row.get(28).ok(),
        replied_by: row.get(29).ok(),
        agent_draft: row.get(30).ok(),
        agent_sentiment: row.get(31).ok(),
        agent_suggested_action: row.get(32).ok(),
        agent_processed: row.get::<i64>(33).unwrap_or(0) != 0,
        approval_status: row.get(34).unwrap_or_default(),
        auto_reply_sent: row.get::<i64>(35).unwrap_or(0) != 0,
        auto_reply_automation_id: row.get(36).ok(),
        auto_reply_sent_at: row.get(37).ok(),
        email_message_id: row.get(38).ok(),
        email_thread_id: row.get(39).ok(),
        email_subject: row.get(40).ok(),
        email_from: row.get(41).ok(),
        email_to: row.get(42).ok(),
        received_at: row.get(43).unwrap_or(0),
        created_at: row.get(44).unwrap_or(0),
        updated_at: row.get(45).unwrap_or(0),
    })
}


// src-tauri/src/commands/social/inbox.rs
// Social inbox conversations, messages, Zernio sync & opt-out keyword detection.

use super::{conversation_from_row, message_from_row, SocialConversationRow, SocialMessageRow};
use serde_json::Value;
// (scoped emits use crate::emit_to_profile_bg)

#[tauri::command]
pub async fn zernio_list_inbox_conversations(
    profile_id: String,
    window: tauri::WebviewWindow,
    state: tauri::State<'_, std::sync::Arc<crate::AppState>>,
) -> Result<Vec<SocialConversationRow>, String> {
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // Find all Zernio connections
    let mut rows = conn.query("SELECT id, name, COALESCE(access_token, client_id) FROM connections WHERE service LIKE '%zernio%' AND profile_id = ?1", crate::turso_params![profile_id.clone()]).await.map_err(|e| e.to_string())?;

    let client = crate::db::turso::create_shared_http_client();
    let mut all_fetched_convs = Vec::new();

    log::debug!("ZERNIO INBOX SYNC: Starting for profile {}", profile_id);
    let mut connections_to_process = Vec::new();

    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        let conn_id: String = row.get(0).unwrap_or_default();
        let conn_name: String = row.get(1).unwrap_or_else(|_| "Zernio".to_string());
        if let Ok(k) = row.get::<String>(2) {
            connections_to_process.push((conn_id, conn_name, k));
        }
    }
    drop(rows); // release read lock

    // Fallback to ENV var if no Zernio connections exist in DB
    if connections_to_process.is_empty() {
        if let Ok(env_key) = std::env::var("ZERNIO_API_KEY") {
            log::debug!("ZERNIO INBOX SYNC: Falling back to ZERNIO_API_KEY from env");
            connections_to_process.push((
                "env_conn".to_string(),
                "Zernio (ENV)".to_string(),
                env_key,
            ));
        }
    }

    // Pre-fetch all external_account_ids grouped by connection_id in a single batch query (O(1) roundtrips)
    let mut acc_map_by_conn: std::collections::HashMap<String, Vec<String>> = std::collections::HashMap::new();
    if let Ok(mut acc_rows) = conn.query(
        "SELECT c.connection_id, c.external_account_id FROM social_accounts a JOIN social_account_connections c ON a.id = c.social_account_id WHERE a.profile_id = ?1 AND c.external_account_id IS NOT NULL AND a.platform IN ('instagram', 'facebook', 'googlebusiness', 'whatsapp')",
        crate::turso_params![profile_id.clone()]
    ).await {
        while let Ok(Some(row)) = acc_rows.next().await {
            if let (Ok(cid), Ok(z_acc_id)) = (row.get::<String>(0), row.get::<String>(1)) {
                if !z_acc_id.is_empty() {
                    acc_map_by_conn.entry(cid).or_default().push(z_acc_id);
                }
            }
        }
    }

    let mut conn_count = 0;

    for (conn_id, conn_name, api_key) in connections_to_process {
        conn_count += 1;
        log::debug!(
            "ZERNIO INBOX SYNC: Found connection {} with api key len {}",
            conn_name,
            api_key.len()
        );

        let mut account_mappings = acc_map_by_conn.get(&conn_id).cloned().unwrap_or_default();
        if account_mappings.is_empty() && conn_id == "env_conn" {
            // For env_conn fallback, collect all external accounts across connections
            account_mappings = acc_map_by_conn.values().flatten().cloned().collect();
            account_mappings.sort();
            account_mappings.dedup();
        }

        if account_mappings.is_empty() {
            return Err("No valid Zernio accounts found (instagram, facebook, googlebusiness, or whatsapp) with external_account_id in social_accounts.".to_string());
        }

        for acc_id in account_mappings {
            let url = if acc_id.is_empty() {
                "https://api.zernio.com/v1/inbox/conversations?limit=100".to_string()
            } else {
                format!(
                    "https://api.zernio.com/v1/inbox/conversations?limit=100&social_account_id={}",
                    acc_id
                )
            };

            log::debug!("ZERNIO INBOX SYNC: Fetching {}", url);
            let res = client.get(&url).bearer_auth(&api_key).send().await;

            if let Ok(response) = res {
                if let Ok(json) = response.json::<Value>().await {
                    let arrays = [
                        json.get("data").and_then(|d| d.as_array()),
                        json.get("items").and_then(|d| d.as_array()),
                        json.get("conversations").and_then(|d| d.as_array()),
                    ];

                    let mut found_arr = false;
                    for arr in arrays {
                        if let Some(data) = arr {
                            found_arr = true;
                            log::debug!(
                                "ZERNIO INBOX SYNC: Found {} conversations in JSON array",
                                data.len()
                            );
                            for item in data {
                                all_fetched_convs.push((
                                    item.clone(),
                                    acc_id.clone(),
                                    conn_name.clone(),
                                ));
                            }
                            break; // Stop looking in other arrays once we found one
                        }
                    }
                    if !found_arr {
                        log::debug!("ZERNIO INBOX SYNC: Could not find 'data', 'items', or 'conversations' array in response");
                    }
                } else {
                    log::debug!("ZERNIO INBOX SYNC: Failed to parse JSON response");
                }
            } else {
                log::debug!("ZERNIO INBOX SYNC: Fetch failed {:?}", res.err());
            }
        }
    }

    log::debug!(
        "ZERNIO INBOX SYNC: Total Zernio connections processed: {}",
        conn_count
    );
    log::debug!(
        "ZERNIO INBOX SYNC: Fetched {} conversations total. Inserting to SQLite...",
        all_fetched_convs.len()
    );

    // Sync to SQLite
    for (conv, fallback_acc_id, conn_name) in all_fetched_convs {
        let z_id = conv.get("id").and_then(|v| v.as_str()).unwrap_or("");
        if z_id.is_empty() {
            continue;
        }

        let platform = conv
            .get("platform")
            .and_then(|v| v.as_str())
            .unwrap_or("instagram");
        let z_acc_id = conv
            .get("accountId")
            .and_then(|v| v.as_str())
            .unwrap_or(&fallback_acc_id);

        let participant_id = conv.get("participantId").and_then(|v| v.as_str());
        let participant_name = conv.get("participantName").and_then(|v| v.as_str());
        let participant_username = conv.get("participantUsername").and_then(|v| v.as_str());
        let participant_picture = conv.get("participantPicture").and_then(|v| v.as_str());

        let last_message = conv.get("lastMessage").and_then(|v| v.as_str());
        let updated_time = conv
            .get("updatedTime")
            .and_then(|v| v.as_str())
            .and_then(|s| chrono::DateTime::parse_from_rfc3339(s).ok())
            .map(|dt| dt.timestamp())
            .unwrap_or_else(|| chrono::Utc::now().timestamp());

        let status = conv
            .get("status")
            .and_then(|v| v.as_str())
            .unwrap_or("open");
        let unread_count = conv
            .get("unreadCount")
            .and_then(|v| v.as_i64())
            .unwrap_or(0);

        let mut row_id = uuid::Uuid::new_v4().to_string();
        let mut existing_rows = conn.query("SELECT id FROM social_conversations WHERE profile_id = ?1 AND external_conversation_id = ?2", crate::turso_params![profile_id.clone(), z_id]).await.map_err(|e| e.to_string())?;
        let is_existing = if let Some(er) = existing_rows.next().await.map_err(|e| e.to_string())? {
            row_id = er.get::<String>(0).unwrap();
            true
        } else {
            false
        };
        drop(existing_rows);

        if is_existing {
            conn.execute(
                "UPDATE social_conversations SET 
                 participant_platform_id = COALESCE(?1, participant_platform_id),
                 participant_username = COALESCE(?2, participant_username),
                 participant_name = COALESCE(?3, participant_name),
                 participant_picture = COALESCE(?4, participant_picture),
                 last_message_preview = COALESCE(?5, last_message_preview),
                 last_message_at = COALESCE(?6, last_message_at),
                 status = ?7, unread_count = ?8, inbox_source = ?9, updated_at = unixepoch()
                 WHERE id = ?10",
                crate::turso_params![
                    participant_id,
                    participant_username,
                    participant_name,
                    participant_picture,
                    last_message,
                    updated_time,
                    status,
                    unread_count,
                    conn_name.clone(),
                    row_id
                ],
            )
            .await
            .map_err(|e| e.to_string())?;
        } else {
            // Exact normalized match ONLY — never auto-insert junk "Unknown" contacts into CRM.
            let mut crm_contact_id: Option<String> = None;
            if let Some(username) = participant_username {
                let norm_handle = username.trim().trim_start_matches('@').to_ascii_lowercase();
                if !norm_handle.is_empty() {
                    if let Ok(mut crm_row) = conn
                        .query(
                            "SELECT id FROM crm_contacts
                             WHERE profile_id = ?1
                               AND (
                                 (LOWER(TRIM(REPLACE(COALESCE(platform_username, ''), '@', ''))) = ?2
                                  AND LOWER(COALESCE(platform, '')) = LOWER(?3))
                                 OR LOWER(TRIM(COALESCE(email, ''))) = ?2
                                 OR TRIM(COALESCE(phone, '')) = ?4
                               )
                             LIMIT 1",
                            crate::turso_params![
                                profile_id.clone(),
                                norm_handle,
                                platform,
                                username.trim()
                            ],
                        )
                        .await
                    {
                        if let Ok(Some(row)) = crm_row.next().await {
                            if let Ok(id) = row.get::<String>(0) {
                                crm_contact_id = Some(id);
                            }
                        }
                    }
                }
            }

            conn.execute(
                "INSERT INTO social_conversations (
                    id, profile_id, account_id, inbox_source, platform, external_conversation_id,
                    participant_platform_id, participant_username, participant_name, participant_picture,
                    status, unread_count, last_message_preview, last_message_at, crm_contact_id
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)",
                crate::turso_params![row_id, profile_id.clone(), z_acc_id, conn_name, platform, z_id, participant_id, participant_username, participant_name, participant_picture, status, unread_count, last_message, updated_time, crm_contact_id]
            ).await.map_err(|e| e.to_string())?;
        }
    }

    // Now query all from SQLite
    let mut rows = conn.query(
        "SELECT id, profile_id, account_id, inbox_source, platform, external_conversation_id,
                platform_conversation_id, crm_contact_id, participant_platform_id,
                participant_username, participant_name, participant_picture, participant_profile_url,
                participant_follower_count, status, unread_count, is_pinned, last_message_preview,
                last_message_at, last_message_id, assigned_to, assigned_at, snoozed_until,
                labels, created_at, updated_at
         FROM social_conversations
         WHERE profile_id = ?1
         ORDER BY last_message_at DESC",
        crate::turso_params![profile_id]
    ).await.map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        items.push(conversation_from_row(&row)?);
    }

    Ok(items)
}

#[tauri::command]
pub async fn zernio_get_inbox_messages(
    profile_id: String,
    conversation_id: String,
    window: tauri::WebviewWindow,
    state: tauri::State<'_, std::sync::Arc<crate::AppState>>,
) -> Result<Vec<SocialMessageRow>, String> {
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id, profile_id, conversation_id, account_id, inbox_source, external_message_id,
                platform_message_id, type, platform, sender_platform_id, sender_username,
                sender_display_name, sender_avatar_url, sender_profile_url, is_own,
                in_reply_to_message_id, post_id, platform_post_id, content, media_urls,
                rating, review_title, status, is_starred, is_pinned, sentiment, read_at,
                reply_content, replied_at, replied_by, agent_draft,
                agent_sentiment, agent_suggested_action, agent_processed, approval_status,
                auto_reply_sent, auto_reply_automation_id, auto_reply_sent_at,
                email_message_id, email_thread_id, email_subject, email_from, email_to,
                received_at, created_at, updated_at
         FROM social_messages
         WHERE profile_id = ?1 AND conversation_id = ?2
         ORDER BY received_at ASC",
            crate::turso_params![profile_id, conversation_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        if let Ok(msg) = message_from_row(&row) {
            items.push(msg);
        } else {
            log::debug!("DEBUG: Failed to parse a row in message_from_row!");
        }
    }

    log::debug!("DEBUG: Returned {} messages from DB", items.len());
    Ok(items)
}

#[tauri::command]
pub async fn zernio_sync_inbox_messages(
    profile_id: String,
    conversation_id: String,
    api_key: String,
    account_id: String,
    window: tauri::WebviewWindow,
    state: tauri::State<'_, std::sync::Arc<crate::AppState>>,
    app_handle: tauri::AppHandle,
) -> Result<Vec<SocialMessageRow>, String> {
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;
    let mut new_inbound = 0i32;

    let client = crate::db::turso::create_shared_http_client();
    let mut zernio_conv_id = String::new();
    let mut platform_val = String::new();
    let mut rows = conn.query("SELECT external_conversation_id, platform FROM social_conversations WHERE id = ?1 AND profile_id = ?2", crate::turso_params![conversation_id.clone(), profile_id.clone()]).await.map_err(|e| e.to_string())?;
    if let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        zernio_conv_id = row.get::<String>(0).unwrap_or_default();
        platform_val = row
            .get::<String>(1)
            .unwrap_or_else(|_| "instagram".to_string());
    }
    drop(rows);

    if zernio_conv_id.is_empty() {
        zernio_conv_id = conversation_id.clone();
    }

    let mut actual_api_key = api_key;
    if actual_api_key.is_empty() {
        if let Ok(mut c_rows) = conn
            .query(
                "SELECT COALESCE(c.access_token, c.client_id) 
             FROM connections c 
             JOIN social_account_connections sac ON c.id = sac.connection_id 
             WHERE sac.external_account_id = ?1 OR sac.social_account_id = ?1",
                crate::turso_params![account_id.clone()],
            )
            .await
        {
            if let Ok(Some(c_row)) = c_rows.next().await {
                actual_api_key = c_row.get::<String>(0).unwrap_or_default();
            }
        }
    }

    let url = format!(
        "https://api.zernio.com/v1/inbox/conversations/{}/messages?accountId={}",
        zernio_conv_id, account_id
    );

    let res = client.get(&url).bearer_auth(actual_api_key).send().await;

    if let Ok(response) = res {
        if let Ok(json) = response.json::<serde_json::Value>().await {
            let messages_arr = json
                .get("messages")
                .and_then(|d| d.as_array())
                .or_else(|| json.get("data").and_then(|d| d.as_array()))
                .or_else(|| json.as_array());

            if let Some(messages) = messages_arr {
                for msg in messages {
                    let z_msg_id = msg.get("id").and_then(|v| v.as_str()).unwrap_or("");
                    if z_msg_id.is_empty() {
                        continue;
                    }

                    let text = msg
                        .get("text")
                        .or_else(|| msg.get("content"))
                        .or_else(|| msg.get("message"))
                        .and_then(|v| v.as_str())
                        .unwrap_or("");
                    let sender_id = msg.get("senderId").and_then(|v| v.as_str());
                    let sender_username = msg.get("senderUsername").and_then(|v| v.as_str());
                    let is_own = msg.get("direction").and_then(|v| v.as_str()) == Some("outgoing")
                        || msg.get("isOwn").and_then(|v| v.as_bool()).unwrap_or(false);
                    let received_at = msg
                        .get("createdAt")
                        .or_else(|| msg.get("timestamp"))
                        .and_then(|v| v.as_str())
                        .and_then(|s| chrono::DateTime::parse_from_rfc3339(s).ok())
                        .map(|dt| dt.timestamp())
                        .unwrap_or_else(|| chrono::Utc::now().timestamp());

                    let mut row_id = uuid::Uuid::new_v4().to_string();
                    let mut existing_rows = conn.query("SELECT id FROM social_messages WHERE profile_id = ?1 AND external_message_id = ?2", crate::turso_params![profile_id.clone(), z_msg_id]).await.map_err(|e| e.to_string())?;
                    let is_existing =
                        if let Some(er) = existing_rows.next().await.map_err(|e| e.to_string())? {
                            row_id = er.get::<String>(0).unwrap();
                            true
                        } else {
                            false
                        };
                    drop(existing_rows);

                    if is_existing {
                        conn.execute(
                            "UPDATE social_messages SET 
                             content = COALESCE(?1, content),
                             is_own = ?2,
                             received_at = ?3,
                             updated_at = unixepoch()
                             WHERE id = ?4",
                            crate::turso_params![text, if is_own { 1 } else { 0 }, received_at, row_id],
                        )
                        .await
                        .map_err(|e| e.to_string())?;
                    } else {
                        conn.execute(
                            "INSERT INTO social_messages (
                                id, profile_id, conversation_id, account_id, inbox_source, external_message_id,
                                type, platform, sender_platform_id, sender_username, is_own, content, received_at
                             ) VALUES (?1, ?2, ?3, ?4, 'zernio', ?5, 'dm', ?6, ?7, ?8, ?9, ?10, ?11)",
                            crate::turso_params![row_id, profile_id.clone(), conversation_id.clone(), account_id.clone(), z_msg_id, platform_val.clone(), sender_id, sender_username, if is_own { 1 } else { 0 }, text, received_at]
                        ).await.map_err(|e| e.to_string())?;

                        // Honor account opt-out keyword (default "STOP") on inbound DMs
                        if !is_own {
                            new_inbound += 1;
                            let kw = if let Ok(mut kw_rows) = conn
                                .query(
                                    "SELECT COALESCE(NULLIF(TRIM(dm_opt_out_keyword), ''), 'STOP')
                                     FROM social_accounts
                                     WHERE profile_id = ?1 AND (id = ?2 OR id IN (SELECT social_account_id FROM social_account_connections WHERE external_account_id = ?2))
                                     LIMIT 1",
                                    crate::turso_params![profile_id.clone(), account_id.clone()],
                                )
                                .await
                            {
                                if let Ok(Some(r)) = kw_rows.next().await {
                                    r.get::<String>(0).unwrap_or_else(|_| "STOP".to_string())
                                } else {
                                    "STOP".to_string()
                                }
                            } else {
                                "STOP".to_string()
                            };

                            if text.trim().eq_ignore_ascii_case(kw.trim()) {
                                let _ = conn
                                    .execute(
                                        "UPDATE social_sequence_enrollments
                                         SET opted_out = 1,
                                             status = 'opted_out',
                                             opted_out_at = unixepoch(),
                                             opted_out_reason = 'keyword_stop',
                                             updated_at = unixepoch()
                                         WHERE profile_id = ?1
                                           AND status = 'active'
                                           AND COALESCE(opted_out, 0) = 0
                                           AND (
                                             (?2 IS NOT NULL AND ?2 != '' AND contact_platform_id = ?2)
                                             OR (?3 IS NOT NULL AND ?3 != '' AND LOWER(TRIM(REPLACE(COALESCE(contact_username, ''), '@', ''))) = LOWER(TRIM(REPLACE(?3, '@', ''))))
                                           )",
                                        crate::turso_params![profile_id.clone(), sender_id, sender_username],
                                    )
                                    .await;
                            }
                        }
                    }
                }
            }
        }
    }

    let mut rows = conn
        .query(
            "SELECT id, profile_id, conversation_id, account_id, inbox_source, external_message_id,
                platform_message_id, type, platform, sender_platform_id, sender_username,
                sender_display_name, sender_avatar_url, sender_profile_url, is_own,
                in_reply_to_message_id, post_id, platform_post_id, content, media_urls,
                rating, review_title, status, is_starred, is_pinned, sentiment, read_at,
                reply_content, replied_at, replied_by, agent_draft,
                agent_sentiment, agent_suggested_action, agent_processed, approval_status,
                auto_reply_sent, auto_reply_automation_id, auto_reply_sent_at,
                email_message_id, email_thread_id, email_subject, email_from, email_to,
                received_at, created_at, updated_at
         FROM social_messages
         WHERE profile_id = ?1 AND conversation_id = ?2
         ORDER BY received_at ASC",
            crate::turso_params![profile_id.clone(), conversation_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut items = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        if let Ok(msg) = message_from_row(&row) {
            items.push(msg);
        }
    }

    if new_inbound > 0 {
        crate::emit_to_profile_bg(
            &app_handle,
            &profile_id,
            "social-new-inbox",
            serde_json::json!({
                "conversation_id": conversation_id,
                "new_inbound": new_inbound,
            }),
        );
    }

    Ok(items)
}

#[tauri::command]
pub async fn zernio_send_inbox_message(
    _profile_id: String,
    conversation_id: String,
    api_key: String,
    account_id: String,
    text: String,
    window: tauri::WebviewWindow,
    state: tauri::State<'_, std::sync::Arc<crate::AppState>>,
) -> Result<Value, String> {
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut actual_api_key = api_key;
    if actual_api_key.is_empty() {
        if let Ok(mut c_rows) = conn
            .query(
                "SELECT COALESCE(c.access_token, c.client_id) 
             FROM connections c 
             JOIN social_account_connections sac ON c.id = sac.connection_id 
             WHERE sac.external_account_id = ?1 OR sac.social_account_id = ?1",
                crate::turso_params![account_id.clone()],
            )
            .await
        {
            if let Ok(Some(c_row)) = c_rows.next().await {
                actual_api_key = c_row.get::<String>(0).unwrap_or_default();
            }
        }

        if actual_api_key.is_empty() {
            actual_api_key = std::env::var("ZERNIO_API_KEY").unwrap_or_default();
        }
    }

    let mut zernio_conv_id = conversation_id.clone();
    if let Ok(mut rows) = conn
        .query(
            "SELECT external_conversation_id FROM social_conversations WHERE id = ?1",
            crate::turso_params![conversation_id.clone()],
        )
        .await
    {
        if let Ok(Some(row)) = rows.next().await {
            if let Ok(z_id) = row.get::<String>(0) {
                zernio_conv_id = z_id;
            }
        }
    }

    let client = crate::db::turso::create_shared_http_client();
    let url = format!(
        "https://api.zernio.com/v1/inbox/conversations/{}/messages",
        zernio_conv_id
    );

    let payload = serde_json::json!({
        "accountId": account_id,
        "text": text
    });

    let res = client
        .post(&url)
        .bearer_auth(actual_api_key)
        .json(&payload)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    let json = res.json::<Value>().await.map_err(|e| e.to_string())?;
    Ok(json)
}
#[tauri::command]
pub async fn list_inbox_conversations(
    profile_id: String,
    window: tauri::WebviewWindow,
    state: tauri::State<'_, std::sync::Arc<crate::AppState>>,
) -> Result<Vec<SocialConversationRow>, String> {
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn.query("SELECT * FROM social_conversations WHERE profile_id = ?1 ORDER BY last_message_at DESC LIMIT 50", crate::turso_params![profile_id.clone()]).await.map_err(|e| e.to_string())?;

    let mut convs = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        convs.push(SocialConversationRow {
            id: row.get(0).unwrap_or_default(),
            profile_id: row.get(1).unwrap_or_default(),
            account_id: row.get(2).unwrap_or_default(),
            inbox_source: row.get(3).unwrap_or_default(),
            platform: row.get(4).unwrap_or_default(),
            external_conversation_id: row.get::<String>(5).ok(),
            platform_conversation_id: row.get::<String>(6).ok(),
            crm_contact_id: row.get::<String>(7).ok(),
            participant_platform_id: row.get::<String>(8).ok(),
            participant_username: row.get::<String>(9).ok(),
            participant_name: row.get::<String>(10).ok(),
            participant_picture: row.get::<String>(11).ok(),
            participant_profile_url: row.get::<String>(12).ok(),
            participant_follower_count: row.get::<i64>(13).ok(),
            status: row.get(14).unwrap_or_default(),
            unread_count: row.get(15).unwrap_or_default(),
            is_pinned: row.get::<i64>(16).unwrap_or_default() != 0,
            last_message_preview: row.get::<String>(17).ok(),
            last_message_at: row.get::<i64>(18).ok(),
            last_message_id: row.get::<String>(19).ok(),
            assigned_to: row.get::<String>(20).ok(),
            assigned_at: row.get::<i64>(21).ok(),
            snoozed_until: row.get::<i64>(22).ok(),
            labels: row.get(23).unwrap_or_default(),
            created_at: row.get(24).unwrap_or_default(),
            updated_at: row.get(25).unwrap_or_default(),
        });
    }
    Ok(convs)
}


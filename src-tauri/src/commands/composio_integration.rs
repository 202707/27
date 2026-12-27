use crate::AppState;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::sync::Arc;
use tauri::State;
use uuid::Uuid;

// DTOs for Composio Proxy Requests
#[derive(Serialize)]
struct ComposioProxyReq {
    connected_account_id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    user_id: Option<String>,
    endpoint: String,
    method: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    body: Option<Value>,
}

#[derive(Debug, Clone)]
pub struct ComposioChildCredentials {
    pub api_key: String,
    pub connected_account_id: String,
    pub composio_user_id: Option<String>,
    pub service: String,
    pub email: Option<String>,
    pub display_name: Option<String>,
}

#[derive(Serialize)]
struct ComposioToolReq {
    connected_account_id: String,
    arguments: Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ComposioLinkResult {
    pub redirect_url: String,
    pub connected_account_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ComposioSyncedAccount {
    pub connection_id: String,
    pub parent_id: String,
    pub service: String,
    pub external_account_id: String,
    pub external_user_id: Option<String>,
    pub email: Option<String>,
    pub display_name: Option<String>,
    pub action: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ComposioSyncResult {
    pub total_fetched: usize,
    pub synced: usize,
    pub skipped: usize,
    pub accounts: Vec<ComposioSyncedAccount>,
    pub errors: Vec<String>,
}

/// Helper function to make a GET request to Composio v3.1 API
async fn composio_get(api_key: &str, path: &str) -> Result<Value, String> {
    let client = crate::db::turso::create_shared_http_client();
    let url = format!("https://backend.composio.dev/api/v3.1{}", path);

    let res = client
        .get(&url)
        .header("x-api-key", api_key)
        .header("Accept", "application/json")
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !res.status().is_success() {
        let status = res.status();
        let err = res.text().await.unwrap_or_default();
        return Err(format!("Composio API error ({}): {}", status, err));
    }

    res.json::<Value>().await.map_err(|e| e.to_string())
}

/// Helper function to make an HTTP POST request to Composio
async fn composio_post(api_key: &str, path: &str, body: &impl Serialize) -> Result<Value, String> {
    let client = crate::db::turso::create_shared_http_client();
    let url = format!("https://backend.composio.dev/api/v3{}", path); // Note: proxy uses v3.1 in docs, we'll handle that in path

    let res = client
        .post(&url)
        .header("x-api-key", api_key)
        .json(body)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !res.status().is_success() {
        let status = res.status();
        let err = res.text().await.unwrap_or_default();
        return Err(format!("Composio API error ({}): {}", status, err));
    }

    let json: Value = res.json().await.map_err(|e| e.to_string())?;
    Ok(json)
}

/// Normalize user/UI toolkit names to canonical Composio toolkit slugs.
fn normalize_composio_toolkit(slug: &str) -> String {
    match slug.trim().to_lowercase().as_str() {
        "google_calendar" | "google-calendar" | "calendar" => "googlecalendar".to_string(),
        "googlebusiness"
        | "google_business"
        | "google-business"
        | "google_business_profile"
        | "google-business-profile"
        | "googlemybusiness"
        | "google_my_business"
        | "gbp" => "google_business_profile".to_string(),
        "whatsapp_business" | "whatsapp-business" => "whatsapp".to_string(),
        other => other.to_string(),
    }
}

fn toolkit_display_name(slug: &str) -> &str {
    match slug {
        "gmail" => "Gmail",
        "outlook" => "Outlook",
        "googlecalendar" => "Google Calendar",
        "google_business_profile" => "Google Business Profile",
        "whatsapp" => "WhatsApp",
        "twitter" => "Twitter",
        "instagram" => "Instagram",
        "facebook" => "Facebook",
        "linkedin" => "LinkedIn",
        "tiktok" => "TikTok",
        "youtube" => "YouTube",
        "pinterest" => "Pinterest",
        "threads" => "Threads",
        "reddit" => "Reddit",
        "bluesky" => "Bluesky",
        "snapchat" => "Snapchat",
        _ => slug,
    }
}

/// Resolve the Composio API key from a row in `connections`.
async fn resolve_composio_api_key(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    connection_id: &str,
) -> Result<String, String> {
    let mut rows = conn
        .query(
            "SELECT access_token, client_id, client_secret FROM connections \
             WHERE id = ?1 AND (profile_id = ?2 OR profile_id = '' OR profile_id IS NULL) LIMIT 1",
            crate::turso_params![connection_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let row = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| "Composio connection not found".to_string())?;

    let access_token: Option<String> = row.get(0).unwrap_or(None);
    let client_id: Option<String> = row.get(1).unwrap_or(None);
    let client_secret: Option<String> = row.get(2).unwrap_or(None);

    access_token
        .or(client_id)
        .or(client_secret)
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "Composio connection is missing an API key".to_string())
}

/// Resolve a synced child connection (e.g. Gmail/Outlook via Composio) into the
/// parent Composio API key + connected_account_id + composio user_id.
pub async fn resolve_composio_child_credentials(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    connection_id: &str,
) -> Result<ComposioChildCredentials, String> {
    let mut rows = conn
        .query(
            "SELECT service, provider, parent_id, external_account_id, external_user_id, email, label, extra \
             FROM connections \
             WHERE id = ?1 AND (profile_id = ?2 OR profile_id = '' OR profile_id IS NULL) LIMIT 1",
            crate::turso_params![connection_id.to_string(), profile_id.to_string()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let row = rows
        .next()
        .await
        .map_err(|e| e.to_string())?
        .ok_or_else(|| format!("Connection '{connection_id}' not found"))?;

    let service: String = row.get(0).unwrap_or_default();
    let provider: Option<String> = row.get(1).unwrap_or(None);
    let parent_id: Option<String> = row.get(2).unwrap_or(None);
    let ext_acc_id: Option<String> = row.get(3).unwrap_or(None);
    let ext_user_id: Option<String> = row.get(4).unwrap_or(None);
    let email: Option<String> = row.get(5).unwrap_or(None);
    let label: Option<String> = row.get(6).unwrap_or(None);
    let extra_str: String = row.get(7).unwrap_or_else(|_| "{}".to_string());
    let extra: Value = serde_json::from_str(&extra_str).unwrap_or(Value::Null);

    let is_composio = provider
        .as_deref()
        .map(|p| p.eq_ignore_ascii_case("composio"))
        .unwrap_or(false)
        || extra.get("via").and_then(|v| v.as_str()) == Some("composio");

    if !is_composio {
        return Err(format!("Connection '{connection_id}' is not a Composio connection"));
    }

    let resolved_parent_id = parent_id
        .filter(|s| !s.trim().is_empty())
        .or_else(|| non_empty_str(extra.get("parent_id")))
        .or_else(|| non_empty_str(extra.get("composio_connection_id")))
        .ok_or_else(|| "Composio child connection is missing parent_id".to_string())?;

    let connected_account_id = ext_acc_id
        .filter(|s| !s.trim().is_empty())
        .or_else(|| non_empty_str(extra.get("connected_account_id")))
        .ok_or_else(|| "Composio child connection is missing external_account_id".to_string())?;

    let composio_user_id = ext_user_id
        .filter(|s| !s.trim().is_empty())
        .or_else(|| non_empty_str(extra.get("composio_user_id")));

    let display_name = non_empty_str(extra.get("display_name")).or(label);
    let api_key = resolve_composio_api_key(conn, profile_id, &resolved_parent_id).await?;

    Ok(ComposioChildCredentials {
        api_key,
        connected_account_id,
        composio_user_id,
        service: normalize_composio_toolkit(&service),
        email,
        display_name,
    })
}

fn extract_proxy_error(res: &Value, data: &Value) -> Option<String> {
    if res.get("successful").and_then(|v| v.as_bool()) == Some(false) {
        let msg = res
            .get("error")
            .and_then(|v| v.as_str().map(str::to_string).or_else(|| Some(v.to_string())))
            .filter(|s| !s.trim().is_empty() && s != "null")
            .or_else(|| data.pointer("/error/message").and_then(|v| v.as_str()).map(str::to_string))
            .unwrap_or_else(|| data.to_string());
        return Some(format!("Composio upstream error: {msg}"));
    }
    if let Some(err_val) = res
        .get("error")
        .filter(|v| !v.is_null() && v.as_str() != Some(""))
    {
        return Some(format!("Composio proxy error: {err_val}"));
    }
    if let Some(err_obj) = data
        .get("error")
        .filter(|v| !v.is_null() && v.as_str() != Some(""))
    {
        let detail = err_obj
            .get("message")
            .and_then(|v| v.as_str())
            .map(str::to_string)
            .unwrap_or_else(|| err_obj.to_string());
        return Some(format!("Upstream API error: {detail}"));
    }
    if let Some(status) = res
        .get("statusCode")
        .or_else(|| res.get("status"))
        .and_then(|v| v.as_i64())
    {
        if status >= 400 {
            return Some(format!("Upstream HTTP {status}: {data}"));
        }
    }
    None
}

/// Execute an authenticated upstream HTTP call through Composio's v3.1 proxy.
pub async fn composio_proxy_request(
    api_key: &str,
    connected_account_id: &str,
    user_id: Option<&str>,
    endpoint: &str,
    method: &str,
    body: Option<Value>,
) -> Result<Value, String> {
    let req = ComposioProxyReq {
        connected_account_id: connected_account_id.to_string(),
        user_id: user_id.map(|s| s.to_string()),
        endpoint: endpoint.to_string(),
        method: method.to_string(),
        body,
    };
    let res = composio_post(api_key, ".1/tools/execute/proxy", &req).await?;
    let data = parse_proxy_data(&res);
    if let Some(err) = extract_proxy_error(&res, &data) {
        return Err(err);
    }
    Ok(data)
}

#[cfg(test)]
mod proxy_error_tests {
    use super::extract_proxy_error;
    use serde_json::json;

    #[test]
    fn test_extract_proxy_error_detects_wrapped_upstream_failures() {
        let gmail_400 = json!({
            "successful": true,
            "data": { "error": { "code": 400, "message": "Invalid threadId value" } }
        });
        assert!(extract_proxy_error(&gmail_400, gmail_400.get("data").unwrap())
            .unwrap()
            .contains("Invalid threadId value"));

        let comp_fail = json!({ "successful": false, "error": "Insufficient scope" });
        assert!(extract_proxy_error(&comp_fail, &json!(null))
            .unwrap()
            .contains("Insufficient scope"));

        let ok = json!({ "successful": true, "data": { "id": "193a", "labelIds": ["SENT"] } });
        assert!(extract_proxy_error(&ok, ok.get("data").unwrap()).is_none());
    }
}

/// Look up an enabled auth_config for `toolkit_slug`, or create a Composio-managed one.
async fn ensure_composio_auth_config(api_key: &str, toolkit_slug: &str) -> Result<String, String> {
    let list_path = format!(
        "/auth_configs?toolkit_slug={}",
        urlencoding::encode(toolkit_slug)
    );
    if let Ok(list_json) = composio_get(api_key, &list_path).await {
        let items = list_json
            .get("items")
            .or_else(|| list_json.get("data"))
            .and_then(|v| v.as_array());
        if let Some(arr) = items {
            let matching: Vec<&Value> = arr
                .iter()
                .filter(|item| {
                    let status_ok = item
                        .get("status")
                        .and_then(|v| v.as_str())
                        .map(|s| !s.eq_ignore_ascii_case("DISABLED"))
                        .unwrap_or(true);
                    let slug_ok = item
                        .pointer("/toolkit/slug")
                        .and_then(|v| v.as_str())
                        .map(|s| normalize_composio_toolkit(s) == toolkit_slug)
                        .unwrap_or(true);
                    status_ok && slug_ok
                })
                .collect();

            if let Some(managed) = matching
                .iter()
                .find(|item| item.get("is_composio_managed").and_then(|v| v.as_bool()) == Some(true))
                .or_else(|| matching.first())
            {
                if let Some(id) = managed.get("id").and_then(|v| v.as_str()) {
                    return Ok(id.to_string());
                }
            }
        }
    }

    let create_body = serde_json::json!({
        "toolkit": {
            "slug": toolkit_slug
        },
        "auth_config": {
            "type": "use_composio_managed_auth",
            "name": toolkit_display_name(toolkit_slug)
        }
    });

    let created = composio_post(api_key, ".1/auth_configs", &create_body).await?;
    created
        .get("id")
        .or_else(|| created.pointer("/auth_config/id"))
        .or_else(|| created.pointer("/data/id"))
        .and_then(|v| v.as_str())
        .map(|s| s.to_string())
        .ok_or_else(|| format!("Could not extract auth_config id from Composio response: {}", created))
}

/// Initiate a Composio v3.1 OAuth connect-link session for Gmail, Outlook, or Google Calendar.
#[tauri::command]
pub async fn composio_create_link(
    connection_id: String,
    toolkit_slug: String,
    callback_url: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<ComposioLinkResult, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let slug = normalize_composio_toolkit(&toolkit_slug);
    let api_key = resolve_composio_api_key(&conn, &profile_id, &connection_id).await?;
    let auth_config_id = ensure_composio_auth_config(&api_key, &slug).await?;

    let link_body = serde_json::json!({
        "auth_config_id": auth_config_id,
        "user_id": profile_id,
        "callback_url": callback_url.unwrap_or_else(|| "businesskit://oauth-callback".to_string())
    });

    let res = composio_post(&api_key, ".1/connected_accounts/link", &link_body).await?;
    let redirect_url = res
        .get("redirect_url")
        .or_else(|| res.get("url"))
        .and_then(|v| v.as_str())
        .map(|s| s.to_string())
        .ok_or_else(|| format!("Could not extract redirect_url from Composio response: {}", res))?;

    let connected_account_id = non_empty_str(res.get("connected_account_id"));
    Ok(ComposioLinkResult {
        redirect_url,
        connected_account_id,
    })
}

fn non_empty_str(v: Option<&Value>) -> Option<String> {
    v.and_then(|x| x.as_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
}

fn parse_proxy_data(proxy_res: &Value) -> Value {
    match proxy_res.get("data") {
        Some(Value::String(s)) => serde_json::from_str(s).unwrap_or(Value::Null),
        Some(v) => v.clone(),
        None => Value::Null,
    }
}

/// Fetch email / display name from the upstream provider via Composio proxy when redacted in account metadata.
async fn fetch_composio_account_identity(
    api_key: &str,
    slug: &str,
    acc_id: &str,
    composio_user_id: Option<&str>,
    acc: &Value,
) -> (Option<String>, Option<String>) {
    let mut email = non_empty_str(acc.pointer("/state/val/email"))
        .or_else(|| non_empty_str(acc.pointer("/state/val/emailAddress")))
        .or_else(|| non_empty_str(acc.pointer("/state/val/mail")))
        .or_else(|| non_empty_str(acc.pointer("/state/val/userPrincipalName")))
        .or_else(|| non_empty_str(acc.pointer("/data/email")));

    let mut display_name = non_empty_str(acc.pointer("/state/val/displayName"))
        .or_else(|| non_empty_str(acc.pointer("/state/val/name")))
        .or_else(|| non_empty_str(acc.get("alias")));

    if email.is_some() {
        return (email, display_name);
    }

    let endpoint = match slug {
        "gmail" => Some("https://gmail.googleapis.com/gmail/v1/users/me/profile"),
        "outlook" => Some("https://graph.microsoft.com/v1.0/me"),
        "googlecalendar" => Some("https://www.googleapis.com/calendar/v3/users/me/calendarList/primary"),
        _ => None,
    };

    if let Some(ep) = endpoint {
        let req = ComposioProxyReq {
            connected_account_id: acc_id.to_string(),
            user_id: composio_user_id.map(|s| s.to_string()),
            endpoint: ep.to_string(),
            method: "GET".to_string(),
            body: None,
        };
        if let Ok(proxy_res) = composio_post(api_key, ".1/tools/execute/proxy", &req).await {
            let data = parse_proxy_data(&proxy_res);
            match slug {
                "gmail" => {
                    email = non_empty_str(data.get("emailAddress")).or(email);
                }
                "outlook" => {
                    email = non_empty_str(data.get("mail"))
                        .or_else(|| non_empty_str(data.get("userPrincipalName")))
                        .or(email);
                    display_name = non_empty_str(data.get("displayName")).or(display_name);
                }
                "googlecalendar" => {
                    if let Some(cal_id) = non_empty_str(data.get("id")) {
                        if cal_id.contains('@') {
                            email = Some(cal_id);
                        }
                    }
                    display_name = non_empty_str(data.get("summary")).or(display_name);
                }
                _ => {}
            }
        }
    }

    (email, display_name)
}

/// Sync active Composio connected accounts (Gmail, Outlook, Google Calendar) into the `connections` table.
#[tauri::command]
pub async fn composio_sync_connections(
    connection_id: String,
    toolkits: Option<Vec<String>>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<ComposioSyncResult, String> {
    state.require_license_for_window(window.label()).await?;
    let profile_id = state.require_profile_for_window(window.label()).await?;
    let db = state.require_user_db_for_window(window.label()).await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let api_key = resolve_composio_api_key(&conn, &profile_id, &connection_id).await?;

    let target_toolkits: Vec<String> = toolkits
        .unwrap_or_else(|| {
            vec![
                "gmail".to_string(),
                "outlook".to_string(),
                "googlecalendar".to_string(),
            ]
        })
        .into_iter()
        .map(|s| normalize_composio_toolkit(&s))
        .collect();

    // Fetch up to 10 pages of connected accounts from Composio
    let mut all_accounts: Vec<Value> = Vec::new();
    let mut cursor: Option<String> = None;
    for _ in 0..10 {
        let path = match &cursor {
            Some(c) => format!("/connected_accounts?limit=100&cursor={}", urlencoding::encode(c)),
            None => "/connected_accounts?limit=100".to_string(),
        };
        let body = composio_get(&api_key, &path).await?;
        let page_items = body
            .get("items")
            .or_else(|| body.get("data"))
            .or_else(|| body.get("connectedAccounts"))
            .and_then(|v| v.as_array())
            .cloned()
            .or_else(|| body.as_array().cloned())
            .unwrap_or_default();

        let page_len = page_items.len();
        all_accounts.extend(page_items);

        let next = non_empty_str(body.get("next_cursor"));
        if next.is_none() || page_len == 0 {
            break;
        }
        cursor = next;
    }

    let total_fetched = all_accounts.len();
    let mut synced = 0usize;
    let mut skipped = 0usize;
    let mut accounts_out = Vec::new();
    let mut errors = Vec::new();
    let now_ts = Utc::now().timestamp();

    // Remove any ephemeral Composio Playground (`pg-test-*`) rows previously synced by mistake
    let _ = conn
        .execute(
            "DELETE FROM connections \
             WHERE profile_id = ?1 AND provider = 'composio' \
               AND (external_user_id LIKE 'pg-test-%' OR extra LIKE '%\"composio_user_id\":\"pg-test-%')",
            crate::turso_params![profile_id.clone()],
        )
        .await;

    // Fetch parent connection name so multiple Composio accounts disambiguate cleanly
    let parent_name: Option<String> = match conn
        .query(
            "SELECT name FROM connections WHERE id = ?1 AND (profile_id = ?2 OR profile_id = '' OR profile_id IS NULL) LIMIT 1",
            crate::turso_params![connection_id.clone(), profile_id.clone()],
        )
        .await
    {
        Ok(mut r) => r.next().await.ok().flatten().and_then(|row| row.get::<String>(0).ok()),
        Err(_) => None,
    };

    struct CandidateAccount {
        slug: String,
        acc_id: String,
        auth_config_id: Option<String>,
        composio_user_id: Option<String>,
        alias: Option<String>,
        email: Option<String>,
        display_name: Option<String>,
        status: String,
        updated_at_str: String,
    }

    let mut candidates: Vec<CandidateAccount> = Vec::new();

    for acc in all_accounts {
        let status = acc.get("status").and_then(|v| v.as_str()).unwrap_or("ACTIVE");
        if !status.eq_ignore_ascii_case("ACTIVE") {
            skipped += 1;
            continue;
        }

        let raw_slug = acc
            .pointer("/toolkit/slug")
            .or_else(|| acc.get("appName"))
            .or_else(|| acc.get("appUniqueId"))
            .and_then(|v| v.as_str())
            .unwrap_or("");
        let slug = normalize_composio_toolkit(raw_slug);
        if slug.is_empty() || !target_toolkits.contains(&slug) {
            skipped += 1;
            continue;
        }

        let acc_id = match non_empty_str(acc.get("id")).or_else(|| non_empty_str(acc.get("nanoid"))) {
            Some(id) => id,
            None => {
                skipped += 1;
                continue;
            }
        };

        let composio_user_id = non_empty_str(acc.get("user_id"))
            .or_else(|| non_empty_str(acc.get("entity_id")));

        // Skip Composio Playground ephemeral test connections (`pg-test-*`)
        if composio_user_id
            .as_deref()
            .map(|u| u.starts_with("pg-test-"))
            .unwrap_or(false)
        {
            skipped += 1;
            continue;
        }

        let auth_config_id = non_empty_str(acc.pointer("/auth_config/id"))
            .or_else(|| non_empty_str(acc.pointer("/authConfig/id")));
        let alias = non_empty_str(acc.get("alias"));
        let updated_at_str = non_empty_str(acc.get("updated_at"))
            .or_else(|| non_empty_str(acc.get("created_at")))
            .unwrap_or_default();

        let (email, display_name) = fetch_composio_account_identity(
            &api_key,
            &slug,
            &acc_id,
            composio_user_id.as_deref(),
            &acc,
        )
        .await;

        candidates.push(CandidateAccount {
            slug,
            acc_id,
            auth_config_id,
            composio_user_id,
            alias,
            email,
            display_name,
            status: status.to_string(),
            updated_at_str,
        });
    }

    // Deduplicate by (slug, email_lower) within this Composio account, preferring:
    // 1) composio_user_id matching current BusinessKit profile_id
    // 2) most recent updated_at/created_at
    let mut deduped: Vec<CandidateAccount> = Vec::new();
    for cand in candidates {
        if let Some(ref em) = cand.email {
            let em_lower = em.to_lowercase();
            if let Some(pos) = deduped.iter().position(|existing| {
                existing.slug == cand.slug
                    && existing.email.as_deref().map(|e| e.to_lowercase()) == Some(em_lower.clone())
            }) {
                let cand_is_profile = cand.composio_user_id.as_deref() == Some(profile_id.as_str());
                let existing_is_profile =
                    deduped[pos].composio_user_id.as_deref() == Some(profile_id.as_str());
                let replace = (cand_is_profile && !existing_is_profile)
                    || (cand_is_profile == existing_is_profile
                        && cand.updated_at_str > deduped[pos].updated_at_str);
                if replace {
                    deduped[pos] = cand;
                }
                skipped += 1;
                continue;
            }
        }
        deduped.push(cand);
    }

    for cand in deduped {
        let slug = cand.slug;
        let acc_id = cand.acc_id;
        let auth_config_id = cand.auth_config_id;
        let composio_user_id = cand.composio_user_id;
        let alias = cand.alias;
        let email = cand.email;
        let display_name = cand.display_name;

        let extra_json = serde_json::json!({
            "via": "composio",
            "parent_id": connection_id,
            "composio_connection_id": connection_id,
            "connected_account_id": acc_id,
            "composio_user_id": composio_user_id,
            "auth_config_id": auth_config_id,
            "toolkit_slug": slug,
            "display_name": display_name,
            "alias": alias,
            "status": cand.status,
        })
        .to_string();

        let label = email
            .clone()
            .or_else(|| display_name.clone())
            .or_else(|| alias.clone())
            .or_else(|| Some(format!("Composio · {}", toolkit_display_name(&slug))));
        let username = email
            .clone()
            .or_else(|| alias.clone())
            .or_else(|| composio_user_id.clone());

        // Match existing row scoped to this parent_id (or legacy rows without parent_id):
        // 1) exact external_account_id / legacy external_profile_id match
        // 2) same (parent_id, service, email) match (so re-linking same email updates cleanly)
        let mut existing_id: Option<String> = match conn
            .query(
                "SELECT id FROM connections \
                 WHERE profile_id = ?1 AND provider = 'composio' AND service = ?2 \
                   AND (parent_id = ?3 OR parent_id IS NULL) \
                   AND (external_account_id = ?4 OR external_profile_id = ?4) \
                 LIMIT 1",
                crate::turso_params![
                    profile_id.clone(),
                    slug.clone(),
                    connection_id.clone(),
                    acc_id.clone()
                ],
            )
            .await
        {
            Ok(mut rows) => rows.next().await.ok().flatten().and_then(|r| r.get::<String>(0).ok()),
            Err(e) => {
                errors.push(format!("{slug} ({acc_id}): {e}"));
                continue;
            }
        };

        if existing_id.is_none() {
            if let Some(ref em) = email {
                if let Ok(mut rows) = conn
                    .query(
                        "SELECT id FROM connections \
                         WHERE profile_id = ?1 AND provider = 'composio' AND service = ?2 \
                           AND (parent_id = ?3 OR parent_id IS NULL) \
                           AND LOWER(email) = LOWER(?4) \
                         LIMIT 1",
                        crate::turso_params![
                            profile_id.clone(),
                            slug.clone(),
                            connection_id.clone(),
                            em.clone()
                        ],
                    )
                    .await
                {
                    existing_id = rows.next().await.ok().flatten().and_then(|r| r.get::<String>(0).ok());
                }
            }
        }

        if let Some(row_id) = existing_id {
            match conn
                .execute(
                    "UPDATE connections SET \
                        parent_id = ?1, \
                        label = COALESCE(?2, label), \
                        client_id = COALESCE(?3, client_id), \
                        external_profile_id = COALESCE(?3, external_profile_id), \
                        external_account_id = ?4, \
                        external_user_id = COALESCE(?5, external_user_id), \
                        username = COALESCE(?6, username), \
                        email = COALESCE(?7, email), \
                        extra = ?8, \
                        is_active = 1, \
                        is_verified = 1, \
                        last_verified_at = ?9, \
                        last_error = NULL, \
                        updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') \
                     WHERE id = ?10 AND profile_id = ?11",
                    crate::turso_params![
                        connection_id.clone(),
                        label,
                        auth_config_id,
                        acc_id.clone(),
                        composio_user_id.clone(),
                        username,
                        email.clone(),
                        extra_json,
                        now_ts,
                        row_id.clone(),
                        profile_id.clone()
                    ],
                )
                .await
            {
                Ok(_) => {
                    synced += 1;
                    accounts_out.push(ComposioSyncedAccount {
                        connection_id: row_id,
                        parent_id: connection_id.clone(),
                        service: slug,
                        external_account_id: acc_id,
                        external_user_id: composio_user_id,
                        email,
                        display_name,
                        action: "updated".to_string(),
                    });
                }
                Err(e) => errors.push(format!("{slug} ({acc_id}): {e}")),
            }
        } else {
            let short_id = &acc_id[..acc_id.len().min(8)];
            let name_suffix = email
                .as_deref()
                .or(display_name.as_deref())
                .or(alias.as_deref())
                .unwrap_or(short_id);
            let base_name = format!("{} — {}", toolkit_display_name(&slug), name_suffix);

            // Respect UNIQUE (profile_id, name) constraint
            let name_taken = match conn
                .query(
                    "SELECT id FROM connections WHERE profile_id = ?1 AND name = ?2 LIMIT 1",
                    crate::turso_params![profile_id.clone(), base_name.clone()],
                )
                .await
            {
                Ok(mut r) => r.next().await.ok().flatten().is_some(),
                Err(_) => false,
            };

            let final_name = if name_taken {
                let disambig = parent_name
                    .as_deref()
                    .filter(|s| !s.is_empty())
                    .unwrap_or(short_id);
                let alt_name = format!("{} ({})", base_name, disambig);
                let alt_taken = match conn
                    .query(
                        "SELECT id FROM connections WHERE profile_id = ?1 AND name = ?2 LIMIT 1",
                        crate::turso_params![profile_id.clone(), alt_name.clone()],
                    )
                    .await
                {
                    Ok(mut r) => r.next().await.ok().flatten().is_some(),
                    Err(_) => false,
                };
                if alt_taken {
                    format!("{} ({})", base_name, short_id)
                } else {
                    alt_name
                }
            } else {
                base_name
            };

            // Mark first active connection for this service as primary
            let has_primary = match conn
                .query(
                    "SELECT id FROM connections WHERE profile_id = ?1 AND service = ?2 AND is_primary = 1 LIMIT 1",
                    crate::turso_params![profile_id.clone(), slug.clone()],
                )
                .await
            {
                Ok(mut r) => r.next().await.ok().flatten().is_some(),
                Err(_) => false,
            };
            let is_primary_int: i64 = if has_primary { 0 } else { 1 };

            let new_id = Uuid::new_v4().to_string();
            match conn
                .execute(
                    "INSERT INTO connections ( \
                        id, profile_id, parent_id, name, label, service, client_id, \
                        external_profile_id, external_account_id, external_user_id, is_primary, \
                        username, provider, email, extra, is_active, is_verified, last_verified_at, \
                        created_at, updated_at \
                     ) VALUES ( \
                        ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, 'composio', ?13, ?14, \
                        1, 1, ?15, strftime('%Y-%m-%dT%H:%M:%SZ','now'), strftime('%Y-%m-%dT%H:%M:%SZ','now') \
                     )",
                    crate::turso_params![
                        new_id.clone(),
                        profile_id.clone(),
                        connection_id.clone(),
                        final_name,
                        label,
                        slug.clone(),
                        auth_config_id.clone(),
                        auth_config_id,
                        acc_id.clone(),
                        composio_user_id.clone(),
                        is_primary_int,
                        username,
                        email.clone(),
                        extra_json,
                        now_ts
                    ],
                )
                .await
            {
                Ok(_) => {
                    synced += 1;
                    accounts_out.push(ComposioSyncedAccount {
                        connection_id: new_id,
                        parent_id: connection_id.clone(),
                        service: slug,
                        external_account_id: acc_id,
                        external_user_id: composio_user_id,
                        email,
                        display_name,
                        action: "created".to_string(),
                    });
                }
                Err(e) => errors.push(format!("{slug} ({acc_id}): {e}")),
            }
        }
    }

    Ok(ComposioSyncResult {
        total_fetched,
        synced,
        skipped,
        accounts: accounts_out,
        errors,
    })
}

/// Main orchestration for publishing to Instagram via Composio
pub async fn publish_social_post_composio_instagram(
    api_key: &str,
    connected_account_id: &str,
    content: &str,
    image_url: Option<&str>,
) -> Result<(String, String), String> {
    let image = image_url.ok_or_else(|| "Instagram posts require media content".to_string())?;

    // Step 1: Fetch the Instagram User ID (ig_user_id) via Proxy
    let me_req = ComposioProxyReq {
        connected_account_id: connected_account_id.to_string(),
        user_id: None,
        endpoint: "https://graph.instagram.com/v21.0/me?fields=id,username".to_string(),
        method: "GET".to_string(),
        body: None,
    };

    let me_res = composio_post(api_key, ".1/tools/execute/proxy", &me_req).await?;
    let ig_user_id = me_res
        .pointer("/data/id")
        .and_then(|v| v.as_str())
        .ok_or_else(|| {
            format!(
                "Failed to parse ig_user_id from Composio response: {}",
                me_res
            )
        })?;

    // Step 2: Create Media Container using Native Tool
    let container_req = ComposioToolReq {
        connected_account_id: connected_account_id.to_string(),
        arguments: serde_json::json!({
            "ig_user_id": ig_user_id,
            "image_url": image,
            "caption": content
        }),
    };

    let container_res = composio_post(
        api_key,
        "/tools/execute/INSTAGRAM_CREATE_MEDIA_CONTAINER",
        &container_req,
    )
    .await?;
    let creation_id = container_res
        .pointer("/data/id")
        .and_then(|v| v.as_str())
        .ok_or_else(|| {
            format!(
                "Failed to parse creation_id from Composio response: {}",
                container_res
            )
        })?;

    // Step 3: Publish Media Container via Proxy
    // Note: creation_id MUST be passed as a query param in the endpoint URL
    let publish_endpoint = format!(
        "https://graph.instagram.com/v21.0/{}/media_publish?creation_id={}",
        ig_user_id, creation_id
    );
    let publish_req = ComposioProxyReq {
        connected_account_id: connected_account_id.to_string(),
        user_id: None,
        endpoint: publish_endpoint,
        method: "POST".to_string(),
        body: None,
    };

    let publish_res = composio_post(api_key, ".1/tools/execute/proxy", &publish_req).await?;
    let published_post_id = publish_res
        .pointer("/data/id")
        .and_then(|v| v.as_str())
        .ok_or_else(|| {
            format!(
                "Failed to parse published post ID from Composio response: {}",
                publish_res
            )
        })?;

    // Generate a best-guess URL based on Instagram standard if platform URL is not returned
    let platform_post_url = format!("https://www.instagram.com/p/{}/", published_post_id);

    Ok((published_post_id.to_string(), platform_post_url))
}

/// Publish a post to Twitter/X via Composio's authenticated proxy.
pub async fn publish_social_post_composio_twitter(
    api_key: &str,
    connected_account_id: &str,
    content: &str,
) -> Result<(String, String), String> {
    let req = ComposioProxyReq {
        connected_account_id: connected_account_id.to_string(),
        user_id: None,
        endpoint: "https://api.twitter.com/2/tweets".to_string(),
        method: "POST".to_string(),
        body: Some(serde_json::json!({ "text": content })),
    };

    let res = composio_post(api_key, ".1/tools/execute/proxy", &req).await?;
    let tweet_id = res
        .pointer("/data/data/id")
        .or_else(|| res.pointer("/data/id"))
        .and_then(|v| v.as_str())
        .ok_or_else(|| format!("Failed to parse tweet ID from Composio response: {}", res))?;

    Ok((
        tweet_id.to_string(),
        format!("https://x.com/i/web/status/{}", tweet_id),
    ))
}

/// Publish a post to LinkedIn via Composio's authenticated proxy.
pub async fn publish_social_post_composio_linkedin(
    api_key: &str,
    connected_account_id: &str,
    content: &str,
) -> Result<(String, String), String> {
    let me_req = ComposioProxyReq {
        connected_account_id: connected_account_id.to_string(),
        user_id: None,
        endpoint: "https://api.linkedin.com/v2/userinfo".to_string(),
        method: "GET".to_string(),
        body: None,
    };
    let me_res = composio_post(api_key, ".1/tools/execute/proxy", &me_req).await?;
    let member_id = me_res
        .pointer("/data/sub")
        .or_else(|| me_res.pointer("/data/id"))
        .and_then(|v| v.as_str())
        .ok_or_else(|| format!("Failed to parse LinkedIn member ID from Composio response: {}", me_res))?;
    let author_urn = if member_id.starts_with("urn:li:") {
        member_id.to_string()
    } else {
        format!("urn:li:person:{}", member_id)
    };

    let post_req = ComposioProxyReq {
        connected_account_id: connected_account_id.to_string(),
        user_id: None,
        endpoint: "https://api.linkedin.com/v2/ugcPosts".to_string(),
        method: "POST".to_string(),
        body: Some(serde_json::json!({
            "author": author_urn,
            "lifecycleState": "PUBLISHED",
            "specificContent": {
                "com.linkedin.ugc.ShareContent": {
                    "shareCommentary": { "text": content },
                    "shareMediaCategory": "NONE"
                }
            },
            "visibility": {
                "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC"
            }
        })),
    };

    let res = composio_post(api_key, ".1/tools/execute/proxy", &post_req).await?;
    let post_urn = res
        .pointer("/data/id")
        .or_else(|| res.pointer("/data/value/id"))
        .and_then(|v| v.as_str())
        .ok_or_else(|| format!("Failed to parse LinkedIn post URN from Composio response: {}", res))?;

    Ok((
        post_urn.to_string(),
        format!("https://www.linkedin.com/feed/update/{}/", post_urn),
    ))
}

/// Publish a Facebook Page post (or photo post) via Composio's authenticated proxy.
pub async fn publish_social_post_composio_facebook(
    api_key: &str,
    connected_account_id: &str,
    content: &str,
    image_url: Option<&str>,
) -> Result<(String, String), String> {
    let pages_req = ComposioProxyReq {
        connected_account_id: connected_account_id.to_string(),
        user_id: None,
        endpoint: "https://graph.facebook.com/v21.0/me/accounts?fields=id,name,access_token".to_string(),
        method: "GET".to_string(),
        body: None,
    };
    let pages_res = composio_post(api_key, ".1/tools/execute/proxy", &pages_req).await?;
    let first_page = pages_res
        .pointer("/data/data")
        .and_then(|v| v.as_array())
        .and_then(|arr| arr.first());

    let page_id = first_page
        .and_then(|p| p.get("id"))
        .and_then(|v| v.as_str())
        .unwrap_or("me");
    let page_token = first_page
        .and_then(|p| p.get("access_token"))
        .and_then(|v| v.as_str());

    let (endpoint, mut body_obj) = if let Some(img) = image_url.filter(|s| !s.trim().is_empty()) {
        (
            format!("https://graph.facebook.com/v21.0/{}/photos", page_id),
            serde_json::json!({ "url": img, "caption": content }),
        )
    } else {
        (
            format!("https://graph.facebook.com/v21.0/{}/feed", page_id),
            serde_json::json!({ "message": content }),
        )
    };
    if let Some(tok) = page_token {
        body_obj["access_token"] = serde_json::json!(tok);
    }

    let post_req = ComposioProxyReq {
        connected_account_id: connected_account_id.to_string(),
        user_id: None,
        endpoint,
        method: "POST".to_string(),
        body: Some(body_obj),
    };
    let post_res = composio_post(api_key, ".1/tools/execute/proxy", &post_req).await?;
    let post_id = post_res
        .pointer("/data/post_id")
        .or_else(|| post_res.pointer("/data/id"))
        .and_then(|v| v.as_str())
        .ok_or_else(|| format!("Failed to parse Facebook post ID from Composio response: {}", post_res))?;

    Ok((
        post_id.to_string(),
        format!("https://www.facebook.com/{}", post_id),
    ))
}

/// Publish a Google Business Profile local post via Composio's authenticated proxy.
pub async fn publish_social_post_composio_google_business(
    api_key: &str,
    connected_account_id: &str,
    content: &str,
    image_url: Option<&str>,
) -> Result<(String, String), String> {
    let acc_req = ComposioProxyReq {
        connected_account_id: connected_account_id.to_string(),
        user_id: None,
        endpoint: "https://mybusinessaccountmanagement.googleapis.com/v1/accounts".to_string(),
        method: "GET".to_string(),
        body: None,
    };
    let acc_res = composio_post(api_key, ".1/tools/execute/proxy", &acc_req).await?;
    let account_name = acc_res
        .pointer("/data/accounts/0/name")
        .and_then(|v| v.as_str())
        .ok_or_else(|| format!("Failed to resolve Google Business account via Composio: {}", acc_res))?;

    let loc_req = ComposioProxyReq {
        connected_account_id: connected_account_id.to_string(),
        user_id: None,
        endpoint: format!(
            "https://mybusinessbusinessinformation.googleapis.com/v1/{}/locations?readMask=name",
            account_name
        ),
        method: "GET".to_string(),
        body: None,
    };
    let loc_res = composio_post(api_key, ".1/tools/execute/proxy", &loc_req).await?;
    let loc_name = loc_res
        .pointer("/data/locations/0/name")
        .and_then(|v| v.as_str())
        .ok_or_else(|| format!("Failed to resolve Google Business location via Composio: {}", loc_res))?;

    let loc_path = if loc_name.starts_with("accounts/") {
        loc_name.to_string()
    } else {
        format!("{}/{}", account_name, loc_name)
    };

    let mut payload = serde_json::json!({
        "languageCode": "en",
        "summary": content,
        "topicType": "STANDARD"
    });
    if let Some(img) = image_url.filter(|s| !s.trim().is_empty()) {
        payload["media"] = serde_json::json!([{
            "mediaFormat": "PHOTO",
            "sourceUrl": img
        }]);
    }

    let post_req = ComposioProxyReq {
        connected_account_id: connected_account_id.to_string(),
        user_id: None,
        endpoint: format!("https://mybusiness.googleapis.com/v4/{}/localPosts", loc_path),
        method: "POST".to_string(),
        body: Some(payload),
    };
    let post_res = composio_post(api_key, ".1/tools/execute/proxy", &post_req).await?;
    let post_name = post_res
        .pointer("/data/name")
        .and_then(|v| v.as_str())
        .ok_or_else(|| format!("Failed to parse Google Business post name via Composio: {}", post_res))?;
    let search_url = post_res
        .pointer("/data/searchUrl")
        .and_then(|v| v.as_str())
        .unwrap_or("https://business.google.com/")
        .to_string();

    Ok((post_name.to_string(), search_url))
}

/// Send a WhatsApp message via Composio's Cloud API proxy (to a known phone/recipient ID).
pub async fn send_whatsapp_message_composio(
    api_key: &str,
    connected_account_id: &str,
    phone_number_id: Option<&str>,
    to_recipient: &str,
    text: &str,
) -> Result<String, String> {
    let pn_id = phone_number_id
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "WhatsApp phone_number_id is required on the Composio connection metadata to dispatch directly.".to_string())?;
    let recipient = to_recipient.trim().trim_start_matches('+');
    if recipient.is_empty() {
        return Err("WhatsApp recipient phone/ID is required.".to_string());
    }

    let msg_req = ComposioProxyReq {
        connected_account_id: connected_account_id.to_string(),
        user_id: None,
        endpoint: format!("https://graph.facebook.com/v21.0/{}/messages", pn_id),
        method: "POST".to_string(),
        body: Some(serde_json::json!({
            "messaging_product": "whatsapp",
            "to": recipient,
            "type": "text",
            "text": { "body": text }
        })),
    };
    let res = composio_post(api_key, ".1/tools/execute/proxy", &msg_req).await?;
    let msg_id = res
        .pointer("/data/messages/0/id")
        .and_then(|v| v.as_str())
        .unwrap_or("sent");
    Ok(msg_id.to_string())
}

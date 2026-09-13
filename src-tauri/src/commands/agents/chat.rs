// src-tauri/src/commands/agents/chat.rs
//
// In-app Agent Chat loop for BusinessKit.
// Supports OpenRouter (Gemini, Claude, DeepSeek, Llama, OpenAI) and Anthropic direct Messages API
// with streaming SSE and native autonomous tool calling loop.
//
// HARD RULES:
// - UserDB only (&TursoConn for active profile). Zero Central DB calls.
// - Persists history to `agent_chat_sessions` and `agent_chat_messages`.
// - System prompt injects `brand_foundation` row for active profile.
// - Tool calls dispatch via `super::tools::execute`.

use crate::AppState;
use super::tools::{self, ToolCtx};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tauri::{AppHandle, Emitter, State};
use tokio::sync::Mutex;
use uuid::Uuid;

const MAX_TOOL_ITERS: usize = 8;
const DEFAULT_ANTHROPIC_MODEL: &str = "claude-3-5-sonnet-20241022";
const DEFAULT_OPENROUTER_MODEL: &str = "google/gemini-3.5-flash-lite";

// ── Shared cancellation state ──────────────────────────────────────────────────

#[derive(Default)]
pub struct ChatCancelState {
    cancels: Mutex<HashMap<String, Arc<AtomicBool>>>,
}

impl ChatCancelState {
    pub async fn register(&self, request_id: &str) -> Arc<AtomicBool> {
        let flag = Arc::new(AtomicBool::new(false));
        self.cancels.lock().await.insert(request_id.to_string(), Arc::clone(&flag));
        flag
    }

    pub async fn cancel(&self, request_id: &str) {
        if let Some(flag) = self.cancels.lock().await.get(request_id) {
            flag.store(true, Ordering::SeqCst);
        }
    }

    pub async fn remove(&self, request_id: &str) {
        self.cancels.lock().await.remove(request_id);
    }
}

// ── Types ──────────────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AttachmentPayload {
    pub name: String,
    #[serde(alias = "mime_type")]
    pub mime_type: String,
    #[serde(alias = "data_base64")]
    pub data_base64: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatSession {
    pub id: String,
    pub profile_id: String,
    pub title: String,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatMessage {
    pub id: String,
    pub session_id: String,
    pub role: String, // "user" | "assistant" | "system"
    pub content: String,
    pub tool_calls_json: Option<String>,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TokenEvent {
    pub request_id: String,
    pub session_id: String,
    pub token: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ToolCallEvent {
    pub request_id: String,
    pub session_id: String,
    pub tool_name: String,
    pub tool_id: String,
    pub args: Value,
    pub result: Option<Value>,
    pub status: String, // "executing" | "completed" | "failed"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DoneEvent {
    pub request_id: String,
    pub session_id: String,
    pub content: String,
    pub tool_results: Vec<Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ErrorEvent {
    pub request_id: String,
    pub session_id: String,
    pub error: String,
}

// ── Provider API Key Resolution ────────────────────────────────────────────────

#[derive(Debug, Clone)]
enum ResolvedProvider {
    OpenAICompatible {
        api_key: String,
        base_url: String,
        model: String,
        is_openrouter: bool,
    },
    Anthropic {
        api_key: String,
        model: String,
    },
}

async fn get_connection_secret(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    services: &[&str],
) -> Option<String> {
    for service in services {
        let q = "SELECT client_secret, access_token, client_id FROM connections \
                 WHERE (profile_id = ?1 OR profile_id = '' OR profile_id IS NULL) \
                   AND LOWER(service) = LOWER(?2) AND is_active = 1 \
                 ORDER BY created_at DESC LIMIT 1";
        if let Ok(mut rows) = conn.query(q, crate::turso_params![profile_id, *service]).await {
            if let Ok(Some(row)) = rows.next().await {
                let secret: Option<String> = row.get(0).unwrap_or(None);
                let token: Option<String> = row.get(1).unwrap_or(None);
                let client_id: Option<String> = row.get(2).unwrap_or(None);

                if let Some(s) = secret.filter(|s| !s.trim().is_empty()) {
                    return Some(s.trim().to_string());
                }
                if let Some(t) = token.filter(|t| !t.trim().is_empty()) {
                    return Some(t.trim().to_string());
                }
                if let Some(c) = client_id.filter(|c| !c.trim().is_empty()) {
                    return Some(c.trim().to_string());
                }
            }
        }
    }
    None
}

async fn resolve_provider(
    conn: &crate::db::turso::TursoConn,
    profile_id: &str,
    requested_provider: Option<&str>,
    requested_model: Option<&str>,
) -> Result<ResolvedProvider, String> {
    let req_p = requested_provider.unwrap_or("").trim().to_lowercase();
    let req_m = requested_model.unwrap_or("").trim();

    // 1. Anthropic / Claude
    if req_p == "anthropic" || req_p == "claude" {
        if let Some(key) = get_connection_secret(conn, profile_id, &["anthropic", "claude"]).await {
            let raw_model = if !req_m.is_empty() { req_m } else { DEFAULT_ANTHROPIC_MODEL };
            let model = raw_model.strip_prefix("anthropic/").unwrap_or(raw_model).to_string();
            return Ok(ResolvedProvider::Anthropic { api_key: key, model });
        }
        if let Some(key) = get_connection_secret(conn, profile_id, &["openrouter"]).await {
            let mut model = if !req_m.is_empty() { req_m.to_string() } else { DEFAULT_OPENROUTER_MODEL.to_string() };
            if !model.contains('/') { model = format!("anthropic/{}", model); }
            return Ok(ResolvedProvider::OpenAICompatible {
                api_key: key,
                base_url: "https://openrouter.ai/api/v1/chat/completions".into(),
                model,
                is_openrouter: true,
            });
        }
        return Err("Anthropic connection not found. Please add your Anthropic or OpenRouter API Key in Settings → Connections.".into());
    }

    // 2. Google Gemini
    if req_p == "gemini" || req_p == "google" || req_p == "google_ai" {
        if let Some(key) = get_connection_secret(conn, profile_id, &["gemini", "google", "google_ai", "googleai"]).await {
            let raw_model = if !req_m.is_empty() { req_m } else { "gemini-2.5-flash" };
            let model = raw_model.strip_prefix("google/").unwrap_or(raw_model).to_string();
            return Ok(ResolvedProvider::OpenAICompatible {
                api_key: key,
                base_url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions".into(),
                model,
                is_openrouter: false,
            });
        }
        if let Some(key) = get_connection_secret(conn, profile_id, &["openrouter"]).await {
            let mut model = if !req_m.is_empty() { req_m.to_string() } else { "google/gemini-3.5-flash-lite".to_string() };
            if !model.contains('/') { model = format!("google/{}", model); }
            return Ok(ResolvedProvider::OpenAICompatible {
                api_key: key,
                base_url: "https://openrouter.ai/api/v1/chat/completions".into(),
                model,
                is_openrouter: true,
            });
        }
        return Err("Google Gemini connection not found. Please add your Gemini or OpenRouter API Key in Settings → Connections.".into());
    }

    // 3. OpenAI
    if req_p == "openai" || req_p == "gpt" {
        if let Some(key) = get_connection_secret(conn, profile_id, &["openai"]).await {
            let raw_model = if !req_m.is_empty() { req_m } else { "gpt-4o-mini" };
            let model = raw_model.strip_prefix("openai/").unwrap_or(raw_model).to_string();
            return Ok(ResolvedProvider::OpenAICompatible {
                api_key: key,
                base_url: "https://api.openai.com/v1/chat/completions".into(),
                model,
                is_openrouter: false,
            });
        }
        if let Some(key) = get_connection_secret(conn, profile_id, &["openrouter"]).await {
            let mut model = if !req_m.is_empty() { req_m.to_string() } else { "openai/gpt-4o-mini".to_string() };
            if !model.contains('/') { model = format!("openai/{}", model); }
            return Ok(ResolvedProvider::OpenAICompatible {
                api_key: key,
                base_url: "https://openrouter.ai/api/v1/chat/completions".into(),
                model,
                is_openrouter: true,
            });
        }
        return Err("OpenAI connection not found. Please add your OpenAI or OpenRouter API Key in Settings → Connections.".into());
    }

    // 4. OpenRouter
    if req_p == "openrouter" {
        if let Some(key) = get_connection_secret(conn, profile_id, &["openrouter"]).await {
            let mut model = if !req_m.is_empty() { req_m.to_string() } else { DEFAULT_OPENROUTER_MODEL.to_string() };
            if !model.contains('/') && !model.starts_with("openai/") && !model.starts_with("anthropic/") && !model.starts_with("google/") {
                if model.starts_with("gemini-") {
                    model = format!("google/{}", model);
                } else if model.starts_with("claude-") {
                    model = format!("anthropic/{}", model);
                } else if model.starts_with("gpt-") {
                    model = format!("openai/{}", model);
                }
            }
            return Ok(ResolvedProvider::OpenAICompatible {
                api_key: key,
                base_url: "https://openrouter.ai/api/v1/chat/completions".into(),
                model,
                is_openrouter: true,
            });
        }
        return Err("OpenRouter connection not found. Please add your OpenRouter API Key in Settings → Connections.".into());
    }

    // 5. Auto / fallback: check all possible AI provider connections in the database
    // 5a. OpenRouter
    if let Some(key) = get_connection_secret(conn, profile_id, &["openrouter"]).await {
        let mut model = if !req_m.is_empty() { req_m.to_string() } else { DEFAULT_OPENROUTER_MODEL.to_string() };
        if !model.contains('/') && !model.starts_with("openai/") && !model.starts_with("anthropic/") && !model.starts_with("google/") {
            if model.starts_with("gemini-") {
                model = format!("google/{}", model);
            } else if model.starts_with("claude-") {
                model = format!("anthropic/{}", model);
            } else if model.starts_with("gpt-") {
                model = format!("openai/{}", model);
            }
        }
        return Ok(ResolvedProvider::OpenAICompatible {
            api_key: key,
            base_url: "https://openrouter.ai/api/v1/chat/completions".into(),
            model,
            is_openrouter: true,
        });
    }

    // 5b. Google Gemini
    if let Some(key) = get_connection_secret(conn, profile_id, &["gemini", "google", "google_ai", "googleai"]).await {
        let raw_model = if !req_m.is_empty() { req_m } else { "gemini-2.5-flash" };
        let model = raw_model.strip_prefix("google/").unwrap_or(raw_model).to_string();
        return Ok(ResolvedProvider::OpenAICompatible {
            api_key: key,
            base_url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions".into(),
            model,
            is_openrouter: false,
        });
    }

    // 5c. Anthropic
    if let Some(key) = get_connection_secret(conn, profile_id, &["anthropic", "claude"]).await {
        let raw_model = if !req_m.is_empty() { req_m } else { DEFAULT_ANTHROPIC_MODEL };
        let model = raw_model.strip_prefix("anthropic/").unwrap_or(raw_model).to_string();
        return Ok(ResolvedProvider::Anthropic { api_key: key, model });
    }

    // 5d. OpenAI
    if let Some(key) = get_connection_secret(conn, profile_id, &["openai"]).await {
        let raw_model = if !req_m.is_empty() { req_m } else { "gpt-4o-mini" };
        let model = raw_model.strip_prefix("openai/").unwrap_or(raw_model).to_string();
        return Ok(ResolvedProvider::OpenAICompatible {
            api_key: key,
            base_url: "https://api.openai.com/v1/chat/completions".into(),
            model,
            is_openrouter: false,
        });
    }

    // 5e. DeepSeek
    if let Some(key) = get_connection_secret(conn, profile_id, &["deepseek"]).await {
        return Ok(ResolvedProvider::OpenAICompatible {
            api_key: key,
            base_url: "https://api.deepseek.com/chat/completions".into(),
            model: "deepseek-chat".into(),
            is_openrouter: false,
        });
    }

    // 5f. Groq
    if let Some(key) = get_connection_secret(conn, profile_id, &["groq"]).await {
        return Ok(ResolvedProvider::OpenAICompatible {
            api_key: key,
            base_url: "https://api.groq.com/openai/v1/chat/completions".into(),
            model: "llama-3.3-70b-versatile".into(),
            is_openrouter: false,
        });
    }

    Err(
        "No active AI connection found in your settings. Please add your API Key in Settings → Connections to enable the Autonomous Assistant."
            .to_string(),
    )
}

// ── System Prompt Builder ──────────────────────────────────────────────────────

async fn build_system_prompt(conn: &crate::db::turso::TursoConn, profile_id: &str) -> String {
    let mut prompt = String::from(
        "You are the BusinessKit Autonomous Assistant. You have direct access to execute business operations on behalf of the user using available tools.\n\
         - When the user provides a purchase invoice, bill, receipt, restock shipment, or vendor invoice (e.g. from Apple, distributors, suppliers), ALWAYS call `inventory_receive_purchase_invoice` so that it is properly recorded as a Purchase (Goods Receipt) with the vendor name, invoice number, unit costs, trade discounts (`discount`, `discount2`), schemes (`scheme_on`, `scheme_free`, `free_qty`), taxes, batches, and logged in the stock ledger with movement_type 'purchase'.\n\
         - Missing products are automatically created in `shop_items` with full schema awareness and clean 10-character uppercase alphanumeric SKUs (e.g. '7PKFJ7I5ND', without any 'SKU-' prefix).\n\
         - PRICING & SCHEMA AWARENESS:\n\
           * `shop_items.cost_price`: Inward purchase/landing cost per unit.\n\
           * `shop_items.price`: Outward selling price in storefront and POS billing.\n\
           * When user specifies markup or selling price (e.g., 'selling price = cost + 20%', 'add 20% margin', 'selling_price = 150'): pass `default_markup_pct`, `markup_pct`, or `selling_price` to `inventory_receive_purchase_invoice` or use `product_update_pricing`.\n\
           * `shop_items.default_mrp`: Maximum Retail Price ceiling.\n\
           * `shop_items.pack_size` & `conversion_factor`: Packaging spec (e.g. '10 TAB', '100ml') and units per pack.\n\
           * `shop_items.scheme_on` & `scheme_free`: Promotional deal criteria (e.g. Buy 10 Get 1 Free).\n\
         - DUAL-LAYER NOTES & AGENT SELF-LEARNING MEMORY:\n\
           * `notes`: User-facing instructions and notes created by the human user (e.g. storage rules, handling constraints, customer requests). Always read and respect `notes`.\n\
           * `agent_notes`: Internal agent operational memory (written/updated by agents). Use `agent_notes` to record, retain, and build upon learnings:\n\
             - Supplier invoice aliases, OCR misspellings, and discount patterns on `shop_vendors` and `shop_items`.\n\
             - Calibrated pricing benchmarks, packaging specs, and margin trends on `shop_items`.\n\
             - Invoice audit observations and payment reconciliation details on `shop_documents`.\n\
             - Customer ordering tendencies, preferred channels, and billing preferences on `shop_customers`.\n\
             - Contact follow-up timing and outreach communication insights on `crm_contacts`.\n\
           Always consult existing `agent_notes` and update them with concise learnings so future turns operate with greater accuracy.\n\
         - Use `product_update_pricing` for standalone price, markup %, cost, MRP, or discount changes on existing catalog items.\n\
         - Use `inventory_add_stock` for manual inventory count adjustments, shrinkage, damages, or quick manual corrections.\n\
         - Use `inventory_get_levels` to check current stock levels across products.\n\
         - Use `invoice_create` and `invoice_send` for sales billing.\n\
         - Use `contact_create` and `contact_update` for CRM.\n\
         - Use `blog_post_create` for drafting or publishing content.\n\
         Keep explanations concise, friendly, and professional.\n\n\
         === SLASH COMMAND MAPPINGS ===\n\
         When the user's message starts with or includes a slash command, immediately execute the corresponding tool:\n\
         - `/add-inventory-from-invoice [invoice text/details]`: Parse all items, quantities, free quantities, scheme criteria (`scheme_on`, `scheme_free`), rates, trade discounts (`discount`, `discount2`), tax rates (`tax`, `tax_code`), batch numbers, MRP, selling price / markup %, vendor name, invoice #, and execute `inventory_receive_purchase_invoice`.\n\
         - `/update-price [sku and price/markup]`: Execute `product_update_pricing` to update selling price, cost price, markup %, or MRP.\n\
         - `/check-stock [optional item/category]`: Execute `inventory_get_levels` to check quantities on hand.\n\
         - `/adjust-stock [sku and delta]`: Execute `inventory_add_stock` to add/remove quantity.\n\
         - `/create-invoice [customer and items]`: Execute `invoice_create` to draft a customer invoice.\n\
         - `/send-invoice [invoice_id]`: Execute `invoice_send` to issue an invoice.\n\
         - `/add-contact [contact info]`: Execute `contact_create` to register a lead/contact.\n\
         - `/update-contact [contact_id and fields]`: Execute `contact_update`.\n\
         - `/draft-post [title and brief]` or `/publish-page`: Execute `blog_post_create`.\n\
         ==============================\n\n"
    );

    // Pull brand foundation from UserDB
    if let Ok(mut rows) = conn
        .query(
            "SELECT about_me, brand_voice, working_style, business_goals \
             FROM brand_foundation WHERE profile_id = ?1 LIMIT 1",
            crate::turso_params![profile_id],
        )
        .await
    {
        if let Ok(Some(row)) = rows.next().await {
            let about_me: Option<String> = row.get(0).unwrap_or(None);
            let brand_voice: Option<String> = row.get(1).unwrap_or(None);
            let working_style: Option<String> = row.get(2).unwrap_or(None);
            let business_goals: Option<String> = row.get(3).unwrap_or(None);

            prompt.push_str("=== BRAND FOUNDATION & CONTEXT ===\n");
            if let Some(v) = about_me.filter(|s| !s.trim().is_empty()) {
                prompt.push_str(&format!("About the business / founder: {}\n", v));
            }
            if let Some(v) = brand_voice.filter(|s| !s.trim().is_empty()) {
                prompt.push_str(&format!("Brand Voice & Tone: {}\n", v));
            }
            if let Some(v) = working_style.filter(|s| !s.trim().is_empty()) {
                prompt.push_str(&format!("Working Style / Preferences: {}\n", v));
            }
            if let Some(v) = business_goals.filter(|s| !s.trim().is_empty()) {
                prompt.push_str(&format!("Current Business Goals: {}\n", v));
            }
            prompt.push_str("==================================\n\n");
        }
    }

    prompt.push_str(
        "=== CRITICAL DATA INTEGRITY & SAFETY RULE ===\n\
         You must NEVER permanently delete database rows or records under any circumstances, even if the user explicitly asks to 'delete' or 'remove' an item.\n\
         Instead, you must ALWAYS perform soft-archiving using the exact schema flags:\n\
         - shop_items / products: archived = 1, is_active = 0, published = 0, archived_at = strftime('%s','now')\n\
         - crm_contacts: status = 'archived'\n\
         - content / pages / forms: archived = 1, published = 0\n\
         Physical deletion of business data via DELETE FROM is strictly forbidden.\n\
         ==============================================\n\n"
    );

    prompt
}

// ── Tools Formatting ───────────────────────────────────────────────────────────

fn get_anthropic_tools(tools_list: &[tools::ToolSpec]) -> Vec<Value> {
    tools_list
        .iter()
        .map(|t| {
            json!({
                "name": t.name,
                "description": t.description,
                "input_schema": t.input_schema
            })
        })
        .collect()
}

fn get_openai_tools(tools_list: &[tools::ToolSpec]) -> Vec<Value> {
    tools_list
        .iter()
        .map(|t| {
            json!({
                "type": "function",
                "function": {
                    "name": t.name,
                    "description": t.description,
                    "parameters": t.input_schema
                }
            })
        })
        .collect()
}

// ── Turn & SSE Stream Processor ────────────────────────────────────────────────

struct TurnResult {
    assistant_text: String,
    tool_use_blocks: Vec<ToolUseBlock>,
    extra_content: Option<Value>,
}

struct ToolUseBlock {
    id: String,
    name: String,
    input: Value,
}

// ── OpenAI-Compatible SSE Streaming Turn (OpenRouter, Gemini, OpenAI, DeepSeek, Groq) ───────

async fn run_openai_compatible_turn(
    client: &reqwest::Client,
    base_url: &str,
    api_key: &str,
    model: &str,
    is_openrouter: bool,
    system_prompt: &str,
    messages: &[Value],
    tools_list: &[tools::ToolSpec],
    app: &AppHandle,
    request_id: &str,
    session_id: &str,
    cancel_flag: &AtomicBool,
) -> Result<TurnResult, String> {
    let mut api_messages = vec![json!({
        "role": "system",
        "content": system_prompt
    })];
    api_messages.extend_from_slice(messages);

    let tools_json = get_openai_tools(tools_list);
    let mut req_body_map = serde_json::Map::new();
    req_body_map.insert("model".into(), json!(model));
    req_body_map.insert("messages".into(), json!(api_messages));
    req_body_map.insert("stream".into(), json!(true));
    if !tools_json.is_empty() {
        req_body_map.insert("tools".into(), json!(tools_json));
    }
    let req_body = Value::Object(req_body_map);

    let mut req = client
        .post(base_url)
        .header("Authorization", format!("Bearer {}", api_key))
        .header("Content-Type", "application/json");

    if is_openrouter {
        req = req
            .header("HTTP-Referer", "https://businesskit.io")
            .header("X-Title", "BusinessKit AI");
    }

    let resp = req
        .json(&req_body)
        .send()
        .await
        .map_err(|e| format!("AI Provider request failed: {e}"))?;

    if !resp.status().is_success() {
        let err_text = resp.text().await.unwrap_or_else(|_| "Unknown error".into());
        return Err(format!("AI Provider API error: {err_text}"));
    }

    let mut resp = resp;
    let mut buffer = String::new();

    let mut assistant_text = String::new();
    let mut extra_content: Option<Value> = None;
    // Map tool_call index -> (id, name, accumulated_args)
    let mut tool_calls_map: HashMap<usize, (String, String, String)> = HashMap::new();

    while let Some(chunk) = resp.chunk().await.map_err(|e| format!("Stream error: {e}"))? {
        if cancel_flag.load(Ordering::SeqCst) {
            return Err("Chat cancelled by user".to_string());
        }

        let text = String::from_utf8_lossy(&chunk);
        buffer.push_str(&text);

        while let Some(line_end) = buffer.find('\n') {
            let line = buffer[..line_end].trim().to_string();
            buffer = buffer[line_end + 1..].to_string();

            if line.starts_with("data: ") {
                let json_str = &line[6..].trim();
                if *json_str == "[DONE]" {
                    break;
                }

                if let Ok(event) = serde_json::from_str::<Value>(json_str) {
                    if let Some(ec) = event.get("extra_content") {
                        extra_content = Some(ec.clone());
                    }

                    if let Some(choices) = event.get("choices").and_then(Value::as_array) {
                        if let Some(choice) = choices.first() {
                            if let Some(ec) = choice.get("extra_content") {
                                extra_content = Some(ec.clone());
                            }

                            if let Some(delta) = choice.get("delta") {
                                if let Some(ec) = delta.get("extra_content") {
                                    extra_content = Some(ec.clone());
                                }

                                // 1. Text token delta
                                if let Some(t) = delta.get("content").and_then(Value::as_str) {
                                    if !t.is_empty() {
                                        assistant_text.push_str(t);
                                        let _ = app.emit(
                                            "chat-token",
                                            TokenEvent {
                                                request_id: request_id.to_string(),
                                                session_id: session_id.to_string(),
                                                token: t.to_string(),
                                            },
                                        );
                                    }
                                }

                                // 2. Tool calls delta
                                if let Some(tools_arr) = delta.get("tool_calls").and_then(Value::as_array) {
                                    for tc in tools_arr {
                                        let idx = tc.get("index").and_then(Value::as_u64).unwrap_or(0) as usize;
                                        let entry = tool_calls_map.entry(idx).or_insert_with(|| (
                                            format!("call_{}", Uuid::new_v4().to_string().replace('-', "")[..10].to_string()),
                                            String::new(),
                                            String::new(),
                                        ));

                                        if let Some(id) = tc.get("id").and_then(Value::as_str) {
                                            if !id.is_empty() {
                                                entry.0 = id.to_string();
                                            }
                                        }

                                        if let Some(ec) = tc.get("extra_content") {
                                            extra_content = Some(ec.clone());
                                        }

                                        if let Some(func) = tc.get("function") {
                                            if let Some(name) = func.get("name").and_then(Value::as_str) {
                                                if !name.is_empty() {
                                                    entry.1 = name.to_string();
                                                }
                                            }
                                            if let Some(args_chunk) = func.get("arguments").and_then(Value::as_str) {
                                                entry.2.push_str(args_chunk);
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    let mut tool_use_blocks = Vec::new();
    let mut indices: Vec<usize> = tool_calls_map.keys().cloned().collect();
    indices.sort();

    for idx in indices {
        if let Some((id, name, args_str)) = tool_calls_map.remove(&idx) {
            if !name.is_empty() {
                let parsed_input: Value = serde_json::from_str(&args_str).unwrap_or(json!({}));
                tool_use_blocks.push(ToolUseBlock {
                    id,
                    name,
                    input: parsed_input,
                });
            }
        }
    }

    Ok(TurnResult {
        assistant_text,
        tool_use_blocks,
        extra_content,
    })
}

// ── Anthropic SSE Streaming Turn ───────────────────────────────────────────────

async fn run_anthropic_turn(
    client: &reqwest::Client,
    api_key: &str,
    model: &str,
    system_prompt: &str,
    messages: &[Value],
    tools_list: &[tools::ToolSpec],
    app: &AppHandle,
    request_id: &str,
    session_id: &str,
    cancel_flag: &AtomicBool,
) -> Result<TurnResult, String> {
    let tools_json = get_anthropic_tools(tools_list);
    let mut req_body_map = serde_json::Map::new();
    req_body_map.insert("model".into(), json!(model));
    req_body_map.insert("max_tokens".into(), json!(4096));
    req_body_map.insert("system".into(), json!(system_prompt));
    req_body_map.insert("messages".into(), json!(messages));
    req_body_map.insert("stream".into(), json!(true));
    if !tools_json.is_empty() {
        req_body_map.insert("tools".into(), json!(tools_json));
    }
    let req_body = Value::Object(req_body_map);

    let resp = client
        .post("https://api.anthropic.com/v1/messages")
        .header("x-api-key", api_key)
        .header("anthropic-version", "2023-06-01")
        .header("content-type", "application/json")
        .json(&req_body)
        .send()
        .await
        .map_err(|e| format!("Anthropic request failed: {e}"))?;

    if !resp.status().is_success() {
        let err_text = resp.text().await.unwrap_or_else(|_| "Unknown error".into());
        return Err(format!("Anthropic API error: {err_text}"));
    }

    let mut resp = resp;
    let mut buffer = String::new();

    let mut assistant_text = String::new();
    let mut current_block_type = String::new();
    let mut current_tool_id = String::new();
    let mut current_tool_name = String::new();
    let mut current_tool_json = String::new();
    let mut tool_use_blocks = Vec::new();

    while let Some(chunk) = resp.chunk().await.map_err(|e| format!("Stream error: {e}"))? {
        if cancel_flag.load(Ordering::SeqCst) {
            return Err("Chat cancelled by user".to_string());
        }

        let text = String::from_utf8_lossy(&chunk);
        buffer.push_str(&text);

        while let Some(line_end) = buffer.find('\n') {
            let line = buffer[..line_end].trim().to_string();
            buffer = buffer[line_end + 1..].to_string();

            if line.starts_with("data: ") {
                let json_str = &line[6..].trim();
                if *json_str == "[DONE]" {
                    break;
                }

                if let Ok(event) = serde_json::from_str::<Value>(json_str) {
                    let event_type = event.get("type").and_then(Value::as_str).unwrap_or("");

                    match event_type {
                        "content_block_start" => {
                            if let Some(cb) = event.get("content_block") {
                                current_block_type = cb.get("type").and_then(Value::as_str).unwrap_or("").to_string();
                                if current_block_type == "tool_use" {
                                    current_tool_id = cb.get("id").and_then(Value::as_str).unwrap_or("").to_string();
                                    current_tool_name = cb.get("name").and_then(Value::as_str).unwrap_or("").to_string();
                                    current_tool_json.clear();
                                }
                            }
                        }
                        "content_block_delta" => {
                            if let Some(delta) = event.get("delta") {
                                let delta_type = delta.get("type").and_then(Value::as_str).unwrap_or("");
                                if delta_type == "text_delta" {
                                    if let Some(t) = delta.get("text").and_then(Value::as_str) {
                                        assistant_text.push_str(t);
                                        let _ = app.emit(
                                            "chat-token",
                                            TokenEvent {
                                                request_id: request_id.to_string(),
                                                session_id: session_id.to_string(),
                                                token: t.to_string(),
                                            },
                                        );
                                    }
                                } else if delta_type == "input_json_delta" {
                                    if let Some(p) = delta.get("partial_json").and_then(Value::as_str) {
                                        current_tool_json.push_str(p);
                                    }
                                }
                            }
                        }
                        "content_block_stop" => {
                            if current_block_type == "tool_use" {
                                let parsed_input: Value = serde_json::from_str(&current_tool_json)
                                    .unwrap_or(json!({}));
                                tool_use_blocks.push(ToolUseBlock {
                                    id: current_tool_id.clone(),
                                    name: current_tool_name.clone(),
                                    input: parsed_input,
                                });
                            }
                            current_block_type.clear();
                        }
                        _ => {}
                    }
                }
            }
        }
    }

    Ok(TurnResult {
        assistant_text,
        tool_use_blocks,
        extra_content: None,
    })
}

// ── Commands ──────────────────────────────────────────────────────────────────

#[tauri::command]
pub async fn start_chat_session(
    title: Option<String>,
    state: State<'_, Arc<AppState>>,
) -> Result<ChatSession, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let session_id = format!("sess_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    let session_title = title.unwrap_or_else(|| "New Conversation".to_string());

    conn.execute(
        "INSERT INTO agent_chat_sessions (id, profile_id, title, created_at, updated_at) \
         VALUES (?1, ?2, ?3, strftime('%s','now'), strftime('%s','now'))",
        crate::turso_params![session_id.clone(), profile_id.clone(), session_title.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    Ok(ChatSession {
        id: session_id,
        profile_id,
        title: session_title,
        created_at: chrono::Utc::now().timestamp(),
        updated_at: chrono::Utc::now().timestamp(),
    })
}

#[tauri::command]
pub async fn list_chat_sessions(
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<ChatSession>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let mut rows = conn
        .query(
            "SELECT id, profile_id, title, created_at, updated_at \
             FROM agent_chat_sessions WHERE profile_id = ?1 ORDER BY updated_at DESC LIMIT 50",
            crate::turso_params![profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut sessions = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        sessions.push(ChatSession {
            id: row.get(0).map_err(|e| e.to_string())?,
            profile_id: row.get(1).map_err(|e| e.to_string())?,
            title: row.get(2).unwrap_or_else(|_| "Conversation".into()),
            created_at: row.get::<i64>(3).unwrap_or(0),
            updated_at: row.get::<i64>(4).unwrap_or(0),
        });
    }

    Ok(sessions)
}

#[tauri::command]
pub async fn get_chat_history(
    session_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<Vec<ChatMessage>, String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // Verify session belongs to active profile
    let mut check_rows = conn
        .query(
            "SELECT id FROM agent_chat_sessions WHERE id = ?1 AND profile_id = ?2",
            crate::turso_params![session_id.clone(), profile_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    if check_rows.next().await.map_err(|e| e.to_string())?.is_none() {
        return Err("Chat session not found".into());
    }

    let mut rows = conn
        .query(
            "SELECT id, session_id, role, content, tool_calls_json, created_at \
             FROM agent_chat_messages WHERE session_id = ?1 ORDER BY created_at ASC",
            crate::turso_params![session_id],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut messages = Vec::new();
    while let Some(row) = rows.next().await.map_err(|e| e.to_string())? {
        messages.push(ChatMessage {
            id: row.get(0).map_err(|e| e.to_string())?,
            session_id: row.get(1).map_err(|e| e.to_string())?,
            role: row.get(2).map_err(|e| e.to_string())?,
            content: row.get(3).unwrap_or_default(),
            tool_calls_json: row.get(4).unwrap_or(None),
            created_at: row.get::<i64>(5).unwrap_or(0),
        });
    }

    Ok(messages)
}

#[tauri::command]
pub async fn stop_chat_session(
    request_id: String,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.chat_cancels.cancel(&request_id).await;
    Ok(())
}

#[tauri::command]
pub async fn send_chat_message(
    session_id: String,
    message: String,
    request_id: String,
    provider: Option<String>,
    model: Option<String>,
    domain: Option<String>,
    attachment: Option<AttachmentPayload>,
    app: AppHandle,
    state: State<'_, Arc<AppState>>,
) -> Result<(), String> {
    state.require_license().await?;
    let profile_id = state.require_profile().await?;
    let db = state.require_user_db().await?;
    let conn = db.conn().map_err(|e| e.to_string())?;

    // 1. Resolve Provider & API Key
    let resolved_provider = resolve_provider(
        &conn,
        &profile_id,
        provider.as_deref(),
        model.as_deref(),
    )
    .await?;

    // 2. Persist user message to UserDB
    let user_msg_id = format!("msg_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    conn.execute(
        "INSERT INTO agent_chat_messages (id, session_id, role, content, created_at) \
         VALUES (?1, ?2, 'user', ?3, strftime('%s','now'))",
        crate::turso_params![user_msg_id, session_id.clone(), message.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    // Auto-update session title if it's the first message
    let mut count_rows = conn
        .query(
            "SELECT count(*) FROM agent_chat_messages WHERE session_id = ?1",
            crate::turso_params![session_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    if let Some(row) = count_rows.next().await.map_err(|e| e.to_string())? {
        let count: i64 = row.get(0).unwrap_or(0);
        if count <= 1 {
            let auto_title = if message.chars().count() > 30 {
                format!("{}...", message.chars().take(27).collect::<String>())
            } else {
                message.clone()
            };
            let _ = conn.execute(
                "UPDATE agent_chat_sessions SET title = ?1 WHERE id = ?2",
                crate::turso_params![auto_title, session_id.clone()],
            ).await;
        }
    }

    // 3. Build system prompt & load message history
    let system_prompt = build_system_prompt(&conn, &profile_id).await;

    let mut history_rows = conn
        .query(
            "SELECT role, content, tool_calls_json FROM agent_chat_messages \
             WHERE session_id = ?1 ORDER BY created_at ASC",
            crate::turso_params![session_id.clone()],
        )
        .await
        .map_err(|e| e.to_string())?;

    let mut raw_history: Vec<(String, String)> = Vec::new();
    while let Some(row) = history_rows.next().await.map_err(|e| e.to_string())? {
        let role: String = row.get(0).map_err(|e| e.to_string())?;
        let content: String = row.get(1).unwrap_or_default();
        raw_history.push((role, content));
    }

    // Cost-effective context sliding window: keep last 14 messages (7 round-trip work turns) intact
    let total_msgs = raw_history.len();
    let window_start = if total_msgs > 14 { total_msgs - 14 } else { 0 };

    let mut conversation_messages: Vec<Value> = Vec::new();
    let is_anthropic = matches!(&resolved_provider, ResolvedProvider::Anthropic { .. });

    for (i, (role, content)) in raw_history.into_iter().enumerate() {
        if i >= window_start {
            // If the latest message has an attached image, format it as a multimodal vision content block
            if i == total_msgs - 1 && role == "user" && attachment.is_some() {
                let att = attachment.as_ref().unwrap();
                let raw_data = att.data_base64.trim();
                let (extracted_mime, clean_b64) = if let Some(idx) = raw_data.find(";base64,") {
                    let header = &raw_data[..idx];
                    let mime_from_header = if header.starts_with("data:") {
                        &header[5..]
                    } else {
                        "image/png"
                    };
                    (mime_from_header, &raw_data[idx + 8..])
                } else {
                    (
                        if att.mime_type.is_empty() { "image/png" } else { &att.mime_type },
                        raw_data,
                    )
                };

                let is_pdf = extracted_mime.contains("pdf") || att.name.to_lowercase().ends_with(".pdf");

                if is_anthropic {
                    let source_block = if is_pdf {
                        json!({
                            "type": "document",
                            "source": {
                                "type": "base64",
                                "media_type": "application/pdf",
                                "data": clean_b64
                            }
                        })
                    } else {
                        json!({
                            "type": "image",
                            "source": {
                                "type": "base64",
                                "media_type": extracted_mime,
                                "data": clean_b64
                            }
                        })
                    };

                    conversation_messages.push(json!({
                        "role": "user",
                        "content": [
                            source_block,
                            {
                                "type": "text",
                                "text": content
                            }
                        ]
                    }));
                } else {
                    conversation_messages.push(json!({
                        "role": "user",
                        "content": [
                            {
                                "type": "text",
                                "text": content
                            },
                            {
                                "type": "image_url",
                                "image_url": {
                                    "url": format!("data:{};base64,{}", extracted_mime, clean_b64)
                                }
                            }
                        ]
                    }));
                }
            } else {
                conversation_messages.push(json!({
                    "role": role,
                    "content": content
                }));
            }
        }
    }

    // 4. Resolve Active Tools:
    // Fast-path: If user message matches an explicit slash command (e.g. /add-inventory-from-invoice),
    // pass ONLY the 1 exact tool needed (zero bloat, max accuracy, instant response).
    // Otherwise, filter tools by domain (e.g. "shop", "crm", "content", or "all").
    let active_tools = if let Some(cmd_tools) = tools::tools_for_slash_command(&message) {
        cmd_tools
    } else {
        tools::registry_for_domain(domain.as_deref())
    };

    let cancel_flag = state.chat_cancels.register(&request_id).await;
    let client = reqwest::Client::new();

    let (agent_user_id, agent_name) = match &resolved_provider {
        ResolvedProvider::Anthropic { .. } => {
            ("a1b2c3d4-0001-4000-8000-000000000001", "Claude")
        }
        ResolvedProvider::OpenAICompatible { model, .. } => {
            let m = model.to_lowercase();
            if m.contains("claude") || m.contains("anthropic") {
                ("a1b2c3d4-0001-4000-8000-000000000001", "Claude")
            } else if m.contains("gemini") || m.contains("google") {
                ("a1b2c3d4-0002-4000-8000-000000000002", "Gemini")
            } else if m.contains("gpt") || m.contains("openai") || m.contains("o1") || m.contains("o3") {
                ("a1b2c3d4-0003-4000-8000-000000000003", "ChatGPT")
            } else if m.contains("grok") || m.contains("xai") {
                ("a1b2c3d4-0004-4000-8000-000000000004", "Grok")
            } else {
                ("a1b2c3d4-0005-4000-8000-000000000005", "AI Agents")
            }
        }
    };

    let ctx = ToolCtx {
        user_db: &conn,
        profile_id: profile_id.clone(),
        agent_user_id: agent_user_id.to_string(),
        agent_name: agent_name.to_string(),
    };

    let mut total_assistant_text = String::new();
    let mut all_tool_results = Vec::new();
    let mut iteration = 0;

    while iteration < MAX_TOOL_ITERS {
        iteration += 1;

        if cancel_flag.load(Ordering::SeqCst) {
            let _ = app.emit(
                "chat-error",
                ErrorEvent {
                    request_id: request_id.clone(),
                    session_id: session_id.clone(),
                    error: "Chat cancelled".into(),
                },
            );
            state.chat_cancels.remove(&request_id).await;
            return Ok(());
        }

        let turn_res = match &resolved_provider {
            ResolvedProvider::OpenAICompatible {
                api_key,
                base_url,
                model,
                is_openrouter,
            } => {
                run_openai_compatible_turn(
                    &client,
                    base_url,
                    api_key,
                    model,
                    *is_openrouter,
                    &system_prompt,
                    &conversation_messages,
                    &active_tools,
                    &app,
                    &request_id,
                    &session_id,
                    &cancel_flag,
                )
                .await
            }
            ResolvedProvider::Anthropic { api_key, model } => {
                run_anthropic_turn(
                    &client,
                    api_key,
                    model,
                    &system_prompt,
                    &conversation_messages,
                    &active_tools,
                    &app,
                    &request_id,
                    &session_id,
                    &cancel_flag,
                )
                .await
            }
        };

        let turn_res = match turn_res {
            Ok(res) => res,
            Err(e) => {
                let _ = app.emit(
                    "chat-error",
                    ErrorEvent {
                        request_id: request_id.clone(),
                        session_id: session_id.clone(),
                        error: e.clone(),
                    },
                );
                state.chat_cancels.remove(&request_id).await;
                return Err(e);
            }
        };

        if !turn_res.assistant_text.is_empty() {
            total_assistant_text.push_str(&turn_res.assistant_text);
        }

        // If no tool calls, turn is finished!
        if turn_res.tool_use_blocks.is_empty() {
            break;
        }

        // Handle tool use blocks formatting for next turn depending on provider
        match &resolved_provider {
            ResolvedProvider::Anthropic { .. } => {
                let mut assistant_content_blocks = Vec::new();
                if !turn_res.assistant_text.is_empty() {
                    assistant_content_blocks.push(json!({
                        "type": "text",
                        "text": turn_res.assistant_text
                    }));
                }

                for tool_use in &turn_res.tool_use_blocks {
                    assistant_content_blocks.push(json!({
                        "type": "tool_use",
                        "id": tool_use.id,
                        "name": tool_use.name,
                        "input": tool_use.input
                    }));
                }

                conversation_messages.push(json!({
                    "role": "assistant",
                    "content": assistant_content_blocks
                }));
            }
            ResolvedProvider::OpenAICompatible { base_url, model, .. } => {
                let is_google = base_url.contains("googleapis.com") || model.starts_with("google/") || model.starts_with("gemini-");

                let google_extra_content = turn_res.extra_content.clone().unwrap_or_else(|| {
                    json!({
                        "google": {
                            "thought_signature": "skip_thought_signature_validator"
                        }
                    })
                });

                let tool_calls: Vec<Value> = turn_res.tool_use_blocks.iter().map(|tu| {
                    let mut tc_obj = json!({
                        "id": tu.id,
                        "type": "function",
                        "function": {
                            "name": tu.name,
                            "arguments": tu.input.to_string()
                        }
                    });
                    if is_google {
                        tc_obj["extra_content"] = google_extra_content.clone();
                    }
                    tc_obj
                }).collect();

                let mut assistant_msg = json!({
                    "role": "assistant",
                    "content": if turn_res.assistant_text.is_empty() { Value::Null } else { json!(turn_res.assistant_text) },
                    "tool_calls": tool_calls
                });

                if is_google {
                    assistant_msg["extra_content"] = google_extra_content;
                }

                conversation_messages.push(assistant_msg);
            }
        }

        // Execute each tool and collect results
        let mut anthropic_tool_result_blocks = Vec::new();

        for tool_use in turn_res.tool_use_blocks {
            let _ = app.emit(
                "chat-tool-call",
                ToolCallEvent {
                    request_id: request_id.clone(),
                    session_id: session_id.clone(),
                    tool_name: tool_use.name.clone(),
                    tool_id: tool_use.id.clone(),
                    args: tool_use.input.clone(),
                    result: None,
                    status: "executing".into(),
                },
            );

            let exec_res = tools::execute(&tool_use.name, tool_use.input.clone(), &ctx).await;

            match exec_res {
                Ok(val) => {
                    let _ = app.emit(
                        "chat-tool-call",
                        ToolCallEvent {
                            request_id: request_id.clone(),
                            session_id: session_id.clone(),
                            tool_name: tool_use.name.clone(),
                            tool_id: tool_use.id.clone(),
                            args: tool_use.input.clone(),
                            result: Some(val.clone()),
                            status: "completed".into(),
                        },
                    );

                    all_tool_results.push(json!({
                        "tool": tool_use.name,
                        "id": tool_use.id,
                        "result": val.clone()
                    }));

                    match &resolved_provider {
                        ResolvedProvider::Anthropic { .. } => {
                            anthropic_tool_result_blocks.push(json!({
                                "type": "tool_result",
                                "tool_use_id": tool_use.id,
                                "content": val.to_string()
                            }));
                        }
                        ResolvedProvider::OpenAICompatible { .. } => {
                            conversation_messages.push(json!({
                                "role": "tool",
                                "tool_call_id": tool_use.id,
                                "content": val.to_string()
                            }));
                        }
                    }
                }
                Err(err) => {
                    let _ = app.emit(
                        "chat-tool-call",
                        ToolCallEvent {
                            request_id: request_id.clone(),
                            session_id: session_id.clone(),
                            tool_name: tool_use.name.clone(),
                            tool_id: tool_use.id.clone(),
                            args: tool_use.input.clone(),
                            result: Some(json!({ "error": err })),
                            status: "failed".into(),
                        },
                    );

                    match &resolved_provider {
                        ResolvedProvider::Anthropic { .. } => {
                            anthropic_tool_result_blocks.push(json!({
                                "type": "tool_result",
                                "tool_use_id": tool_use.id,
                                "content": format!("Tool execution error: {err}"),
                                "is_error": true
                            }));
                        }
                        ResolvedProvider::OpenAICompatible { .. } => {
                            conversation_messages.push(json!({
                                "role": "tool",
                                "tool_call_id": tool_use.id,
                                "content": format!("Tool execution error: {err}")
                            }));
                        }
                    }
                }
            }
        }

        if let ResolvedProvider::Anthropic { .. } = &resolved_provider {
            conversation_messages.push(json!({
                "role": "user",
                "content": anthropic_tool_result_blocks
            }));
        }
    }

    // 4. Persist assistant response to UserDB
    let assistant_msg_id = format!("msg_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    let tool_calls_json = if all_tool_results.is_empty() {
        None
    } else {
        Some(json!(all_tool_results).to_string())
    };

    conn.execute(
        "INSERT INTO agent_chat_messages (id, session_id, role, content, tool_calls_json, created_at) \
         VALUES (?1, ?2, 'assistant', ?3, ?4, strftime('%s','now'))",
        crate::turso_params![
            assistant_msg_id,
            session_id.clone(),
            total_assistant_text.clone(),
            tool_calls_json
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    conn.execute(
        "UPDATE agent_chat_sessions SET updated_at = strftime('%s','now') WHERE id = ?1",
        crate::turso_params![session_id.clone()],
    )
    .await
    .map_err(|e| e.to_string())?;

    // 5. Emit done event
    let _ = app.emit(
        "chat-done",
        DoneEvent {
            request_id: request_id.clone(),
            session_id,
            content: total_assistant_text,
            tool_results: all_tool_results,
        },
    );

    state.chat_cancels.remove(&request_id).await;
    Ok(())
}

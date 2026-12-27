// src-tauri/src/commands/agents/mcp_server.rs
//
// Model Context Protocol (MCP) stdio JSON-RPC server for BusinessKit.
// Exposes the toolbelt from `super::tools::registry()` to external CLIs
// (Claude Code, OpenAI Codex) running in headless subprocess mode.
//
// Protocol: Model Context Protocol (MCP) JSON-RPC 2.0 over stdin/stdout.
// HARD RULES:
// - All logging MUST go to stderr (eprintln!), NEVER stdout (println!),
//   because stdout is reserved exclusively for JSON-RPC messages.
// - Connects ONLY to the active profile's UserDB via TursoConn. Zero Central DB access.
// - Exposes and handles both namespaced ('mcp__businesskit__*') and bare tool names.

use super::tools::{self, ToolCtx};
use crate::commands::onboarding::load_from_file_cache;
use crate::db::turso::TursoConn;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::io::{self, BufRead, Write};

fn build_mcp_tools_list(profile_locked: bool, include_bot_memory: bool) -> Vec<Value> {
    let catalog = tools::registry();
    let mut mcp_tools: Vec<Value> = catalog
        .iter()
        .map(|tool| {
            let mut schema = tool.input_schema.clone();
            if !profile_locked {
                if let Some(props) = schema.get_mut("properties").and_then(Value::as_object_mut) {
                    props.insert("profile_id".to_string(), json!({
                        "type": "string",
                        "description": "Optional organization profile ID override to execute this tool directly against a specific organization/business database."
                    }));
                }
            }
            json!({
                "name": tool.name,
                "description": tool.description,
                "inputSchema": schema
            })
        })
        .collect();

    if include_bot_memory {
        let mem_tool = tools::bot_memory_update_spec();
        mcp_tools.push(json!({
            "name": mem_tool.name,
            "description": mem_tool.description,
            "inputSchema": mem_tool.input_schema
        }));
    }

    mcp_tools.push(json!({
        "name": "profile_list",
        "description": "List business/organization profiles available to this MCP session and check which one is currently active.",
        "inputSchema": {
            "type": "object",
            "properties": {}
        }
    }));

    if !profile_locked {
        mcp_tools.push(json!({
            "name": "profile_switch",
            "description": "Switch the active business/organization profile for this MCP session.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "profile_id": { "type": "string", "description": "The profile ID to switch to" }
                },
                "required": ["profile_id"]
            }
        }));
    }

    mcp_tools
}

fn resolve_target_profile_id(
    default_profile_id: &str,
    cli_profile_locked: bool,
    requested_profile_id: Option<&str>,
) -> Result<String, String> {
    let trimmed = requested_profile_id
        .map(str::trim)
        .filter(|s| !s.is_empty());
    match trimmed {
        Some(req) if cli_profile_locked && req != default_profile_id => Err(format!(
            "MCP server is locked to profile '{}'; cannot access profile '{}'",
            default_profile_id, req
        )),
        Some(req) => Ok(req.to_string()),
        None => Ok(default_profile_id.to_string()),
    }
}

fn ensure_profile_switch_allowed(
    default_profile_id: &str,
    cli_profile_locked: bool,
) -> Result<(), String> {
    if cli_profile_locked {
        return Err(format!(
            "MCP server is locked to profile '{}'; profile_switch is disabled",
            default_profile_id
        ));
    }
    Ok(())
}

pub async fn run_stdio_mcp_server(args: Vec<String>) {
    eprintln!("[MCP Server] Starting BusinessKit MCP stdio server...");

    // Extract profile_id from CLI arguments: --profile <id>
    let mut profile_id = String::new();
    let mut i = 0;
    while i < args.len() {
        if args[i] == "--profile" && i + 1 < args.len() {
            profile_id = args[i + 1].clone();
            i += 2;
        } else if args[i].starts_with("--profile=") {
            profile_id = args[i]["--profile=".len()..].to_string();
            i += 1;
        } else {
            i += 1;
        }
    }

    let cli_profile_locked = !profile_id.is_empty() && profile_id != "auto";
    let mut auto_sync_enabled = !cli_profile_locked;

    if profile_id.is_empty() || profile_id == "auto" {
        // Fallback 1: check environment variable BK_PROFILE_ID
        if let Ok(env_p) = std::env::var("BK_PROFILE_ID") {
            profile_id = env_p;
        } else if let Some(cached) = crate::license::load_cached_profile_id() {
            // Fallback 2: auto-detect active profile from desktop app storage (profile_id.txt)
            profile_id = cached;
        }
    }

    let mut last_disk_profile = profile_id.clone();

    eprintln!("[MCP Server] Initialized for profile: {} (locked: {})", if profile_id.is_empty() { "<unspecified>" } else { &profile_id }, cli_profile_locked);

    // Multi-profile UserDB connection pool
    let mut conn_pool: HashMap<String, TursoConn> = HashMap::new();

    // Connect initial UserDB if profile_id is provided
    if !profile_id.is_empty() {
        match load_from_file_cache(&profile_id) {
            Ok((url, token)) => {
                let normalized = crate::db::turso::normalize_turso_url(&url);
                eprintln!("[MCP Server] Connected to UserDB at {}", normalized);
                conn_pool.insert(profile_id.clone(), TursoConn::new(&normalized, &token));
            }
            Err(e) => {
                eprintln!("[MCP Server] Warning: Could not load credentials for profile {}: {}", profile_id, e);
            }
        }
    }

    let stdin = io::stdin();
    let mut stdout = io::stdout();
    let reader = stdin.lock();

    for line_res in reader.lines() {
        let line = match line_res {
            Ok(l) => l,
            Err(e) => {
                eprintln!("[MCP Server] Error reading stdin: {}", e);
                break;
            }
        };

        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }

        let parsed: Value = match serde_json::from_str(trimmed) {
            Ok(v) => v,
            Err(e) => {
                eprintln!("[MCP Server] Invalid JSON-RPC input: {} (line: {})", e, trimmed);
                let err_resp = json!({
                    "jsonrpc": "2.0",
                    "id": Value::Null,
                    "error": {
                        "code": -32700,
                        "message": "Parse error"
                    }
                });
                let _ = writeln!(stdout, "{}", err_resp);
                let _ = stdout.flush();
                continue;
            }
        };

        let id = parsed.get("id").cloned();
        let method = parsed.get("method").and_then(Value::as_str).unwrap_or("");
        let params = parsed.get("params").cloned().unwrap_or(json!({}));

        eprintln!("[MCP Server] Received method: {} (id: {:?})", method, id);

        match method {
            "initialize" => {
                let resp = json!({
                    "jsonrpc": "2.0",
                    "id": id.unwrap_or(json!(1)),
                    "result": {
                        "protocolVersion": "2024-11-05",
                        "capabilities": {
                            "tools": {
                                "listChanged": false
                            }
                        },
                        "serverInfo": {
                            "name": "businesskit",
                            "version": "0.0.32"
                        }
                    }
                });
                let _ = writeln!(stdout, "{}", resp);
                let _ = stdout.flush();
            }

            "notifications/initialized" | "initialized" => {
                // Client acknowledgment notification — no response needed
                eprintln!("[MCP Server] Client handshake complete.");
            }

            "ping" => {
                let resp = json!({
                    "jsonrpc": "2.0",
                    "id": id.unwrap_or(json!(1)),
                    "result": {}
                });
                let _ = writeln!(stdout, "{}", resp);
                let _ = stdout.flush();
            }

            "tools/list" => {
                let include_bot_memory = std::env::var("BIZKIT_BOT_ID")
                    .ok()
                    .map(|s| !s.trim().is_empty())
                    .unwrap_or(false);
                let mcp_tools = build_mcp_tools_list(cli_profile_locked, include_bot_memory);

                let resp = json!({
                    "jsonrpc": "2.0",
                    "id": id.unwrap_or(json!(1)),
                    "result": {
                        "tools": mcp_tools
                    }
                });
                let _ = writeln!(stdout, "{}", resp);
                let _ = stdout.flush();
            }

            "tools/call" => {
                let raw_name = params.get("name").and_then(Value::as_str).unwrap_or("");
                let mut arguments = params.get("arguments").cloned().unwrap_or(json!({}));

                // Auto-sync active profile only when NOT hard-locked by --profile <id>
                if auto_sync_enabled {
                    if let Some(cached) = crate::license::load_cached_profile_id() {
                        if cached != last_disk_profile && !cached.is_empty() {
                            last_disk_profile = cached.clone();
                            if !conn_pool.contains_key(&cached) {
                                if let Ok((url, token)) = load_from_file_cache(&cached) {
                                    let normalized = crate::db::turso::normalize_turso_url(&url);
                                    eprintln!("[MCP Server] Desktop app switched active profile -> {}. Reconnecting UserDB.", cached);
                                    conn_pool.insert(cached.clone(), TursoConn::new(&normalized, &token));
                                    profile_id = cached;
                                }
                            } else {
                                profile_id = cached;
                            }
                        }
                    }
                }

                // Normalize name: strip any MCP prefixes if passed by client
                let clean_name = raw_name
                    .strip_prefix("mcp__businesskit__")
                    .or_else(|| raw_name.strip_prefix("businesskit__"))
                    .or_else(|| raw_name.strip_prefix("mcp__"))
                    .unwrap_or(raw_name);

                eprintln!("[MCP Server] Executing tool: {} (raw: {})", clean_name, raw_name);

                // Built-in profile tools
                if clean_name == "profile_list" {
                    let mut profiles = Vec::new();
                    if cli_profile_locked {
                        if !profile_id.is_empty() {
                            profiles.push(profile_id.clone());
                        }
                    } else {
                        for dir in crate::commands::onboarding::get_cred_cache_dirs() {
                            if let Ok(entries) = std::fs::read_dir(&dir) {
                                for entry in entries.flatten() {
                                    let fname = entry.file_name().to_string_lossy().to_string();
                                    if fname.starts_with("userdb_") && fname.ends_with(".dat") {
                                        let pid = fname.trim_start_matches("userdb_").trim_end_matches(".dat").to_string();
                                        if !profiles.contains(&pid) {
                                            profiles.push(pid);
                                        }
                                    }
                                }
                            }
                        }
                    }
                    let result_payload = json!({
                        "active_profile": profile_id,
                        "available_profiles": profiles,
                        "total": profiles.len()
                    });
                    let resp = json!({
                        "jsonrpc": "2.0",
                        "id": id.unwrap_or(json!(1)),
                        "result": {
                            "content": [
                                {
                                    "type": "text",
                                    "text": serde_json::to_string_pretty(&result_payload).unwrap_or_else(|_| "{}".to_string())
                                }
                            ],
                            "isError": false
                        }
                    });
                    let _ = writeln!(stdout, "{}", resp);
                    let _ = stdout.flush();
                    continue;
                }

                if clean_name == "profile_switch" {
                    if let Err(msg) = ensure_profile_switch_allowed(&profile_id, cli_profile_locked) {
                        let resp = json!({
                            "jsonrpc": "2.0",
                            "id": id.unwrap_or(json!(1)),
                            "result": {
                                "content": [{ "type": "text", "text": msg }],
                                "isError": true
                            }
                        });
                        let _ = writeln!(stdout, "{}", resp);
                        let _ = stdout.flush();
                        continue;
                    }

                    let target = arguments.get("profile_id").and_then(Value::as_str).unwrap_or("").trim();
                    if target.is_empty() {
                        let resp = json!({
                            "jsonrpc": "2.0",
                            "id": id.unwrap_or(json!(1)),
                            "result": {
                                "content": [{ "type": "text", "text": "Missing required parameter: profile_id" }],
                                "isError": true
                            }
                        });
                        let _ = writeln!(stdout, "{}", resp);
                        let _ = stdout.flush();
                        continue;
                    }

                    let switch_res = if conn_pool.contains_key(target) {
                        profile_id = target.to_string();
                        auto_sync_enabled = false;
                        Ok(())
                    } else {
                        match load_from_file_cache(target) {
                            Ok((url, token)) => {
                                let normalized = crate::db::turso::normalize_turso_url(&url);
                                conn_pool.insert(target.to_string(), TursoConn::new(&normalized, &token));
                                profile_id = target.to_string();
                                auto_sync_enabled = false;
                                eprintln!("[MCP Server] Successfully switched active profile to {} ({})", target, normalized);
                                Ok(())
                            }
                            Err(e) => Err(e),
                        }
                    };

                    match switch_res {
                        Ok(()) => {
                            let resp = json!({
                                "jsonrpc": "2.0",
                                "id": id.unwrap_or(json!(1)),
                                "result": {
                                    "content": [{
                                        "type": "text",
                                        "text": format!("Successfully switched active profile to {}", target)
                                    }],
                                    "isError": false
                                }
                            });
                            let _ = writeln!(stdout, "{}", resp);
                            let _ = stdout.flush();
                            continue;
                        }
                        Err(e) => {
                            let resp = json!({
                                "jsonrpc": "2.0",
                                "id": id.unwrap_or(json!(1)),
                                "result": {
                                    "content": [{ "type": "text", "text": format!("Failed to switch profile {}: {}", target, e) }],
                                    "isError": true
                                }
                            });
                            let _ = writeln!(stdout, "{}", resp);
                            let _ = stdout.flush();
                            continue;
                        }
                    }
                }

                // Check for per-call profile_id override in arguments (rejected when locked via --profile)
                let target_profile_id = match resolve_target_profile_id(
                    &profile_id,
                    cli_profile_locked,
                    arguments.get("profile_id").and_then(Value::as_str),
                ) {
                    Ok(pid) => pid,
                    Err(msg) => {
                        let resp = json!({
                            "jsonrpc": "2.0",
                            "id": id.unwrap_or(json!(1)),
                            "result": {
                                "content": [{ "type": "text", "text": msg }],
                                "isError": true
                            }
                        });
                        let _ = writeln!(stdout, "{}", resp);
                        let _ = stdout.flush();
                        continue;
                    }
                };

                // Strip profile_id from arguments before forwarding to individual tools
                if let Some(obj) = arguments.as_object_mut() {
                    obj.remove("profile_id");
                }

                // Lazily connect to target profile UserDB if not yet in connection pool
                if !target_profile_id.is_empty() && !conn_pool.contains_key(&target_profile_id) {
                    match load_from_file_cache(&target_profile_id) {
                        Ok((url, token)) => {
                            let normalized = crate::db::turso::normalize_turso_url(&url);
                            eprintln!("[MCP Server] Lazily pooled UserDB connection for profile {} ({})", target_profile_id, normalized);
                            conn_pool.insert(target_profile_id.clone(), TursoConn::new(&normalized, &token));
                        }
                        Err(e) => {
                            eprintln!("[MCP Server] Warning: Could not load credentials for profile {}: {}", target_profile_id, e);
                        }
                    }
                }

                let target_conn = conn_pool.get(&target_profile_id);

                // Audit logging: business-mutating tool calls log to ~/.businesskit/profiles/{id}/mcp_audit.log
                const WRITE_TOOLS: &[&str] = &[
                    "inventory_add_stock",
                    "inventory_receive_purchase_invoice",
                    "product_update_pricing",
                    "invoice_create",
                    "invoice_send",
                    "contact_create",
                    "contact_update",
                    "blog_post_create",
                    "content_update",
                    "content_delete",
                    "content_reorder",
                    "collection_create",
                    "collection_update",
                    "collection_reorder",
                    "collection_delete",
                    "inbox_tool_send",
                    "inbox_tool_schedule_send",
                    "inbox_tool_propose_send",
                    "inbox_tool_draft_reply",
                    "inbox_tool_compose_draft",
                    "inbox_tool_create_mailbox",
                    "inbox_tool_release_held",
                    "inbox_tool_create_rule",
                    "inbox_tool_add_address_rule",
                    "inbox_tool_archive",
                    "inbox_tool_save_attachments",
                    "agent_bot_create",
                    "agent_bot_update",
                    "agent_command_create",
                    "agent_command_update",
                ];
                if WRITE_TOOLS.contains(&clean_name) && !target_profile_id.is_empty() {
                    let ts = chrono::Utc::now().to_rfc3339();
                    let args_summary = serde_json::to_string(&arguments).unwrap_or_else(|_| "{}".into());
                    let log_line = format!("[{}] {} {}\n", ts, clean_name, args_summary);
                    if let Some(home) = dirs::home_dir() {
                        let log_path = home
                            .join(".businesskit")
                            .join("profiles")
                            .join(&target_profile_id)
                            .join("mcp_audit.log");
                        use std::io::Write as _;
                        if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(&log_path) {
                            let _ = f.write_all(log_line.as_bytes());
                        }
                    }
                }

                if let Some(conn) = target_conn {
                    let ctx = ToolCtx {
                        user_db: conn,
                        profile_id: target_profile_id.clone(),
                        agent_user_id: "a1b2c3d4-0001-4000-8000-000000000001".into(),
                        agent_name: "CLI Agent".into(),
                        media_attachment_id: None,
                        media_attachment_url: None,
                    };

                    let tool_result = if clean_name == "bot_memory_update" {
                        let env_bot_id = std::env::var("BIZKIT_BOT_ID")
                            .ok()
                            .map(|s| s.trim().to_string())
                            .filter(|s| !s.is_empty());
                        let arg_bot_id = arguments
                            .get("bot_id")
                            .and_then(Value::as_str)
                            .map(|s| s.trim().to_string())
                            .filter(|s| !s.is_empty());
                        let target_bot_id = env_bot_id.or(arg_bot_id);
                        crate::commands::agents::bots::execute_bot_memory_update(
                            conn,
                            &target_profile_id,
                            target_bot_id.as_deref(),
                            &arguments,
                        )
                        .await
                    } else if clean_name == "session_summary_update" {
                        let env_bot_id = std::env::var("BIZKIT_BOT_ID")
                            .ok()
                            .map(|s| s.trim().to_string())
                            .filter(|s| !s.is_empty());
                        let env_sess_id = std::env::var("BIZKIT_SESSION_ID")
                            .ok()
                            .map(|s| s.trim().to_string())
                            .filter(|s| !s.is_empty());
                        crate::commands::agents::bots::execute_session_summary_update(
                            conn,
                            &target_profile_id,
                            env_sess_id.as_deref(),
                            env_bot_id.as_deref(),
                            &arguments,
                        )
                        .await
                    } else {
                        tools::execute(clean_name, arguments, &ctx).await
                    };

                    match tool_result {
                        Ok(tool_res) => {
                            let text_content = match &tool_res {
                                Value::String(s) => s.clone(),
                                other => serde_json::to_string_pretty(other).unwrap_or_else(|_| other.to_string()),
                            };

                            let resp = json!({
                                "jsonrpc": "2.0",
                                "id": id.unwrap_or(json!(1)),
                                "result": {
                                    "content": [
                                        {
                                            "type": "text",
                                            "text": text_content
                                        }
                                    ],
                                    "isError": false
                                }
                            });
                            let _ = writeln!(stdout, "{}", resp);
                            let _ = stdout.flush();
                        }
                        Err(err_msg) => {
                            eprintln!("[MCP Server] Tool execution error for {}: {}", clean_name, err_msg);
                            let resp = json!({
                                "jsonrpc": "2.0",
                                "id": id.unwrap_or(json!(1)),
                                "result": {
                                    "content": [
                                        {
                                            "type": "text",
                                            "text": format!("Tool execution error: {}", err_msg)
                                        }
                                    ],
                                    "isError": true
                                }
                            });
                            let _ = writeln!(stdout, "{}", resp);
                            let _ = stdout.flush();
                        }
                    }
                } else {
                    let err_msg = format!("Database not connected for profile '{}'. Ensure credentials exist.", target_profile_id);
                    eprintln!("[MCP Server] {}", err_msg);
                    let resp = json!({
                        "jsonrpc": "2.0",
                        "id": id.unwrap_or(json!(1)),
                        "result": {
                            "content": [
                                {
                                    "type": "text",
                                    "text": err_msg
                                }
                            ],
                            "isError": true
                        }
                    });
                    let _ = writeln!(stdout, "{}", resp);
                    let _ = stdout.flush();
                }
            }

            _ => {
                // If notification (no id), ignore unknown methods without error
                if let Some(id_val) = id {
                    let resp = json!({
                        "jsonrpc": "2.0",
                        "id": id_val,
                        "error": {
                            "code": -32601,
                            "message": format!("Method '{}' not found", method)
                        }
                    });
                    let _ = writeln!(stdout, "{}", resp);
                    let _ = stdout.flush();
                }
            }
        }
    }

    eprintln!("[MCP Server] Stdio stream closed. Exiting.");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_mcp_tools_list_format() {
        // Unlocked mode: exposes profile_id on every tool + profile_switch
        let unlocked = build_mcp_tools_list(false, false);
        assert_eq!(unlocked.len(), 142); // 140 registry + profile_list + profile_switch
        assert!(unlocked.iter().any(|t| t["name"] == "profile_switch"));
        assert!(unlocked.iter().any(|t| t["name"] == "profile_list"));
        for t in &unlocked {
            let name = t["name"].as_str().unwrap_or("");
            if name == "profile_list" || name == "profile_switch" {
                continue;
            }
            let props = t.pointer("/inputSchema/properties").expect("properties must exist");
            assert!(props.get("profile_id").is_some(), "unlocked mode must include profile_id for {}", name);
        }

        // Locked mode (--profile <id>): omits profile_id from all tools and omits profile_switch
        let locked = build_mcp_tools_list(true, false);
        assert_eq!(locked.len(), 141); // 140 registry + profile_list (no profile_switch)
        assert!(!locked.iter().any(|t| t["name"] == "profile_switch"));
        assert!(locked.iter().any(|t| t["name"] == "profile_list"));
        for t in &locked {
            let name = t["name"].as_str().unwrap_or("");
            assert!(
                t.pointer("/inputSchema/properties/profile_id").is_none(),
                "locked mode must omit profile_id from {}",
                name
            );
        }
    }

    #[test]
    fn test_per_call_profile_resolution() {
        let locked_profile = "profile-default-111";

        // Unlocked mode preserves override behavior
        assert_eq!(resolve_target_profile_id(locked_profile, false, None).unwrap(), locked_profile);
        assert_eq!(resolve_target_profile_id(locked_profile, false, Some("  ")).unwrap(), locked_profile);
        assert_eq!(resolve_target_profile_id(locked_profile, false, Some("profile-override-222")).unwrap(), "profile-override-222");
        assert!(ensure_profile_switch_allowed(locked_profile, false).is_ok());

        // Locked mode (--profile <id>) rejects profile_switch and any different profile_id
        assert_eq!(resolve_target_profile_id(locked_profile, true, None).unwrap(), locked_profile);
        assert_eq!(resolve_target_profile_id(locked_profile, true, Some("  ")).unwrap(), locked_profile);
        assert_eq!(resolve_target_profile_id(locked_profile, true, Some(locked_profile)).unwrap(), locked_profile);
        assert!(resolve_target_profile_id(locked_profile, true, Some("profile-override-222")).is_err());
        assert!(ensure_profile_switch_allowed(locked_profile, true).is_err());
    }

    #[test]
    fn test_tool_name_normalization() {
        let raw1 = "mcp__businesskit__inventory_receive_purchase_invoice";
        let clean1 = raw1
            .strip_prefix("mcp__businesskit__")
            .or_else(|| raw1.strip_prefix("businesskit__"))
            .or_else(|| raw1.strip_prefix("mcp__"))
            .unwrap_or(raw1);
        assert_eq!(clean1, "inventory_receive_purchase_invoice");

        let raw2 = "inventory_receive_purchase_invoice";
        let clean2 = raw2
            .strip_prefix("mcp__businesskit__")
            .or_else(|| raw2.strip_prefix("businesskit__"))
            .or_else(|| raw2.strip_prefix("mcp__"))
            .unwrap_or(raw2);
        assert_eq!(clean2, "inventory_receive_purchase_invoice");
    }
}


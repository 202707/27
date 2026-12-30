// src-tauri/src/commands/agents/cli.rs
//
// Headless CLI Subprocess Runner for BusinessKit (Claude Code & OpenAI Codex).
// Spawns local CLI binaries in headless mode with Model Context Protocol (MCP) toolbelt,
// translates streaming NDJSON output into standard chat events, and persists messages to UserDB.
//
// Canonical Agent Workspace & Command Registry:
// https://github.com/businesskitai/businesskit-agent
//
// HARD RULES:
// - UserDB only (&TursoConn for active profile). Zero Central DB calls.
// - Workspace at ~/.businesskit/profiles/{profile_id}/workspace/ is a disposable cache.
// - Emits identical Tauri events: 'chat-token', 'chat-tool-call', 'chat-done', 'chat-error'.
// - Processes cancel flag cooperatively and terminates child subprocesses.
//
// PERSISTENT CLAUDE PROCESS POOL:
// - One long-lived `claude` child process is kept per chat session_id.
// - Spawned once with --input-format stream-json --output-format stream-json.
// - Subsequent user messages are written as JSON-lines to the child's stdin.
// - Process is reaped after CLAUDE_IDLE_SECS of inactivity; reconnected via --resume on next turn.
// - All other providers (Codex, Antigravity) still spawn-per-turn.

use super::analytics::{aggregate_agent_analytics, estimate_cost_breakdown, estimate_tokens};
use super::scaffold::{scaffold_profile_workspace, update_existing_workspace_once_per_session};
use crate::commands::agents::chat::{DoneEvent, ErrorEvent, TokenEvent, ToolCallEvent};
use crate::AppState;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::io::{BufRead, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Instant;
use tauri::{AppHandle, State};
use tokio::sync::mpsc;
use uuid::Uuid;

/// Idle timeout before a persistent Claude process is killed (20 minutes).
const CLAUDE_IDLE_SECS: u64 = 20 * 60;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CliModelStatus {
    pub provider: String,
    pub model_id: String,
    pub active_model: String,
    pub active_effort: String,
    pub thinking_enabled: bool,
    pub source_path: String,
}

pub fn read_active_agy_model() -> CliModelStatus {
    let home = dirs::home_dir().unwrap_or_else(|| PathBuf::from("/"));
    let settings_path = home.join(".gemini").join("antigravity-cli").join("settings.json");
    let source_path = settings_path.to_string_lossy().to_string();

    // Default: Gemini 4 Hydrogen
    let mut model_id = "cli:antigravity:gemini-4-hydrogen".to_string();
    let mut active_model = "Gemini 4 Hydrogen".to_string();
    let mut active_effort = "low".to_string();
    let thinking_enabled = false;

    if settings_path.exists() {
        if let Ok(content) = std::fs::read_to_string(&settings_path) {
            if let Ok(val) = serde_json::from_str::<Value>(&content) {
                if let Some(m_str) = val.get("model").and_then(|v| v.as_str()) {
                    let m_lower = m_str.to_lowercase();

                    if m_lower.contains("(xhigh)") || m_lower.ends_with("-xhigh") {
                        active_effort = "extra".to_string();
                    } else if m_lower.contains("(max)") || m_lower.ends_with("-max") {
                        active_effort = "max".to_string();
                    } else if m_lower.contains("(low)") || m_lower.ends_with("-low") {
                        active_effort = "low".to_string();
                    } else if m_lower.contains("(high)") || m_lower.ends_with("-high") {
                        active_effort = "high".to_string();
                    } else if m_lower.contains("(medium)") || m_lower.ends_with("-medium") {
                        active_effort = "medium".to_string();
                    }

                    if m_lower.contains("4 hydrogen") || m_lower.contains("gemini-4-hydrogen") {
                        model_id = "cli:antigravity:gemini-4-hydrogen".to_string();
                        active_model = "Gemini 4 Hydrogen".to_string();
                    } else if m_lower.contains("helium") || m_lower.contains("gemini-helium") || m_lower.contains("gemini-4-helium") {
                        model_id = "cli:antigravity:gemini-helium".to_string();
                        active_model = "Gemini Helium".to_string();
                    } else if m_lower.contains("4 carbon") || m_lower.contains("gemini-4-carbon") {
                        model_id = "cli:antigravity:gemini-4-carbon".to_string();
                        active_model = "Gemini 4 Carbon".to_string();
                    } else if m_lower.contains("4 neon") || m_lower.contains("gemini-4-neon") {
                        model_id = "cli:antigravity:gemini-4-neon".to_string();
                        active_model = "Gemini 4 Neon".to_string();
                    } else if m_lower.contains("sonnet 5.6") || m_lower.contains("claude-sonnet-5-6") {
                        model_id = "cli:antigravity:claude-sonnet-5-6".to_string();
                        active_model = "Claude Sonnet 5.6".to_string();
                    } else if m_lower.contains("opus 5.6") || m_lower.contains("claude-opus-5-6") {
                        model_id = "cli:antigravity:claude-opus-5-6".to_string();
                        active_model = "Claude Opus 5.6".to_string();
                    } else if m_lower.contains("sonnet 5.5") || m_lower.contains("claude-sonnet-5-5") {
                        model_id = "cli:antigravity:claude-sonnet-5-5".to_string();
                        active_model = "Claude Sonnet 5.5".to_string();
                    } else if m_lower.contains("opus 5.5") || m_lower.contains("claude-opus-5-5") {
                        model_id = "cli:antigravity:claude-opus-5-5".to_string();
                        active_model = "Claude Opus 5.5".to_string();
                    } else {
                        active_model = m_str
                            .replace("(Low)", "")
                            .replace("(Medium)", "")
                            .replace("(High)", "")
                            .replace("(XHigh)", "")
                            .replace("(Max)", "")
                            .trim()
                            .to_string();
                    }
                }
            }
        }
    }

    CliModelStatus {
        provider: "cli_antigravity".to_string(),
        model_id,
        active_model,
        active_effort,
        thinking_enabled,
        source_path,
    }
}

pub fn read_active_claude_model() -> CliModelStatus {
    let home = dirs::home_dir().unwrap_or_else(|| PathBuf::from("/"));
    let settings_path = home.join(".claude").join("settings.json");
    let source_path = settings_path.to_string_lossy().to_string();

    // Default: Claude Haiku 5.5 (fast, cost-effective)
    let mut model_id = "cli:claude:claude-haiku-5-5".to_string();
    let mut active_model = "Claude Haiku 5.5".to_string();
    let mut active_effort = "low".to_string();
    let thinking_enabled = false;

    if settings_path.exists() {
        if let Ok(content) = std::fs::read_to_string(&settings_path) {
            if let Ok(val) = serde_json::from_str::<Value>(&content) {
                if let Some(effort) = val.get("effortLevel").and_then(|v| v.as_str()) {
                    if effort != "off" && !effort.is_empty() {
                        active_effort = effort.to_string();
                    }
                }
                if let Some(m_str) = val.get("model").and_then(|v| v.as_str()) {
                    let m_lower = m_str.to_lowercase();
                    if m_lower.contains("haiku-5-5") || m_lower.contains("haiku-5.5") {
                        model_id = "cli:claude:claude-haiku-5-5".to_string();
                        active_model = "Claude Haiku 5.5".to_string();
                    } else if m_lower.contains("sonnet-5-6") || m_lower.contains("sonnet-5.6") {
                        model_id = "cli:claude:claude-sonnet-5-6".to_string();
                        active_model = "Claude Sonnet 5.6".to_string();
                    } else if m_lower.contains("opus-5-6") || m_lower.contains("opus-5.6") {
                        model_id = "cli:claude:claude-opus-5-6".to_string();
                        active_model = "Claude Opus 5.6".to_string();
                    } else if m_lower.contains("fable-5-2") || m_lower.contains("fable-5.2") || m_lower.contains("5-2-fable") {
                        model_id = "cli:claude:claude-fable-5-2".to_string();
                        active_model = "Claude Fable 5.2".to_string();
                    } else if m_lower.contains("sonnet-5-5") || m_lower.contains("sonnet-5.5") {
                        model_id = "cli:claude:claude-sonnet-5-5".to_string();
                        active_model = "Claude Sonnet 5.5".to_string();
                    } else if m_lower.contains("opus-5-5") || m_lower.contains("opus-5.5") {
                        model_id = "cli:claude:claude-opus-5-5".to_string();
                        active_model = "Claude Opus 5.5".to_string();
                    } else if m_lower.contains("sonnet-5") || m_lower == "sonnet" {
                        model_id = "cli:claude:claude-5-sonnet".to_string();
                        active_model = "Claude Sonnet 5".to_string();
                    } else if m_lower.contains("fable") {
                        model_id = "cli:claude:claude-5-1-fable".to_string();
                        active_model = "Claude Fable 5.1".to_string();
                    } else if m_lower.contains("opus-4-8") || m_lower == "opus" || m_lower.contains("opus") {
                        model_id = "cli:claude:claude-opus-4-8".to_string();
                        active_model = "Claude Opus 4.8".to_string();
                    } else if m_lower.contains("haiku-4-5") || m_lower.contains("haiku-4.5") {
                        model_id = "cli:claude:claude-haiku-4-5".to_string();
                        active_model = "Claude Haiku 4.5".to_string();
                    } else if m_lower.contains("haiku") {
                        // Any other haiku → latest 5.5
                        model_id = "cli:claude:claude-haiku-5-5".to_string();
                        active_model = "Claude Haiku 5.5".to_string();
                    } else if m_lower.contains("1m") {
                        model_id = "cli:claude:claude-sonnet-4-6-1m".to_string();
                        active_model = "Claude Sonnet 4.6 (1M context)".to_string();
                    } else if m_lower.contains("sonnet-4-6") || m_lower.contains("sonnet-4.6") {
                        model_id = "cli:claude:claude-sonnet-4-6".to_string();
                        active_model = "Claude Sonnet 4.6".to_string();
                    } else {
                        active_model = m_str.to_string();
                    }
                }
            }
        }
    }

    CliModelStatus {
        provider: "cli_claude".to_string(),
        model_id,
        active_model,
        active_effort,
        thinking_enabled,
        source_path,
    }
}

pub fn read_active_codex_model() -> CliModelStatus {
    let home = dirs::home_dir().unwrap_or_else(|| PathBuf::from("/"));
    let config_path = home.join(".codex").join("config.toml");
    let source_path = config_path.to_string_lossy().to_string();

    let mut model_id = "cli:codex:gpt-5.6-luna".to_string();
    let mut active_model = "GPT-5.6 Luna".to_string();
    let mut active_effort = "low".to_string();
    let thinking_enabled = false;

    if config_path.exists() {
        if let Ok(content) = std::fs::read_to_string(&config_path) {
            for line in content.lines() {
                let trimmed = line.trim();
                if trimmed.starts_with("model ") || trimmed.starts_with("model=") {
                    if let Some(val) = trimmed.split('=').nth(1) {
                        let m = val.trim().trim_matches('"').trim_matches('\'');
                        if m.contains("6.3-astra") {
                            model_id = "cli:codex:gpt-6.3-astra".to_string();
                            active_model = "GPT-6.3 Astra".to_string();
                        } else if m.contains("6.2-astra") || m.contains("astra") {
                            model_id = "cli:codex:gpt-6.2-astra".to_string();
                            active_model = "GPT-6.2 Astra".to_string();
                        } else if m.contains("6.2-sol") || m.contains("sol") {
                            model_id = "cli:codex:gpt-6.2-sol".to_string();
                            active_model = "GPT-6.2 Sol".to_string();
                        } else if m.contains("6.1-terra") {
                            model_id = "cli:codex:gpt-6.1-terra".to_string();
                            active_model = "GPT-6.1 Terra".to_string();
                        } else if m.contains("6-luna") || m.contains("6.0-luna") {
                            model_id = "cli:codex:gpt-6-luna".to_string();
                            active_model = "GPT-6 Luna".to_string();
                        } else if m.contains("terra") {
                            model_id = "cli:codex:gpt-5.6-terra".to_string();
                            active_model = "GPT-5.6 Terra".to_string();
                        } else if m.contains("luna") {
                            model_id = "cli:codex:gpt-5.6-luna".to_string();
                            active_model = "GPT-5.6 Luna".to_string();
                        } else if m == "gpt-5.5" {
                            model_id = "cli:codex:gpt-5.5".to_string();
                            active_model = "GPT-5.5".to_string();
                        } else if !m.is_empty() {
                            model_id = "cli:codex:gpt-5.6-luna".to_string();
                            active_model = "GPT-5.6 Luna".to_string();
                        }
                    }
                } else if trimmed.starts_with("model_reasoning_effort") {
                    if let Some(val) = trimmed.split('=').nth(1) {
                        let eff = val.trim().trim_matches('"').trim_matches('\'');
                        if !eff.is_empty() && eff != "off" {
                            active_effort = eff.to_string();
                        }
                    }
                }
            }
        }
    }

    CliModelStatus {
        provider: "cli_codex".to_string(),
        model_id,
        active_model,
        active_effort,
        thinking_enabled,
        source_path,
    }
}

#[tauri::command]
pub async fn get_active_cli_models() -> Result<HashMap<String, CliModelStatus>, String> {
    let mut map = HashMap::new();
    map.insert("cli_antigravity".to_string(), read_active_agy_model());
    map.insert("cli_claude".to_string(), read_active_claude_model());
    map.insert("cli_codex".to_string(), read_active_codex_model());
    Ok(map)
}

#[tauri::command]
pub async fn set_cli_active_model(
    provider: String,
    model_id: String,
    effort: Option<String>,
) -> Result<CliModelStatus, String> {
    let home = dirs::home_dir().ok_or_else(|| "Could not determine home dir".to_string())?;

    match provider.as_str() {
        "cli_antigravity" | "antigravity" => {
            let dir = home.join(".gemini").join("antigravity-cli");
            std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
            let settings_path = dir.join("settings.json");

            let mut val: Value = if settings_path.exists() {
                let content = std::fs::read_to_string(&settings_path).unwrap_or_default();
                serde_json::from_str(&content).unwrap_or_else(|_| json!({}))
            } else {
                json!({})
            };

            let raw_model = extract_cli_model_name(Some(&model_id)).unwrap_or(&model_id);
            let eff_key = effort.as_deref().map(|e| e.trim().to_lowercase());
            let formatted_model = match raw_model {
                "gemini-4-hydrogen" | "gemini-3.8-flash" | "gemini-3.5-flash-lite" => match eff_key.as_deref() {
                    Some("medium") => "Gemini 4 Hydrogen (Medium)".to_string(),
                    Some("high") => "Gemini 4 Hydrogen (High)".to_string(),
                    Some("extra") | Some("xhigh") | Some("max") => "Gemini 4 Hydrogen (XHigh)".to_string(),
                    _ => "Gemini 4 Hydrogen (Low)".to_string(),
                },
                "gemini-helium" | "gemini-4-helium" => match eff_key.as_deref() {
                    Some("medium") => "Gemini Helium (Medium)".to_string(),
                    Some("high") => "Gemini Helium (High)".to_string(),
                    Some("extra") | Some("xhigh") | Some("max") => "Gemini Helium (XHigh)".to_string(),
                    _ => "Gemini Helium (Low)".to_string(),
                },
                "gemini-4-carbon" | "gemini-3.1-pro" => match eff_key.as_deref() {
                    Some("medium") => "Gemini 4 Carbon (Medium)".to_string(),
                    Some("high") | Some("extra") | Some("xhigh") | Some("max") => "Gemini 4 Carbon (High)".to_string(),
                    _ => "Gemini 4 Carbon (Low)".to_string(),
                },
                "gemini-4-neon" => match eff_key.as_deref() {
                    Some("medium") => "Gemini 4 Neon (Medium)".to_string(),
                    Some("high") => "Gemini 4 Neon (High)".to_string(),
                    Some("extra") | Some("xhigh") | Some("max") => "Gemini 4 Neon (XHigh)".to_string(),
                    _ => "Gemini 4 Neon (Low)".to_string(),
                },
                "claude-sonnet-5-6" => match eff_key.as_deref() {
                    Some("medium") => "Claude Sonnet 5.6 (Medium)".to_string(),
                    Some("high") | Some("extra") | Some("xhigh") => "Claude Sonnet 5.6 (High)".to_string(),
                    Some("max") => "Claude Sonnet 5.6 (Max)".to_string(),
                    _ => "Claude Sonnet 5.6 (Low)".to_string(),
                },
                "claude-opus-5-6" => match eff_key.as_deref() {
                    Some("medium") => "Claude Opus 5.6 (Medium)".to_string(),
                    Some("high") | Some("extra") | Some("xhigh") => "Claude Opus 5.6 (High)".to_string(),
                    Some("max") => "Claude Opus 5.6 (Max)".to_string(),
                    _ => "Claude Opus 5.6 (Low)".to_string(),
                },
                "claude-sonnet-5-5" | "claude-sonnet-4-6" | "claude-4-6-sonnet" => match eff_key.as_deref() {
                    Some("medium") => "Claude Sonnet 5.5 (Medium)".to_string(),
                    Some("high") | Some("extra") | Some("xhigh") => "Claude Sonnet 5.5 (High)".to_string(),
                    Some("max") => "Claude Sonnet 5.5 (Max)".to_string(),
                    _ => "Claude Sonnet 5.5 (Low)".to_string(),
                },
                "claude-opus-5-5" | "claude-opus-4-6-thinking" | "claude-opus-4-6" | "claude-4-6-opus" => match eff_key.as_deref() {
                    Some("medium") => "Claude Opus 5.5 (Medium)".to_string(),
                    Some("high") | Some("extra") | Some("xhigh") => "Claude Opus 5.5 (High)".to_string(),
                    Some("max") => "Claude Opus 5.5 (Max)".to_string(),
                    _ => "Claude Opus 5.5 (Low)".to_string(),
                },
                other => match eff_key.as_deref() {
                    Some("medium") => format!("{} (Medium)", other),
                    Some("high") => format!("{} (High)", other),
                    Some("extra") | Some("xhigh") => format!("{} (XHigh)", other),
                    Some("max") => format!("{} (Max)", other),
                    _ => format!("{} (Low)", other),
                },
            };

            if let Some(obj) = val.as_object_mut() {
                obj.insert("model".to_string(), json!(formatted_model));
            }

            let new_content = serde_json::to_string_pretty(&val).map_err(|e| e.to_string())?;
            std::fs::write(&settings_path, new_content).map_err(|e| e.to_string())?;

            Ok(read_active_agy_model())
        }
        "cli_claude" | "claude" => {
            let dir = home.join(".claude");
            std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
            let settings_path = dir.join("settings.json");

            let mut val: Value = if settings_path.exists() {
                let content = std::fs::read_to_string(&settings_path).unwrap_or_default();
                serde_json::from_str(&content).unwrap_or_else(|_| json!({}))
            } else {
                json!({})
            };

            let raw_model = extract_cli_model_name(Some(&model_id)).unwrap_or(&model_id);
            let claude_model_val = match raw_model {
                // 5.6 generation
                "claude-sonnet-5-6" | "sonnet-5.6" => "us.anthropic.claude-sonnet-5-6",
                "claude-opus-5-6" | "opus-5.6" => "us.anthropic.claude-opus-5-6",
                // 5.5 generation
                "claude-haiku-5-5" | "haiku-5.5" | "haiku" => "us.anthropic.claude-haiku-5-5",
                "claude-sonnet-5-5" | "sonnet-5.5" => "us.anthropic.claude-sonnet-5-5",
                "claude-opus-5-5" | "opus-5.5" => "us.anthropic.claude-opus-5-5",
                // 5.x generation
                "claude-5-sonnet" | "sonnet" => "us.anthropic.claude-sonnet-5",
                "claude-fable-5-2" | "claude-5-2-fable" | "fable-5.2" => "us.anthropic.claude-fable-5-2",
                "claude-5-1-fable" | "claude-fable-5-1" | "fable-5.1" | "fable" => "us.anthropic.claude-5-1-fable",
                // 4.x generation
                "claude-opus-4-8" | "opus" => "us.anthropic.claude-opus-4-8",
                "claude-haiku-4-5" => "us.anthropic.claude-haiku-4-5",
                "claude-sonnet-4-6-1m" => "us.anthropic.claude-sonnet-4-6-1m",
                "claude-sonnet-4-6" => "us.anthropic.claude-sonnet-4-6",
                other => other,
            };

            let eff_val = match effort.as_deref().map(|e| e.trim().to_lowercase()).as_deref() {
                Some("medium") => "medium",
                Some("high") | Some("extra") | Some("max") => "high",
                _ => "low",
            };

            if let Some(obj) = val.as_object_mut() {
                obj.insert("model".to_string(), json!(claude_model_val));
                obj.insert("effortLevel".to_string(), json!(eff_val));
            }

            let new_content = serde_json::to_string_pretty(&val).map_err(|e| e.to_string())?;
            std::fs::write(&settings_path, new_content).map_err(|e| e.to_string())?;

            Ok(read_active_claude_model())
        }
        "cli_codex" | "codex" => {
            let dir = home.join(".codex");
            std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
            let config_path = dir.join("config.toml");

            let raw_model = extract_cli_model_name(Some(&model_id)).unwrap_or(&model_id);
            let codex_model_val = match raw_model {
                "gpt-6.3-astra" | "astra" => "gpt-6.3-astra",
                "gpt-6.2-astra" => "gpt-6.2-astra",
                "gpt-6.2-sol" | "sol" => "gpt-6.2-sol",
                "gpt-6.1-terra" => "gpt-6.1-terra",
                "gpt-6-luna" => "gpt-6-luna",
                "gpt-5.6-terra" | "terra" => "gpt-5.6-terra",
                "gpt-5.6-luna" | "luna" => "gpt-5.6-luna",
                "gpt-5.5" => "gpt-5.5",
                _ => "gpt-5.6-luna",
            };

            let codex_effort_val = match effort.as_deref().map(|e| e.trim().to_lowercase()).as_deref() {
                Some("medium") => "medium",
                Some("high") | Some("extra") | Some("max") => "high",
                _ => "low",
            };

            let mut lines = Vec::new();
            let mut model_written = false;
            let mut effort_written = false;

            if config_path.exists() {
                if let Ok(content) = std::fs::read_to_string(&config_path) {
                    for line in content.lines() {
                        let trimmed = line.trim();
                        if trimmed.starts_with("model ") || trimmed.starts_with("model=") {
                            lines.push(format!("model = \"{}\"", codex_model_val));
                            model_written = true;
                        } else if trimmed.starts_with("model_reasoning_effort") {
                            lines.push(format!("model_reasoning_effort = \"{}\"", codex_effort_val));
                            effort_written = true;
                        } else {
                            lines.push(line.to_string());
                        }
                    }
                }
            }

            if !model_written {
                lines.insert(0, format!("model = \"{}\"", codex_model_val));
            }
            if !effort_written {
                lines.insert(1, format!("model_reasoning_effort = \"{}\"", codex_effort_val));
            }

            std::fs::write(&config_path, lines.join("\n")).map_err(|e| e.to_string())?;

            Ok(read_active_codex_model())
        }
        other => Err(format!("Unsupported CLI provider: {}", other)),
    }
}

/// Resolves the workspace path for the given profile.
pub fn get_profile_workspace_dir(profile_id: &str) -> Result<PathBuf, String> {
    let home = dirs::home_dir().ok_or_else(|| "Could not determine user home directory".to_string())?;
    let workspace = home
        .join(".businesskit")
        .join("profiles")
        .join(profile_id)
        .join("workspace");
    std::fs::create_dir_all(&workspace)
        .map_err(|e| format!("Failed to create profile workspace directory: {}", e))?;
    Ok(workspace)
}

/// Returns the absolute path to the active profile's agent workspace directory.
#[tauri::command]
pub async fn get_agent_workspace_path(
    profile_id: Option<String>,
    window: tauri::WebviewWindow,
    state: State<'_, Arc<AppState>>,
) -> Result<String, String> {
    let pid = match profile_id {
        Some(p) if !p.trim().is_empty() => p,
        _ => state.require_profile_for_window(window.label()).await?,
    };
    let dir = get_profile_workspace_dir(&pid)?;
    Ok(dir.to_string_lossy().to_string())
}

/// Opens the given filesystem path in an external application (Finder, Cursor, Antigravity, Devin, Zed, Sublime, Xcode, VS Code, or Terminal).
#[tauri::command]
pub async fn open_path_in_app(path: String, app_name: Option<String>) -> Result<(), String> {
    let path_buf = PathBuf::from(&path);
    if !path_buf.exists() {
        return Err(format!("Path does not exist: {}", path));
    }

    #[cfg(target_os = "macos")]
    {
        let app = app_name.as_deref().unwrap_or("Finder").trim();
        if app.eq_ignore_ascii_case("finder") {
            let status = Command::new("open")
                .arg(&path)
                .status()
                .map_err(|e| format!("Failed to open Finder: {}", e))?;
            if !status.success() {
                return Err(format!("Finder exited with status: {}", status));
            }
            return Ok(());
        }

        // Try standard macOS open -a "<app>" "<path>"
        let res = Command::new("open")
            .args(["-a", app, &path])
            .status();

        match res {
            Ok(status) if status.success() => Ok(()),
            _ => {
                // Secondary fallback: test if a CLI equivalent is installed in PATH
                let cli_bin = match app.to_lowercase().as_str() {
                    "cursor" => Some("cursor"),
                    "antigravity" => Some("agy"),
                    "devin" => Some("devin"),
                    "zed" => Some("zed"),
                    "sublime text" | "sublime" => Some("subl"),
                    "visual studio code" | "vscode" => Some("code"),
                    "visual studio code - insiders" | "vscode-insiders" => Some("code-insiders"),
                    "vscodium" | "codium" => Some("codium"),
                    "terminal" => Some("open"),
                    "iterm" | "iterm2" => Some("iterm2"),
                    _ => None,
                };
                if let Some(bin) = cli_bin {
                    let mut cmd = Command::new(bin);
                    if bin == "open" {
                        cmd.args(["-a", "Terminal", &path]);
                    } else {
                        cmd.arg(&path);
                    }
                    if let Ok(c_status) = cmd.status() {
                        if c_status.success() {
                            return Ok(());
                        }
                    }
                }
                Err(format!(
                    "Could not open in {}. Please make sure '{}' is installed on your Mac.",
                    app, app
                ))
            }
        }
    }

    #[cfg(target_os = "windows")]
    {
        if let Some(app) = app_name.as_deref() {
            let app_lower = app.to_lowercase();
            let bin = match app_lower.as_str() {
                "cursor" => "cursor",
                "vscode" | "visual studio code" => "code",
                "sublime" | "sublime text" => "subl",
                "zed" => "zed",
                "terminal" => "wt",
                _ => app,
            };
            let status = Command::new(bin).arg(&path).status()
                .map_err(|e| format!("Failed to launch {}: {}", bin, e))?;
            if !status.success() {
                return Err(format!("Command exited with error: {}", status));
            }
            Ok(())
        } else {
            let _ = Command::new("explorer").arg(&path).status()
                .map_err(|e| format!("Failed to launch explorer: {}", e))?;
            Ok(())
        }
    }

    #[cfg(target_os = "linux")]
    {
        if let Some(app) = app_name.as_deref() {
            let status = Command::new(app).arg(&path).status()
                .map_err(|e| format!("Failed to launch {}: {}", app, e))?;
            if !status.success() {
                return Err(format!("Command exited with error: {}", status));
            }
            Ok(())
        } else {
            let _ = Command::new("xdg-open").arg(&path).status()
                .map_err(|e| format!("Failed to launch xdg-open: {}", e))?;
            Ok(())
        }
    }

    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = (path, app_name);
        Err("Open in external app is only supported on desktop".to_string())
    }
}

/// Locates a CLI binary by name, searching PATH and common user installation paths.
pub fn find_cli_binary(bin_name: &str) -> Option<PathBuf> {
    // 1. Direct which lookup in PATH
    if let Ok(out) = Command::new("which").arg(bin_name).output() {
        if out.status.success() {
            let path_str = String::from_utf8_lossy(&out.stdout).trim().to_string();
            if !path_str.is_empty() && Path::new(&path_str).exists() {
                return Some(PathBuf::from(path_str));
            }
        }
    }

    // 2. Check standard installation directories
    let mut candidate_dirs: Vec<PathBuf> = Vec::new();
    if let Some(home) = dirs::home_dir() {
        candidate_dirs.push(home.join(".npm-global").join("bin"));
        candidate_dirs.push(home.join(".local").join("bin"));
        candidate_dirs.push(home.join(".cargo").join("bin"));
        candidate_dirs.push(home.join("bin"));
    }
    candidate_dirs.push(PathBuf::from("/usr/local/bin"));
    candidate_dirs.push(PathBuf::from("/opt/homebrew/bin"));
    candidate_dirs.push(PathBuf::from("/usr/bin"));

    for dir in candidate_dirs {
        let p = dir.join(bin_name);
        if p.exists() {
            return Some(p);
        }
    }

    None
}

static INITIALIZED_PROFILES: Mutex<Option<HashSet<String>>> = Mutex::new(None);

#[derive(Default)]
pub(super) struct AgyMcpState {
    registered_profile: Option<String>,
    pub(super) active_profile: Option<String>,
    pub(super) active_count: usize,
}

static AGY_MCP_STATE: Mutex<AgyMcpState> = Mutex::new(AgyMcpState {
    registered_profile: None,
    active_profile: None,
    active_count: 0,
});

pub(super) struct AgyProfileSessionGuard {
    profile_id: String,
}

impl Drop for AgyProfileSessionGuard {
    fn drop(&mut self) {
        if let Ok(mut st) = AGY_MCP_STATE.lock() {
            if st.active_profile.as_deref() == Some(self.profile_id.as_str()) {
                st.active_count = st.active_count.saturating_sub(1);
                if st.active_count == 0 {
                    st.active_profile = None;
                }
            }
        }
    }
}

// ── Persistent Claude process pool ────────────────────────────────────────────
//
// One `claude` child is kept alive per chat session_id so we pay the cold-start
// cost only once per conversation instead of once per message.

struct ClaudePersistentProcess {
    /// Writable end of the child's stdin pipe.
    stdin: ChildStdin,
    /// Owned child handle — kept so we can kill() on drop/timeout.
    child: Child,
    /// Monotonic timestamp of the last message written to this process.
    last_used: Instant,
    /// Latest session_id returned by claude (used as --resume on re-spawn).
    resume_ref: Option<String>,
    /// Channel receiver for parsed NDJSON lines from the blocking reader task.
    /// Wrapped in tokio::sync::Mutex so it can be .await-ed without holding
    /// a non-Send guard across suspension points.
    line_rx: Arc<tokio::sync::Mutex<mpsc::Receiver<String>>>,
}

// SAFETY: ChildStdin/Child are not Send by default on some platforms, but we
// only ever access them from within the Mutex guard on a single thread at a time.
unsafe impl Send for ClaudePersistentProcess {}

static CLAUDE_PROCESSES: Mutex<Option<HashMap<String, ClaudePersistentProcess>>> =
    Mutex::new(None);

/// Removes a persistent Claude process entry and kills the child.
fn kill_claude_process(session_id: &str) {
    let mut lock = CLAUDE_PROCESSES.lock().unwrap();
    let map = lock.get_or_insert_with(HashMap::new);
    if let Some(mut entry) = map.remove(session_id) {
        let _ = entry.child.kill();
        let _ = entry.child.wait();
    }
}

/// Returns true if a live persistent process exists for the given session.
fn claude_process_alive(session_id: &str) -> bool {
    let mut lock = CLAUDE_PROCESSES.lock().unwrap();
    let map = lock.get_or_insert_with(HashMap::new);
    if let Some(entry) = map.get_mut(session_id) {
        // Poll the child — if it has already exited, remove it.
        match entry.child.try_wait() {
            Ok(Some(_)) => {
                map.remove(session_id);
                false
            }
            _ => true,
        }
    } else {
        false
    }
}

fn is_profile_initialized(profile_id: &str, marker_file: &Path) -> bool {
    let mut lock = INITIALIZED_PROFILES.lock().unwrap();
    let set = lock.get_or_insert_with(HashSet::new);
    if set.contains(profile_id) && marker_file.exists() {
        return true;
    }
    if marker_file.exists() {
        set.insert(profile_id.to_string());
        return true;
    }
    false
}

fn mark_profile_initialized(profile_id: &str) {
    let mut lock = INITIALIZED_PROFILES.lock().unwrap();
    let set = lock.get_or_insert_with(HashSet::new);
    set.insert(profile_id.to_string());
}

fn emit_workspace_update_warning(app: &AppHandle, session_id: &str, profile_id: &str, warning: Option<String>) {
    if let Some(msg) = warning {
        let banner = format!("\n> **Warning:** {}\n\n", msg);
        crate::emit_to_session_bg(
            app,
            session_id,
            "chat-token",
            TokenEvent {
                request_id: String::new(),
                session_id: session_id.to_string(),
                token: banner,
            },
        );
        crate::emit_to_session_bg(
            app,
            session_id,
            "workspace-update-warning",
            serde_json::json!({
                "profile_id": profile_id,
                "message": msg,
            }),
        );
    }
}

/// Writes `.mcp.json`, commands, and skills into the workspace for Claude Code (cached per profile).
fn write_claude_mcp_config(workspace: &Path, profile_id: &str, system_prompt: &str) -> Result<(PathBuf, Option<String>), String> {
    let config_path = workspace.join(".mcp.json");
    if is_profile_initialized(profile_id, &config_path) {
        let warning = update_existing_workspace_once_per_session(workspace, profile_id, system_prompt)?;
        return Ok((config_path, warning));
    }

    scaffold_profile_workspace(workspace, profile_id, system_prompt)?;
    mark_profile_initialized(profile_id);

    Ok((config_path, None))
}

/// Writes `AGENTS.md`, `GEMINI.md`, rules, skills, commands, and MCP configs for Antigravity CLI (cached per profile).
fn write_antigravity_workspace_config(
    workspace: &Path,
    profile_id: &str,
    system_prompt: &str,
) -> Result<Option<String>, String> {
    let marker = workspace.join(".agents").join("mcp_config.json");
    if is_profile_initialized(profile_id, &marker) {
        return update_existing_workspace_once_per_session(workspace, profile_id, system_prompt);
    }

    scaffold_profile_workspace(workspace, profile_id, system_prompt)?;
    mark_profile_initialized(profile_id);

    Ok(None)
}

/// Registers the global `businesskit` MCP server in `agy` for `profile_id` and holds
/// an exclusive per-profile active-session guard.
///
/// `agy` stores MCP servers globally in `~/.gemini/config/mcp_config.json` (no workspace
/// scope flag), so a `OnceLock` would route client B to client A's profile. Re-registering
/// on profile change while blocking concurrent sessions for two different profiles ensures
/// each `agy` session can only reach its own profile.
pub(super) fn acquire_agy_mcp_profile_guard<F>(
    state: &Mutex<AgyMcpState>,
    profile_id: &str,
    mut register_fn: F,
) -> Result<(), String>
where
    F: FnMut(&str) -> Result<(), String>,
{
    let clean = profile_id.trim();
    if clean.is_empty() {
        return Err("Cannot start Antigravity CLI with an empty profile_id".to_string());
    }
    let mut st = state
        .lock()
        .map_err(|_| "AGY MCP state lock poisoned".to_string())?;
    if let Some(ref active) = st.active_profile {
        if active != clean && st.active_count > 0 {
            return Err(format!(
                "Antigravity CLI ('agy') uses a single global MCP config (~/.gemini/config/mcp_config.json) and is currently active for profile '{}'. Finish that session before starting profile '{}', or use Claude Code / Codex for concurrent multi-client sessions.",
                active, clean
            ));
        }
    }
    if st.registered_profile.as_deref() != Some(clean) {
        register_fn(clean)?;
        st.registered_profile = Some(clean.to_string());
    }
    st.active_profile = Some(clean.to_string());
    st.active_count += 1;
    Ok(())
}

pub(super) fn ensure_businesskit_mcp_registered_for_agy(
    agy_bin: &Path,
    current_exe_str: &str,
    profile_id: &str,
) -> Result<AgyProfileSessionGuard, String> {
    acquire_agy_mcp_profile_guard(&AGY_MCP_STATE, profile_id, |pid| {
        let _ = Command::new(agy_bin)
            .arg("mcp")
            .arg("remove")
            .arg("businesskit")
            .output();
        let out = Command::new(agy_bin)
            .arg("mcp")
            .arg("add")
            .arg("businesskit")
            .arg(current_exe_str)
            .arg("--")
            .arg("--mcp")
            .arg("--profile")
            .arg(pid)
            .output()
            .map_err(|e| format!("Failed to register businesskit MCP for agy: {}", e))?;
        if !out.status.success() {
            return Err(format!(
                "agy mcp add failed for profile '{}': {}",
                pid,
                String::from_utf8_lossy(&out.stderr).trim()
            ));
        }
        Ok(())
    })?;
    Ok(AgyProfileSessionGuard {
        profile_id: profile_id.trim().to_string(),
    })
}

/// Writes `AGENTS.md`, instructions, commands, and skills for OpenAI Codex CLI (cached per profile).
fn write_codex_workspace_config(workspace: &Path, profile_id: &str, system_prompt: &str) -> Result<Option<String>, String> {
    let marker = workspace.join("instructions.md");
    if is_profile_initialized(profile_id, &marker) {
        return update_existing_workspace_once_per_session(workspace, profile_id, system_prompt);
    }

    scaffold_profile_workspace(workspace, profile_id, system_prompt)?;
    mark_profile_initialized(profile_id);
    Ok(None)
}

/// Enriches environment PATH for spawned child processes and strips API keys that would hijack local subscription auth.
fn enrich_child_env(cmd: &mut Command) {
    let current_path = std::env::var("PATH").unwrap_or_default();
    let mut extra_paths = Vec::new();

    if let Some(home) = dirs::home_dir() {
        let npm_bin = home.join(".npm-global").join("bin");
        if npm_bin.exists() {
            extra_paths.push(npm_bin.to_string_lossy().to_string());
        }
        let local_bin = home.join(".local").join("bin");
        if local_bin.exists() {
            extra_paths.push(local_bin.to_string_lossy().to_string());
        }
        let cargo_bin = home.join(".cargo").join("bin");
        if cargo_bin.exists() {
            extra_paths.push(cargo_bin.to_string_lossy().to_string());
        }
    }
    extra_paths.push("/opt/homebrew/bin".into());
    extra_paths.push("/usr/local/bin".into());

    let combined_path = format!("{}:{}", extra_paths.join(":"), current_path);
    cmd.env("PATH", combined_path);

    // Explicitly remove ANTHROPIC_API_KEY so Claude Code CLI uses subscription login (/login managed key)
    // rather than silently billing against an inherited API key from .env, parent process, or shell.
    cmd.env_remove("ANTHROPIC_API_KEY");
    cmd.env_remove("ANTHROPIC_AUTH_TOKEN");
}

/// Extracts the raw model identifier passed to the CLI process.
fn extract_cli_model_name<'a>(model: Option<&'a str>) -> Option<&'a str> {
    if let Some(m) = model {
        let trimmed = m.trim();
        if trimmed.is_empty()
            || trimmed == "cli:claude"
            || trimmed == "cli:antigravity"
            || trimmed == "cli:codex"
            || trimmed == "cli_claude"
            || trimmed == "cli_antigravity"
            || trimmed == "cli_codex"
        {
            return None;
        }
        if let Some(last) = trimmed
            .strip_prefix("cli:claude:")
            .or_else(|| trimmed.strip_prefix("cli:antigravity:"))
            .or_else(|| trimmed.strip_prefix("cli:codex:"))
        {
            if !last.trim().is_empty() {
                return Some(last.trim());
            }
        }
        Some(trimmed)
    } else {
        None
    }
}

/// Normalizes model identifier for Claude Code CLI.
fn normalize_claude_model_name(model_name: &str) -> Option<String> {
    let raw = model_name.trim();
    if raw.is_empty() || raw == "default" || raw == "claude-default" {
        return None; // Let claude CLI fall back to its configured default
    }
    let lower = raw.to_lowercase();
    match lower.as_str() {
        // 5.6 generation (newest)
        "claude-sonnet-5-6" | "sonnet-5.6" => Some("sonnet-5-6".into()),
        "claude-opus-5-6" | "opus-5.6" => Some("opus-5-6".into()),
        // 5.5 generation
        "claude-haiku-5-5" | "haiku-5.5" | "haiku" | "claude-haiku" => Some("haiku".into()),
        "claude-sonnet-5-5" | "sonnet-5.5" => Some("sonnet-5-5".into()),
        "claude-opus-5-5" | "opus-5.5" => Some("opus-5-5".into()),
        // 5.x generation
        "claude-5-sonnet" | "claude-sonnet-5" | "sonnet" | "sonnet-5" | "claude-sonnet" =>
            Some("sonnet".into()),
        "claude-fable-5-2" | "claude-5-2-fable" | "fable-5.2" => Some("fable-5-2".into()),
        "claude-5-1-fable" | "claude-fable-5-1" | "fable" | "fable-5.1" | "claude-fable-5"
        | "claude-fable" => Some("fable".into()),
        // 4.x generation
        "claude-4-8-opus" | "claude-opus-4-8" | "opus-4.8" | "opus" | "claude-5-opus"
        | "opus-5" | "claude-opus" => Some("opus".into()),
        "claude-4-5-haiku" | "claude-haiku-4-5" | "haiku-4.5" => Some("haiku-4-5".into()),
        "claude-4-6-sonnet" | "claude-sonnet-4-6" | "sonnet-4.6"
        | "claude-4-6-sonnet-1m" | "claude-sonnet-4-6-1m" | "sonnet-4.6-1m" | "sonnet-1m" =>
            Some("sonnet".into()),
        _ => Some(raw.to_string()),
    }
}

/// Normalizes model identifier for OpenAI Codex CLI.
fn normalize_codex_model_name(model_name: &str) -> String {
    let raw = model_name.trim();
    match raw {
        "gpt-6.3-astra" | "astra" => "gpt-6.3-astra".to_string(),
        "gpt-6.2-astra" => "gpt-6.2-astra".to_string(),
        "gpt-6.2-sol" | "sol" => "gpt-6.2-sol".to_string(),
        "gpt-6.1-terra" => "gpt-6.1-terra".to_string(),
        "gpt-6-luna" => "gpt-6-luna".to_string(),
        "gpt-5.6-terra" | "terra" => "gpt-5.6-terra".to_string(),
        "gpt-5.5" => "gpt-5.5".to_string(),
        _ => "gpt-5.6-luna".to_string(),
    }
}

/// Normalizes model identifier to exact Antigravity CLI supported model names.
/// Gemini 4 family (Hydrogen, Helium, Carbon, Neon) + Claude 5.5/5.6 (Sonnet, Opus). Hydrogen 4 is default.
fn normalize_agy_model_name(model_name: &str, effort: Option<&str>) -> String {
    let raw = model_name.trim();
    let eff = effort.map(|e| e.trim().to_lowercase()).unwrap_or_default();

    match raw {
        "gemini-4-hydrogen" | "gemini-3.8-flash" | "gemini-3.7-flash" | "gemini-3.5-flash-lite" => {
            match eff.as_str() {
                "extra" | "xhigh" | "max" => "gemini-4-hydrogen-xhigh".to_string(),
                "high" => "gemini-4-hydrogen-high".to_string(),
                "medium" => "gemini-4-hydrogen-medium".to_string(),
                _ => "gemini-4-hydrogen-low".to_string(),
            }
        }
        "gemini-helium" | "gemini-4-helium" => match eff.as_str() {
            "extra" | "xhigh" | "max" => "gemini-helium-xhigh".to_string(),
            "high" => "gemini-helium-high".to_string(),
            "medium" => "gemini-helium-medium".to_string(),
            _ => "gemini-helium-low".to_string(),
        },
        "gemini-4-carbon" | "gemini-3.1-pro" => match eff.as_str() {
            "high" | "extra" | "xhigh" | "max" => "gemini-4-carbon-high".to_string(),
            "medium" => "gemini-4-carbon-medium".to_string(),
            _ => "gemini-4-carbon-low".to_string(),
        },
        "gemini-4-neon" => match eff.as_str() {
            "extra" | "xhigh" | "max" => "gemini-4-neon-xhigh".to_string(),
            "high" => "gemini-4-neon-high".to_string(),
            "medium" => "gemini-4-neon-medium".to_string(),
            _ => "gemini-4-neon-low".to_string(),
        },
        "claude-sonnet-5-6" => match eff.as_str() {
            "max" => "claude-sonnet-5-6-max".to_string(),
            "high" | "extra" | "xhigh" => "claude-sonnet-5-6-high".to_string(),
            "medium" => "claude-sonnet-5-6-medium".to_string(),
            _ => "claude-sonnet-5-6-low".to_string(),
        },
        "claude-opus-5-6" => match eff.as_str() {
            "max" => "claude-opus-5-6-max".to_string(),
            "high" | "extra" | "xhigh" => "claude-opus-5-6-high".to_string(),
            "medium" => "claude-opus-5-6-medium".to_string(),
            _ => "claude-opus-5-6-low".to_string(),
        },
        "claude-sonnet-5-5" | "claude-4-6-sonnet" | "claude-sonnet-4-6" => match eff.as_str() {
            "max" => "claude-sonnet-5-5-max".to_string(),
            "high" | "extra" | "xhigh" => "claude-sonnet-5-5-high".to_string(),
            "medium" => "claude-sonnet-5-5-medium".to_string(),
            _ => "claude-sonnet-5-5-low".to_string(),
        },
        "claude-opus-5-5" | "claude-4-6-opus" | "claude-opus-4-6" | "claude-opus-4-6-thinking" => {
            match eff.as_str() {
                "max" => "claude-opus-5-5-max".to_string(),
                "high" | "extra" | "xhigh" => "claude-opus-5-5-high".to_string(),
                "medium" => "claude-opus-5-5-medium".to_string(),
                _ => "claude-opus-5-5-low".to_string(),
            }
        }
        other => {
            if other.ends_with("-low")
                || other.ends_with("-medium")
                || other.ends_with("-high")
                || other.ends_with("-xhigh")
                || other.ends_with("-max")
            {
                other.to_string()
            } else {
                match eff.as_str() {
                    "extra" | "xhigh" => "gemini-4-hydrogen-xhigh".to_string(),
                    "high" => "gemini-4-hydrogen-high".to_string(),
                    "medium" => "gemini-4-hydrogen-medium".to_string(),
                    _ => "gemini-4-hydrogen-low".to_string(),
                }
            }
        }
    }
}

/// Builds the argument list for spawning a Claude Code CLI process.
/// Used for single-shot fallback turns (no persistent process alive yet).
/// The `-p <message>` argument carries the prompt directly.
pub fn build_claude_args(
    mcp_config_path: &Path,
    model: Option<&str>,
    reasoning_effort: Option<&str>,
    system_prompt: &str,
    resume_ref: Option<&str>,
    contextual_message: &str,
) -> Vec<String> {
    let mut args = vec![
        "-p".to_string(),
        contextual_message.to_string(),
        "--output-format".to_string(),
        "stream-json".to_string(),
        "--verbose".to_string(),
        "--mcp-config".to_string(),
        mcp_config_path.to_string_lossy().to_string(),
        "--allowedTools".to_string(),
        "mcp__businesskit__*".to_string(),
        "--permission-mode".to_string(),
        "bypassPermissions".to_string(),
        "--dangerously-skip-permissions".to_string(),
    ];

    if let Some(r_id) = resume_ref {
        let trimmed = r_id.trim();
        if !trimmed.is_empty() {
            args.push("--resume".to_string());
            args.push(trimmed.to_string());
        }
    }

    if let Some(cli_model) = extract_cli_model_name(model) {
        if let Some(normalized) = normalize_claude_model_name(cli_model) {
            args.push("--model".to_string());
            args.push(normalized);
        }
    }

    if let Some(effort) = reasoning_effort {
        let effort_trimmed = effort.trim();
        if !effort_trimmed.is_empty() && effort_trimmed != "off" && effort_trimmed != "auto" {
            let lowered = effort_trimmed.to_lowercase();
            let norm = match lowered.as_str() {
                "extra" | "max" => "high",
                "fast" => "low",
                other => other,
            };
            args.push("--effort".to_string());
            args.push(norm.to_string());
        }
    }

    if !system_prompt.trim().is_empty() {
        args.push("--append-system-prompt".to_string());
        args.push(system_prompt.to_string());
    }

    args
}

/// Builds the argument list for spawning a **persistent** Claude Code process.
///
/// Key differences from `build_claude_args`:
/// - No `-p <message>` argument — the first (and subsequent) prompts are sent
///   via stdin as JSON-lines after the process is alive.
/// - Adds `--input-format stream-json` so Claude reads prompts from stdin.
/// - `--output-format stream-json` is still present for NDJSON response streaming.
///
/// The persistent process stays alive across turns; only the stdin writer changes.
pub fn build_claude_persistent_args(
    mcp_config_path: &Path,
    model: Option<&str>,
    reasoning_effort: Option<&str>,
    system_prompt: &str,
    resume_ref: Option<&str>,
) -> Vec<String> {
    let mut args = vec![
        "--input-format".to_string(),
        "stream-json".to_string(),
        "--output-format".to_string(),
        "stream-json".to_string(),
        "--verbose".to_string(),
        "--mcp-config".to_string(),
        mcp_config_path.to_string_lossy().to_string(),
        "--allowedTools".to_string(),
        "mcp__businesskit__*".to_string(),
        "--permission-mode".to_string(),
        "bypassPermissions".to_string(),
        "--dangerously-skip-permissions".to_string(),
    ];

    if let Some(r_id) = resume_ref {
        let trimmed = r_id.trim();
        if !trimmed.is_empty() {
            args.push("--resume".to_string());
            args.push(trimmed.to_string());
        }
    }

    if let Some(cli_model) = extract_cli_model_name(model) {
        if let Some(normalized) = normalize_claude_model_name(cli_model) {
            args.push("--model".to_string());
            args.push(normalized);
        }
    }

    if let Some(effort) = reasoning_effort {
        let effort_trimmed = effort.trim();
        if !effort_trimmed.is_empty() && effort_trimmed != "off" && effort_trimmed != "auto" {
            let lowered = effort_trimmed.to_lowercase();
            let norm = match lowered.as_str() {
                "extra" | "max" => "high",
                "fast" => "low",
                other => other,
            };
            args.push("--effort".to_string());
            args.push(norm.to_string());
        }
    }

    if !system_prompt.trim().is_empty() {
        args.push("--append-system-prompt".to_string());
        args.push(system_prompt.to_string());
    }

    args
}

/// Builds the argument list for spawning an OpenAI Codex CLI process.
pub fn build_codex_args(
    workspace_dir: &Path,
    current_exe_str: &str,
    profile_id: &str,
    model: Option<&str>,
    reasoning_effort: Option<&str>,
    resume_ref: Option<&str>,
    contextual_message: &str,
) -> Vec<String> {
    let mut args = vec!["exec".to_string()];

    let valid_resume_ref = resume_ref.and_then(|r| {
        let t = r.trim();
        if t.is_empty() { None } else { Some(t) }
    });

    if valid_resume_ref.is_some() {
        args.push("resume".to_string());
    }

    args.push("--json".to_string());
    args.push("-C".to_string());
    args.push(workspace_dir.to_string_lossy().to_string());
    args.push("--skip-git-repo-check".to_string());
    args.push("--dangerously-bypass-approvals-and-sandbox".to_string());
    args.push("-c".to_string());
    args.push(format!("mcp_servers.businesskit.command=\"{}\"", current_exe_str));
    args.push("-c".to_string());
    args.push(format!("mcp_servers.businesskit.args=[\"--mcp\", \"--profile\", \"{}\"]", profile_id));

    if let Some(cli_model) = extract_cli_model_name(model) {
        let normalized = normalize_codex_model_name(cli_model);
        args.push("-m".to_string());
        args.push(normalized);
    }

    if let Some(effort) = reasoning_effort {
        let effort_trimmed = effort.trim();
        if !effort_trimmed.is_empty() && effort_trimmed != "off" && effort_trimmed != "auto" {
            let lowered = effort_trimmed.to_lowercase();
            let norm = match lowered.as_str() {
                "fast" => "low",
                "extra" | "max" => "high",
                other => other,
            };
            args.push("-c".to_string());
            args.push(format!("model_reasoning_effort=\"{}\"", norm));
        }
    }

    if let Some(thread_id) = valid_resume_ref {
        args.push(thread_id.to_string());
    }

    args.push(contextual_message.to_string());
    args
}

/// Builds the argument list for spawning an Antigravity CLI process.
pub fn build_agy_args(
    model: Option<&str>,
    reasoning_effort: Option<&str>,
    resume_ref: Option<&str>,
    contextual_message: &str,
) -> Vec<String> {
    let mut args = vec![
        "-p".to_string(),
        contextual_message.to_string(),
        "--output-format".to_string(),
        "stream-json".to_string(),
        "--dangerously-skip-permissions".to_string(),
    ];

    if let Some(conv_id) = resume_ref {
        let trimmed = conv_id.trim();
        if !trimmed.is_empty() && trimmed.len() >= 8 {
            args.push("--conversation".to_string());
            args.push(trimmed.to_string());
        }
    }

    let cli_model = extract_cli_model_name(model).unwrap_or("gemini-4-hydrogen");
    let normalized_model = normalize_agy_model_name(cli_model, reasoning_effort);
    args.push("--model".to_string());
    args.push(normalized_model);

    args
}

/// Streams text chunks to the frontend with word-by-word pacing for authentic real-time responsiveness.
async fn emit_stream_words(
    app: &AppHandle,
    request_id: &str,
    session_id: &str,
    text: &str,
    total_assistant_text: &mut String,
    cancel_flag: &Arc<AtomicBool>,
) {
    if text.is_empty() {
        return;
    }

    // Split text into tokens preserving whitespace and formatting
    let mut words = Vec::new();
    let mut current_word = String::new();

    for ch in text.chars() {
        current_word.push(ch);
        if ch.is_whitespace() {
            words.push(current_word.clone());
            current_word.clear();
        }
    }
    if !current_word.is_empty() {
        words.push(current_word);
    }

    if words.len() <= 1 {
        total_assistant_text.push_str(text);
        crate::emit_to_session_bg(app, session_id,
            "chat-token",
            TokenEvent {
                request_id: request_id.to_string(),
                session_id: session_id.to_string(),
                token: text.to_string(),
            },
        );
    } else {
        for w in words {
            if cancel_flag.load(Ordering::SeqCst) {
                break;
            }
            total_assistant_text.push_str(&w);
            crate::emit_to_session_bg(app, session_id,
                "chat-token",
                TokenEvent {
                    request_id: request_id.to_string(),
                    session_id: session_id.to_string(),
                    token: w,
                },
            );
            tokio::time::sleep(tokio::time::Duration::from_millis(15)).await;
        }
    }
}

/// Executes a single CLI turn (Claude Code, Antigravity, or Codex) and streams events to the frontend.
#[allow(dead_code)]
pub async fn run_cli_turn(
    session_id: &str,
    message: &str,
    request_id: &str,
    provider: &str,
    model: Option<&str>,
    reasoning_effort: Option<&str>,
    domain: Option<&str>,
    source_command_id: Option<&str>,
    active_bot: Option<&crate::commands::agents::tasks::AgentRow>,
    app: &AppHandle,
    state: &Arc<AppState>,
    cancel_flag: &Arc<AtomicBool>,
    window_label: &str,
) -> Result<(), String> {
    let profile_id = state.require_profile_for_window(window_label).await?;
    let db = state.require_user_db_for_window(window_label).await?;
    run_cli_turn_for_profile(
        session_id,
        message,
        request_id,
        provider,
        model,
        reasoning_effort,
        domain,
        source_command_id,
        active_bot,
        app,
        state,
        cancel_flag,
        profile_id,
        db,
    )
    .await
}

/// Executes a single CLI turn scoped explicitly to `profile_id` and `db`.
#[allow(clippy::too_many_arguments)]
pub async fn run_cli_turn_for_profile(
    session_id: &str,
    message: &str,
    request_id: &str,
    provider: &str,
    model: Option<&str>,
    reasoning_effort: Option<&str>,
    domain: Option<&str>,
    source_command_id: Option<&str>,
    active_bot: Option<&crate::commands::agents::tasks::AgentRow>,
    app: &AppHandle,
    state: &Arc<AppState>,
    cancel_flag: &Arc<AtomicBool>,
    profile_id: String,
    db: crate::db::user::UserDb,
) -> Result<(), String> {
    state.bind_session_profile(session_id, &profile_id).await;
    let conn = db.conn().map_err(|e| e.to_string())?;

    let workspace_dir = get_profile_workspace_dir(&profile_id)?;
    let mut system_prompt = crate::commands::agents::chat::build_system_prompt_with_command(
        &conn,
        &profile_id,
        domain,
        Some(message),
        source_command_id,
    )
    .await;
    if let Some(bot) = active_bot {
        system_prompt.push_str("\n\n");
        system_prompt.push_str(
            &crate::commands::agents::bots::build_bot_prompt_section_with_summaries(
                &conn,
                &profile_id,
                bot,
                Some(session_id),
            )
            .await,
        );
    }

    let current_exe = std::env::current_exe()
        .map_err(|e| format!("Could not get current executable path: {}", e))?;
    let current_exe_str = current_exe.to_string_lossy().to_string();

    let is_claude = provider.contains("claude");
    let is_antigravity = provider.contains("antigravity") || provider.contains("agy");
    let is_codex = provider.contains("codex");

    let mut total_assistant_text = String::new();
    let mut all_tool_results: Vec<Value> = Vec::new();
    let mut tool_names_map: HashMap<String, String> = HashMap::new();

    // Look up existing cli_resume_ref for this session
    let mut captured_resume_ref: Option<String> = None;
    if let Ok(mut resume_rows) = conn
        .query(
            "SELECT cli_resume_ref FROM agent_chat_sessions WHERE id = ?1",
            crate::turso_params![session_id.to_string()],
        )
        .await
    {
        if let Ok(Some(row)) = resume_rows.next().await {
            if let Ok(Some(r)) = row.get::<Option<String>>(0) {
                if !r.trim().is_empty() {
                    captured_resume_ref = Some(r.trim().to_string());
                }
            }
        }
    }

    // Contextual message wrapper ensuring single-turn CLIs always have live identity & business context
    let contextual_message = format!(
        "[System: You are the BusinessKit Autonomous Assistant. You are directly connected to the user's UserDB via BusinessKit MCP tools. Answer questions and run tools directly.]\n\n{}",
        message
    );

    if is_claude {
        // ── Persistent Claude process pool ────────────────────────────────────
        // 1. Check if a live process already exists for this session.
        // 2. If not, spawn one with --input-format stream-json and store it.
        // 3. Write the user message as a JSON-line to its stdin.
        // 4. Read streaming NDJSON from stdout until a `result` event arrives.
        // 5. On idle timeout (20 min) the background reaper kills the process;
        //    the next message re-spawns via --resume.

        let claude_bin = find_cli_binary("claude").ok_or_else(|| {
            "Claude Code CLI ('claude') not found in PATH or standard directories. Please install it globally via: npm install -g @anthropic-ai/claude-code".to_string()
        })?;

        let (mcp_config_path, ws_warning) =
            write_claude_mcp_config(&workspace_dir, &profile_id, &system_prompt)?;
        emit_workspace_update_warning(app, session_id, &profile_id, ws_warning);

        // Ensure a persistent process is alive for this session_id.
        let process_alive = claude_process_alive(session_id);
        if !process_alive {
            // Spawn a fresh persistent process.
            let mut cmd = Command::new(&claude_bin);
            cmd.current_dir(&workspace_dir);
            let args = build_claude_persistent_args(
                &mcp_config_path,
                model,
                reasoning_effort,
                &system_prompt,
                captured_resume_ref.as_deref(),
            );
            cmd.args(&args);
            enrich_child_env(&mut cmd);
            if let Some(bot) = active_bot {
                cmd.env("BIZKIT_BOT_ID", &bot.id);
            }
            cmd.env("BIZKIT_SESSION_ID", session_id);
            cmd.stdin(Stdio::piped());
            cmd.stdout(Stdio::piped());
            cmd.stderr(Stdio::piped());

            log::info!(
                "[CLI Chat] Spawning persistent Claude Code CLI: {:?} (resume: {:?})",
                claude_bin,
                captured_resume_ref
            );

            let mut child = cmd
                .spawn()
                .map_err(|e| format!("Failed to spawn claude CLI: {}", e))?;
            let stdin = child
                .stdin
                .take()
                .ok_or_else(|| "Failed to open claude stdin".to_string())?;
            let stdout = child
                .stdout
                .take()
                .ok_or_else(|| "Failed to capture claude stdout".to_string())?;

            // Spawn a blocking reader task that owns the ChildStdout.
            // It pumps raw NDJSON lines into a channel so the async side
            // never holds a non-Send BufReader guard across await points.
            let (tx, rx) = mpsc::channel::<String>(256);
            tokio::task::spawn_blocking(move || {
                let reader = std::io::BufReader::new(stdout);
                for line_res in reader.lines() {
                    match line_res {
                        Ok(line) if !line.trim().is_empty() => {
                            if tx.blocking_send(line).is_err() {
                                break; // receiver dropped (session cancelled)
                            }
                        }
                        Ok(_) => {} // skip blank lines
                        Err(_) => break, // EOF or read error
                    }
                }
            });

            let entry = ClaudePersistentProcess {
                stdin,
                child,
                last_used: Instant::now(),
                resume_ref: captured_resume_ref.clone(),
                line_rx: Arc::new(tokio::sync::Mutex::new(rx)),
            };

            let mut lock = CLAUDE_PROCESSES.lock().unwrap();
            let map = lock.get_or_insert_with(HashMap::new);
            map.insert(session_id.to_string(), entry);
        }

        // Write the user message as a JSON-line to the persistent process stdin.
        // Claude's --input-format stream-json expects:
        //   {"type":"user","message":{"role":"user","content":"..."}}
        let user_json = json!({
            "type": "user",
            "message": {
                "role": "user",
                "content": contextual_message
            }
        });
        let user_line = format!("{}\n", serde_json::to_string(&user_json).unwrap_or_default());

        // Phase A — write stdin (brief std::sync::Mutex lock, no await inside).
        {
            let mut lock = CLAUDE_PROCESSES.lock().unwrap();
            let map = lock.get_or_insert_with(HashMap::new);
            if let Some(entry) = map.get_mut(session_id) {
                entry.last_used = Instant::now();
                if let Err(e) = entry.stdin.write_all(user_line.as_bytes()) {
                    log::warn!("[CLI Chat] Claude persistent stdin write failed: {}; reaping", e);
                    drop(lock);
                    kill_claude_process(session_id);
                    crate::emit_to_session_bg(app, session_id,
                        "chat-error",
                        ErrorEvent {
                            request_id: request_id.to_string(),
                            session_id: session_id.to_string(),
                            error: "Claude process died unexpectedly. Please retry.".into(),
                        },
                    );
                    return Ok(());
                }
                let _ = entry.stdin.flush();
            }
        }

        // Phase B — read NDJSON lines from the mpsc channel until a `result` event.
        // The channel receiver is behind a tokio::sync::Mutex (Send-safe).
        // We lock it once for the duration of this turn, then release.
        let line_rx_arc = {
            let lock = CLAUDE_PROCESSES.lock().unwrap();
            lock.as_ref()
                .and_then(|m| m.get(session_id))
                .map(|e| e.line_rx.clone())
        };

        if let Some(line_rx_arc) = line_rx_arc {
            let mut line_rx = line_rx_arc.lock().await; // tokio Mutex: safe across awaits
            loop {
                if cancel_flag.load(Ordering::SeqCst) {
                    drop(line_rx);
                    kill_claude_process(session_id);
                    crate::emit_to_session_bg(app, session_id,
                        "chat-error",
                        ErrorEvent {
                            request_id: request_id.to_string(),
                            session_id: session_id.to_string(),
                            error: "Chat cancelled".into(),
                        },
                    );
                    return Ok(());
                }

                // recv() is the only await point; no non-Send guard is held here.
                let line = match line_rx.recv().await {
                    Some(l) => l,
                    None => break, // channel closed — process exited
                };

                let trimmed = line.trim().to_string();
                if trimmed.is_empty() {
                    continue;
                }

                if let Ok(event) = serde_json::from_str::<Value>(&trimmed) {
                    // Capture session ID for resume.
                    if let Some(s_id) = event
                        .get("session_id")
                        .or_else(|| event.get("sessionId"))
                        .and_then(Value::as_str)
                    {
                        if !s_id.trim().is_empty() {
                            captured_resume_ref = Some(s_id.trim().to_string());
                            let mut lock = CLAUDE_PROCESSES.lock().unwrap();
                            let map = lock.get_or_insert_with(HashMap::new);
                            if let Some(entry) = map.get_mut(session_id) {
                                entry.resume_ref = captured_resume_ref.clone();
                            }
                        }
                    }

                    // Auth failure — kill persistent process, surface error.
                    let err_str = event.get("error").and_then(Value::as_str).unwrap_or("");
                    let is_403 = event.get("error_status") == Some(&json!(403));
                    if err_str == "authentication_failed" || is_403 {
                        drop(line_rx);
                        kill_claude_process(session_id);
                        crate::emit_to_session_bg(app, session_id,
                            "chat-error",
                            ErrorEvent {
                                request_id: request_id.to_string(),
                                session_id: session_id.to_string(),
                                error: "Claude Code CLI authentication required. Please run 'claude login' in your terminal.".into(),
                            },
                        );
                        return Ok(());
                    }

                    let event_type = event.get("type").and_then(Value::as_str).unwrap_or("");

                    match event_type {
                        "content_block_delta" => {
                            if let Some(delta) = event.get("delta") {
                                if let Some(txt) = delta.get("text").and_then(Value::as_str) {
                                    let txt_owned = txt.to_string();
                                    // line_rx guard is NOT held across this await:
                                    // emit_stream_words is called after the match arm exits
                                    // the borrow of `event`. We must clone txt first.
                                    drop(line_rx);
                                    emit_stream_words(
                                        app,
                                        request_id,
                                        session_id,
                                        &txt_owned,
                                        &mut total_assistant_text,
                                        cancel_flag,
                                    )
                                    .await;
                                    line_rx = line_rx_arc.lock().await;
                                }
                            }
                        }

                        "assistant" => {
                            if let Some(msg) = event.get("message") {
                                if let Some(content_blocks) =
                                    msg.get("content").and_then(Value::as_array)
                                {
                                    let mut texts_to_emit: Vec<String> = Vec::new();
                                    let mut tools_to_emit: Vec<(String, String, Value)> =
                                        Vec::new();

                                    for block in content_blocks {
                                        let b_type = block
                                            .get("type")
                                            .and_then(Value::as_str)
                                            .unwrap_or("");
                                        if b_type == "text" {
                                            if let Some(txt) =
                                                block.get("text").and_then(Value::as_str)
                                            {
                                                if !txt.is_empty()
                                                    && !total_assistant_text.contains(txt)
                                                {
                                                    texts_to_emit.push(txt.to_string());
                                                }
                                            }
                                        } else if b_type == "tool_use" {
                                            let tool_id = block
                                                .get("id")
                                                .and_then(Value::as_str)
                                                .unwrap_or("tool_1")
                                                .to_string();
                                            let tool_name = block
                                                .get("name")
                                                .and_then(Value::as_str)
                                                .unwrap_or("")
                                                .to_string();
                                            let input_args =
                                                block.get("input").cloned().unwrap_or(json!({}));
                                            tool_names_map
                                                .insert(tool_id.clone(), tool_name.clone());
                                            tools_to_emit
                                                .push((tool_id, tool_name, input_args));
                                        }
                                    }

                                    drop(line_rx);
                                    for txt in texts_to_emit {
                                        emit_stream_words(
                                            app,
                                            request_id,
                                            session_id,
                                            &txt,
                                            &mut total_assistant_text,
                                            cancel_flag,
                                        )
                                        .await;
                                    }
                                    for (tool_id, tool_name, input_args) in tools_to_emit {
                                        crate::emit_to_session_bg(app, session_id,
                                            "chat-tool-call",
                                            ToolCallEvent {
                                                request_id: request_id.to_string(),
                                                session_id: session_id.to_string(),
                                                tool_name: tool_name.clone(),
                                                tool_id: tool_id.clone(),
                                                args: input_args.clone(),
                                                result: None,
                                                status: "executing".into(),
                                            },
                                        );
                                    }
                                    line_rx = line_rx_arc.lock().await;
                                }
                            }
                        }

                        "user" => {
                            if let Some(msg) = event.get("message") {
                                if let Some(content_blocks) =
                                    msg.get("content").and_then(Value::as_array)
                                {
                                    let mut tool_results_to_emit: Vec<(
                                        String,
                                        String,
                                        Value,
                                        bool,
                                    )> = Vec::new();

                                    for block in content_blocks {
                                        if block.get("type").and_then(Value::as_str)
                                            == Some("tool_result")
                                        {
                                            let tool_id = block
                                                .get("tool_use_id")
                                                .and_then(Value::as_str)
                                                .unwrap_or("")
                                                .to_string();
                                            let content = block
                                                .get("content")
                                                .cloned()
                                                .unwrap_or(Value::Null);
                                            let is_err = block
                                                .get("is_error")
                                                .and_then(Value::as_bool)
                                                .unwrap_or(false);
                                            let resolved_tool_name = tool_names_map
                                                .get(&tool_id)
                                                .cloned()
                                                .unwrap_or_else(|| "businesskit_tool".into());
                                            tool_results_to_emit.push((
                                                tool_id,
                                                resolved_tool_name,
                                                content,
                                                is_err,
                                            ));
                                        }
                                    }

                                    drop(line_rx);
                                    for (tool_id, resolved_tool_name, content, is_err) in
                                        tool_results_to_emit
                                    {
                                        crate::emit_to_session_bg(app, session_id,
                                            "chat-tool-call",
                                            ToolCallEvent {
                                                request_id: request_id.to_string(),
                                                session_id: session_id.to_string(),
                                                tool_name: resolved_tool_name.clone(),
                                                tool_id: tool_id.clone(),
                                                args: json!({}),
                                                result: Some(content.clone()),
                                                status: if is_err {
                                                    "failed".into()
                                                } else {
                                                    "completed".into()
                                                },
                                            },
                                        );
                                        all_tool_results.push(json!({
                                            "id": tool_id,
                                            "tool": resolved_tool_name,
                                            "result": content,
                                            "is_error": is_err
                                        }));
                                    }
                                    line_rx = line_rx_arc.lock().await;
                                }
                            }
                        }

                        "result" => {
                            // Final result event — this turn is complete.
                            if let Some(s_id) = event.get("session_id").and_then(Value::as_str) {
                                if !s_id.trim().is_empty() {
                                    captured_resume_ref = Some(s_id.trim().to_string());
                                    let mut lock = CLAUDE_PROCESSES.lock().unwrap();
                                    let map = lock.get_or_insert_with(HashMap::new);
                                    if let Some(entry) = map.get_mut(session_id) {
                                        entry.resume_ref = captured_resume_ref.clone();
                                        entry.last_used = Instant::now();
                                    }
                                }
                            }
                            if let Some(res_txt) = event.get("result").and_then(Value::as_str) {
                                if total_assistant_text.is_empty() {
                                    let res_owned = res_txt.to_string();
                                    drop(line_rx);
                                    emit_stream_words(
                                        app,
                                        request_id,
                                        session_id,
                                        &res_owned,
                                        &mut total_assistant_text,
                                        cancel_flag,
                                    )
                                    .await;
                                    line_rx = line_rx_arc.lock().await;
                                }
                            }
                            // Turn complete — break out of read loop.
                            break;
                        }

                        _ => {}
                    }
                }
            }
            drop(line_rx);
        }

        // Schedule idle reaper: kill the process if untouched for CLAUDE_IDLE_SECS.
        {
            let session_id_owned = session_id.to_string();
            tokio::spawn(async move {
                tokio::time::sleep(tokio::time::Duration::from_secs(CLAUDE_IDLE_SECS)).await;
                let should_kill = {
                    let lock = CLAUDE_PROCESSES.lock().unwrap();
                    if let Some(map) = lock.as_ref() {
                        map.get(&session_id_owned)
                            .map(|e| e.last_used.elapsed().as_secs() >= CLAUDE_IDLE_SECS)
                            .unwrap_or(false)
                    } else {
                        false
                    }
                };
                if should_kill {
                    log::info!(
                        "[CLI Chat] Reaping idle Claude process for session {}",
                        session_id_owned
                    );
                    kill_claude_process(&session_id_owned);
                }
            });
        }
    } else if is_codex {
        let codex_bin = find_cli_binary("codex").ok_or_else(|| {
            "OpenAI Codex CLI ('codex') not found in PATH or standard directories. Please install it via: npm install -g @openai/codex".to_string()
        })?;

        if let Ok(ws_warning) =
            write_codex_workspace_config(&workspace_dir, &profile_id, &system_prompt)
        {
            emit_workspace_update_warning(app, session_id, &profile_id, ws_warning);
        }

        let mut cmd = Command::new(&codex_bin);
        cmd.current_dir(&workspace_dir);
        let args = build_codex_args(
            &workspace_dir,
            &current_exe_str,
            &profile_id,
            model,
            reasoning_effort,
            captured_resume_ref.as_deref(),
            &contextual_message,
        );
        cmd.args(&args);

        enrich_child_env(&mut cmd);
        if let Some(bot) = active_bot {
            cmd.env("BIZKIT_BOT_ID", &bot.id);
        }
        cmd.stdout(Stdio::piped());
        cmd.stderr(Stdio::piped());

        log::info!("[CLI Chat] Spawning Codex CLI: {:?} (resume: {:?})", codex_bin, captured_resume_ref);

        let mut child = cmd.spawn().map_err(|e| format!("Failed to spawn codex CLI: {}", e))?;
        let stdout = child.stdout.take().ok_or_else(|| "Failed to capture codex stdout".to_string())?;

        let reader = std::io::BufReader::new(stdout);

        for line_res in reader.lines() {
            if cancel_flag.load(Ordering::SeqCst) {
                let _ = child.kill();
                crate::emit_to_session_bg(app, session_id,
                    "chat-error",
                    ErrorEvent {
                        request_id: request_id.to_string(),
                        session_id: session_id.to_string(),
                        error: "Chat cancelled".into(),
                    },
                );
                return Ok(());
            }

            let line = match line_res {
                Ok(l) => l,
                Err(_) => break,
            };

            let trimmed = line.trim();
            if trimmed.is_empty() {
                continue;
            }

            if let Ok(event) = serde_json::from_str::<Value>(trimmed) {
                // Capture thread/session ID from Codex events
                if let Some(t_id) = event.get("thread_id").or_else(|| event.get("session_id")).and_then(Value::as_str) {
                    if !t_id.trim().is_empty() {
                        captured_resume_ref = Some(t_id.trim().to_string());
                    }
                }
                if let Some(item) = event.get("item") {
                    if let Some(t_id) = item.get("thread_id").and_then(Value::as_str) {
                        if !t_id.trim().is_empty() {
                            captured_resume_ref = Some(t_id.trim().to_string());
                        }
                    }
                }

                let event_type = event.get("type").and_then(Value::as_str).unwrap_or("");

                match event_type {
                    "item.created" | "item.completed" | "item.streaming_chunk" | "response.text.delta" => {
                        if let Some(item) = event.get("item") {
                            let item_type = item.get("type").and_then(Value::as_str).unwrap_or("");
                            let role = item.get("role").and_then(Value::as_str).unwrap_or("");

                            // Direct agent_message or role == assistant text
                            if item_type == "agent_message" || role == "assistant" {
                                if let Some(txt) = item.get("text").and_then(Value::as_str) {
                                    if !txt.is_empty() && !total_assistant_text.contains(txt) {
                                        emit_stream_words(app, request_id, session_id, txt, &mut total_assistant_text, cancel_flag).await;
                                    }
                                } else if let Some(content_array) = item.get("content").and_then(Value::as_array) {
                                    for part in content_array {
                                        if let Some(txt) = part.get("text").and_then(Value::as_str) {
                                            if !txt.is_empty() && !total_assistant_text.contains(txt) {
                                                emit_stream_words(app, request_id, session_id, txt, &mut total_assistant_text, cancel_flag).await;
                                            }
                                        }
                                    }
                                }
                            } else if item_type == "tool_call" || item_type == "command_execution" {
                                let tool_name = item.get("name").or_else(|| item.get("command")).and_then(Value::as_str).unwrap_or("tool").to_string();
                                let tool_id = item.get("id").and_then(Value::as_str).unwrap_or("tool_1").to_string();
                                let args = item.get("arguments").or_else(|| item.get("args")).cloned().unwrap_or(json!({}));

                                crate::emit_to_session_bg(app, session_id,
                                    "chat-tool-call",
                                    ToolCallEvent {
                                        request_id: request_id.to_string(),
                                        session_id: session_id.to_string(),
                                        tool_name: tool_name.clone(),
                                        tool_id: tool_id.clone(),
                                        args: args.clone(),
                                        result: None,
                                        status: "executing".into(),
                                    },
                                );
                            }
                        } else if let Some(delta) = event.get("delta") {
                            let delta_str = if let Some(s) = delta.as_str() {
                                Some(s)
                            } else {
                                delta.get("text").and_then(Value::as_str)
                            };
                            if let Some(d) = delta_str {
                                if !d.is_empty() {
                                    emit_stream_words(app, request_id, session_id, d, &mut total_assistant_text, cancel_flag).await;
                                }
                            }
                        }
                    }

                    "error" | "turn.failed" => {
                        let err_msg = event.get("message").and_then(Value::as_str)
                            .or_else(|| event.get("error").and_then(|e| e.get("message")).and_then(Value::as_str))
                            .unwrap_or("Codex execution failed");
                        log::warn!("[CLI Chat] Codex event error: {}", err_msg);
                        crate::emit_to_session_bg(app, session_id,
                            "chat-error",
                            ErrorEvent {
                                request_id: request_id.to_string(),
                                session_id: session_id.to_string(),
                                error: format!("Codex error: {}", err_msg),
                            },
                        );
                    }

                    _ => {}
                }
            }
        }

        let _ = child.wait();
    } else if is_antigravity {
        let agy_bin = find_cli_binary("agy")
            .or_else(|| find_cli_binary("antigravity"))
            .ok_or_else(|| {
                "Antigravity CLI ('agy') not found in PATH or standard directories. Please install it to use Antigravity CLI Chat.".to_string()
            })?;

        if let Ok(ws_warning) =
            write_antigravity_workspace_config(&workspace_dir, &profile_id, &system_prompt)
        {
            emit_workspace_update_warning(app, session_id, &profile_id, ws_warning);
        }
        let _agy_guard =
            ensure_businesskit_mcp_registered_for_agy(&agy_bin, &current_exe_str, &profile_id)?;

        let mut cmd = Command::new(&agy_bin);
        cmd.current_dir(&workspace_dir);
        let args = build_agy_args(
            model,
            reasoning_effort,
            captured_resume_ref.as_deref(),
            &contextual_message,
        );
        cmd.args(&args);

        enrich_child_env(&mut cmd);
        if let Some(bot) = active_bot {
            cmd.env("BIZKIT_BOT_ID", &bot.id);
        }
        cmd.stdout(Stdio::piped());
        cmd.stderr(Stdio::piped());

        log::info!("[CLI Chat] Spawning Antigravity CLI: {:?} (resume: {:?})", agy_bin, captured_resume_ref);

        let mut child = cmd.spawn().map_err(|e| format!("Failed to spawn agy CLI: {}", e))?;
        let stdout = child.stdout.take().ok_or_else(|| "Failed to capture agy stdout".to_string())?;

        let reader = std::io::BufReader::new(stdout);

        for line_res in reader.lines() {
            if cancel_flag.load(Ordering::SeqCst) {
                let _ = child.kill();
                crate::emit_to_session_bg(app, session_id,
                    "chat-error",
                    ErrorEvent {
                        request_id: request_id.to_string(),
                        session_id: session_id.to_string(),
                        error: "Chat cancelled".into(),
                    },
                );
                return Ok(());
            }

            let line = match line_res {
                Ok(l) => l,
                Err(_) => break,
            };

            let trimmed = line.trim();
            if trimmed.is_empty() {
                continue;
            }

            if let Ok(event) = serde_json::from_str::<Value>(trimmed) {
                // Capture conversation ID from agy events
                if let Some(c_id) = event.get("conversation_id").and_then(Value::as_str) {
                    if !c_id.trim().is_empty() {
                        captured_resume_ref = Some(c_id.trim().to_string());
                    }
                }

                let event_type = event.get("event").and_then(Value::as_str).unwrap_or("");

                match event_type {
                    "step_update" => {
                        if let Some(update) = event.get("step_update") {
                            if let Some(c_id) = update.get("conversation_id").and_then(Value::as_str) {
                                if !c_id.trim().is_empty() {
                                    captured_resume_ref = Some(c_id.trim().to_string());
                                }
                            }
                            if let Some(delta) = update.get("text_delta").and_then(Value::as_str) {
                                emit_stream_words(app, request_id, session_id, delta, &mut total_assistant_text, cancel_flag).await;
                            }

                            let step_type = update.get("step_type").and_then(Value::as_str).unwrap_or("");
                            let tool_name_opt = update.get("tool_name")
                                .or_else(|| update.get("tool"))
                                .and_then(Value::as_str);

                            if step_type == "tool_call" || step_type == "call_mcp_tool" || tool_name_opt.is_some() || step_type.contains("tool") {
                                let tool_name = tool_name_opt.unwrap_or("mcp_tool").to_string();
                                let tool_id = update.get("tool_id")
                                    .or_else(|| update.get("call_id"))
                                    .or_else(|| update.get("id"))
                                    .and_then(Value::as_str)
                                    .unwrap_or("tool_1")
                                    .to_string();
                                let args = update.get("args")
                                    .or_else(|| update.get("arguments"))
                                    .cloned()
                                    .unwrap_or(json!({}));
                                let state = update.get("state").and_then(Value::as_str).unwrap_or("executing");
                                let has_result = update.get("result").is_some() || update.get("output").is_some();
                                let is_done = state == "DONE" || state == "SUCCESS" || state == "FINISHED" || has_result;
                                let result_val = update.get("result").or_else(|| update.get("output")).cloned();

                                crate::emit_to_session_bg(app, session_id,
                                    "chat-tool-call",
                                    ToolCallEvent {
                                        request_id: request_id.to_string(),
                                        session_id: session_id.to_string(),
                                        tool_name: tool_name.clone(),
                                        tool_id: tool_id.clone(),
                                        args: args.clone(),
                                        result: result_val.clone(),
                                        status: if is_done { "completed".into() } else { "executing".into() },
                                    },
                                );

                                if is_done {
                                    all_tool_results.push(json!({
                                        "id": tool_id,
                                        "tool": tool_name,
                                        "result": result_val.unwrap_or(Value::Null)
                                    }));
                                }
                            }
                        }
                    }
                    "result" => {
                        if let Some(res) = event.get("result") {
                            if let Some(c_id) = res.get("conversation_id").and_then(Value::as_str) {
                                if !c_id.trim().is_empty() {
                                    captured_resume_ref = Some(c_id.trim().to_string());
                                }
                            }
                            let status = res.get("status").and_then(Value::as_str).unwrap_or("");
                            if status == "ERROR" || res.get("error").is_some() {
                                let err_text = res.get("error").and_then(Value::as_str).unwrap_or("Antigravity execution failed");
                                log::warn!("[CLI Chat] Antigravity result error: {}", err_text);
                                crate::emit_to_session_bg(app, session_id,
                                    "chat-error",
                                    ErrorEvent {
                                        request_id: request_id.to_string(),
                                        session_id: session_id.to_string(),
                                        error: format!("Antigravity error: {}", err_text),
                                    },
                                );
                                return Err(format!("Antigravity error: {}", err_text));
                            }
                            if let Some(resp) = res.get("response").and_then(Value::as_str) {
                                if total_assistant_text.is_empty() {
                                    emit_stream_words(app, request_id, session_id, resp, &mut total_assistant_text, cancel_flag).await;
                                }
                            }
                        }
                    }
                    _ => {}
                }
            } else {
                // Fallback for non-JSON lines
                if trimmed.starts_with("error:") || trimmed.starts_with("fatal:") {
                    log::warn!("[CLI Chat] Antigravity raw stderr: {}", trimmed);
                } else {
                    emit_stream_words(app, request_id, session_id, &format!("{}\n", trimmed), &mut total_assistant_text, cancel_flag).await;
                }
            }
        }

        let _ = child.wait();
    } else {
        return Err(format!("Unsupported CLI provider: {}", provider));
    }

    // Check if total_assistant_text is empty
    if total_assistant_text.trim().is_empty() && all_tool_results.is_empty() {
        let err_msg = "Antigravity/CLI command completed without generating a response. Please verify model availability or run 'agy' in terminal.";
        crate::emit_to_session_bg(app, session_id,
            "chat-error",
            ErrorEvent {
                request_id: request_id.to_string(),
                session_id: session_id.to_string(),
                error: err_msg.to_string(),
            },
        );
        return Err(err_msg.to_string());
    }

    // Persist assistant message to UserDB
    let assistant_msg_id = format!("msg_{}", &Uuid::new_v4().to_string().replace('-', "")[..12]);
    let tool_calls_json = if all_tool_results.is_empty() {
        None
    } else {
        Some(json!(all_tool_results).to_string())
    };

    let sender_agent_id = active_bot.map(|b| b.id.clone());
    let sender_name = active_bot.map(|b| b.name.clone());
    conn.execute(
        "INSERT INTO agent_chat_messages (id, session_id, role, content, tool_calls_json, sender_agent_id, sender_name, created_at) \
         VALUES (?1, ?2, 'assistant', ?3, ?4, ?5, ?6, strftime('%s','now'))",
        crate::turso_params![
            assistant_msg_id,
            session_id.to_string(),
            total_assistant_text.clone(),
            tool_calls_json.clone(),
            sender_agent_id,
            sender_name
        ],
    )
    .await
    .map_err(|e| e.to_string())?;

    // Token & Cost accounting for CLI runs (tracked at model rates for accurate business analytics)
    let prompt_tokens = estimate_tokens(&system_prompt) + estimate_tokens(message);
    let completion_tokens = estimate_tokens(&total_assistant_text)
        + if let Some(ref tj) = tool_calls_json { estimate_tokens(tj) } else { 0 };
    let total_turn_tokens = prompt_tokens + completion_tokens;
    let eff_model = model.unwrap_or(provider);
    let (prompt_cost, completion_cost, reasoning_cost, turn_cost) =
        estimate_cost_breakdown(eff_model, provider, prompt_tokens, completion_tokens, 0);
    let preview = if total_assistant_text.chars().count() > 120 {
        format!("{}...", total_assistant_text.chars().take(117).collect::<String>())
    } else {
        total_assistant_text.clone()
    };
    let tool_count = all_tool_results.len() as i64;

    let _ = conn.execute(
        "UPDATE agent_chat_sessions SET \
            model = COALESCE(?2, model), \
            provider = COALESCE(?3, provider), \
            mode = 'cli', \
            cli_resume_ref = COALESCE(?4, cli_resume_ref), \
            prompt_tokens = prompt_tokens + ?5, \
            completion_tokens = completion_tokens + ?6, \
            total_tokens = total_tokens + ?7, \
            total_cost = total_cost + ?8, \
            message_count = message_count + 1, \
            tool_call_count = tool_call_count + ?9, \
            last_message_preview = ?10, \
            prompt_cost = prompt_cost + ?11, \
            completion_cost = completion_cost + ?12, \
            reasoning_cost = reasoning_cost + ?13, \
            updated_at = strftime('%s','now') \
         WHERE id = ?1",
        crate::turso_params![
            session_id.to_string(),
            eff_model.to_string(),
            provider.to_string(),
            captured_resume_ref,
            prompt_tokens,
            completion_tokens,
            total_turn_tokens,
            turn_cost,
            tool_count,
            preview,
            prompt_cost,
            completion_cost,
            reasoning_cost,
        ],
    ).await;

    if let Some(bot) = active_bot {
        crate::commands::agents::tasks::rollup_agent_totals(&conn, &profile_id, &bot.id).await;
    }

    let _ = aggregate_agent_analytics(&conn, &profile_id).await;

    let sender_agent_id_ev = active_bot.map(|b| b.id.clone());
    let sender_name_ev = active_bot.map(|b| b.name.clone());
    let sender_slug_ev = active_bot.and_then(|b| b.slug.clone());

    // Emit chat-done event
    crate::emit_to_session_bg(app, session_id,
        "chat-done",
        DoneEvent {
            request_id: request_id.to_string(),
            session_id: session_id.to_string(),
            content: total_assistant_text,
            tool_results: all_tool_results,
            sender_agent_id: sender_agent_id_ev,
            sender_name: sender_name_ev,
            sender_slug: sender_slug_ev,
            total_tokens: Some(total_turn_tokens),
            total_cost: Some(turn_cost),
            delegated_tokens: None,
            delegated_cost: None,
        },
    );

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_build_claude_persistent_args_no_prompt_flag() {
        let mcp_cfg = PathBuf::from("/tmp/claude_mcp.json");

        // Persistent args must NOT contain "-p" (prompt is sent via stdin).
        let args = build_claude_persistent_args(
            &mcp_cfg,
            Some("cli:claude:claude-5-sonnet"),
            Some("high"),
            "System instructions",
            None,
        );
        assert!(!args.contains(&"-p".to_string()), "Persistent args must not include -p");
        assert!(
            args.contains(&"--input-format".to_string()),
            "Persistent args must include --input-format"
        );
        assert!(
            args.iter().any(|a| a == "stream-json"),
            "Persistent args must include stream-json"
        );
        assert!(args.contains(&"--output-format".to_string()));
        assert!(args.contains(&"--model".to_string()));
        assert!(args.contains(&"sonnet".to_string()));

        // With resume ref.
        let args_resume = build_claude_persistent_args(
            &mcp_cfg,
            Some("cli:claude:claude-5-sonnet"),
            None,
            "System instructions",
            Some("d2301b40-939e-44bb-b5bb-3f3c496da1b1"),
        );
        let resume_idx = args_resume
            .iter()
            .position(|r| r == "--resume")
            .expect("Must contain --resume");
        assert_eq!(
            args_resume[resume_idx + 1],
            "d2301b40-939e-44bb-b5bb-3f3c496da1b1"
        );
    }

    #[test]
    fn test_normalize_claude_model_name() {
        assert_eq!(normalize_claude_model_name("default"), None);
        // 5.6 generation
        assert_eq!(normalize_claude_model_name("claude-sonnet-5-6"), Some("sonnet-5-6".to_string()));
        assert_eq!(normalize_claude_model_name("sonnet-5.6"), Some("sonnet-5-6".to_string()));
        assert_eq!(normalize_claude_model_name("claude-opus-5-6"), Some("opus-5-6".to_string()));
        assert_eq!(normalize_claude_model_name("opus-5.6"), Some("opus-5-6".to_string()));
        // 5.5 generation
        assert_eq!(normalize_claude_model_name("claude-haiku-5-5"), Some("haiku".to_string()));
        assert_eq!(normalize_claude_model_name("haiku"), Some("haiku".to_string()));
        assert_eq!(normalize_claude_model_name("claude-sonnet-5-5"), Some("sonnet-5-5".to_string()));
        assert_eq!(normalize_claude_model_name("sonnet-5.5"), Some("sonnet-5-5".to_string()));
        assert_eq!(normalize_claude_model_name("claude-opus-5-5"), Some("opus-5-5".to_string()));
        assert_eq!(normalize_claude_model_name("opus-5.5"), Some("opus-5-5".to_string()));
        // 5.x generation
        assert_eq!(normalize_claude_model_name("claude-fable-5-2"), Some("fable-5-2".to_string()));
        assert_eq!(normalize_claude_model_name("claude-5-2-fable"), Some("fable-5-2".to_string()));
        assert_eq!(normalize_claude_model_name("fable-5.2"), Some("fable-5-2".to_string()));
        assert_eq!(normalize_claude_model_name("claude-5-1-fable"), Some("fable".to_string()));
        assert_eq!(normalize_claude_model_name("fable"), Some("fable".to_string()));
        assert_eq!(normalize_claude_model_name("claude-5-sonnet"), Some("sonnet".to_string()));
        assert_eq!(normalize_claude_model_name("sonnet"), Some("sonnet".to_string()));
        // 4.x generation
        assert_eq!(normalize_claude_model_name("sonnet-4.6"), Some("sonnet".to_string()));
        assert_eq!(normalize_claude_model_name("sonnet-4.6-1m"), Some("sonnet".to_string()));
        assert_eq!(normalize_claude_model_name("claude-opus-4-8"), Some("opus".to_string()));
        assert_eq!(normalize_claude_model_name("claude-haiku-4-5"), Some("haiku-4-5".to_string()));
        assert_eq!(normalize_claude_model_name("haiku-4.5"), Some("haiku-4-5".to_string()));
    }

    #[test]
    fn test_normalize_codex_model_name() {
        assert_eq!(normalize_codex_model_name("default"), "gpt-5.6-luna");
        assert_eq!(normalize_codex_model_name("gpt-6.3-astra"), "gpt-6.3-astra");
        assert_eq!(normalize_codex_model_name("astra"), "gpt-6.3-astra");
        assert_eq!(normalize_codex_model_name("gpt-6.2-astra"), "gpt-6.2-astra");
        assert_eq!(normalize_codex_model_name("gpt-6.2-sol"), "gpt-6.2-sol");
        assert_eq!(normalize_codex_model_name("sol"), "gpt-6.2-sol");
        assert_eq!(normalize_codex_model_name("gpt-6.1-terra"), "gpt-6.1-terra");
        assert_eq!(normalize_codex_model_name("gpt-6-luna"), "gpt-6-luna");
        assert_eq!(normalize_codex_model_name("gpt-5.6-terra"), "gpt-5.6-terra");
        assert_eq!(normalize_codex_model_name("gpt-5.6-luna"), "gpt-5.6-luna");
        assert_eq!(normalize_codex_model_name("gpt-5.5"), "gpt-5.5");
        assert_eq!(normalize_codex_model_name("other"), "gpt-5.6-luna");
    }

    #[test]
    fn test_normalize_agy_model_name() {
        assert_eq!(normalize_agy_model_name("gemini-4-hydrogen", Some("low")), "gemini-4-hydrogen-low");
        assert_eq!(normalize_agy_model_name("gemini-4-hydrogen", Some("medium")), "gemini-4-hydrogen-medium");
        assert_eq!(normalize_agy_model_name("gemini-4-hydrogen", Some("high")), "gemini-4-hydrogen-high");
        assert_eq!(normalize_agy_model_name("gemini-4-hydrogen", Some("extra")), "gemini-4-hydrogen-xhigh");
        assert_eq!(normalize_agy_model_name("gemini-helium", Some("low")), "gemini-helium-low");
        assert_eq!(normalize_agy_model_name("gemini-4-helium", Some("extra")), "gemini-helium-xhigh");
        assert_eq!(normalize_agy_model_name("gemini-4-carbon", Some("medium")), "gemini-4-carbon-medium");
        assert_eq!(normalize_agy_model_name("gemini-4-carbon", Some("high")), "gemini-4-carbon-high");
        assert_eq!(normalize_agy_model_name("gemini-4-neon", Some("extra")), "gemini-4-neon-xhigh");
        assert_eq!(normalize_agy_model_name("claude-sonnet-5-6", Some("low")), "claude-sonnet-5-6-low");
        assert_eq!(normalize_agy_model_name("claude-opus-5-6", Some("max")), "claude-opus-5-6-max");
        assert_eq!(normalize_agy_model_name("claude-sonnet-5-5", Some("low")), "claude-sonnet-5-5-low");
        assert_eq!(normalize_agy_model_name("claude-opus-5-5", Some("max")), "claude-opus-5-5-max");
    }

    #[test]
    fn test_extract_cli_model_name() {
        assert_eq!(extract_cli_model_name(Some("cli:claude:claude-5-sonnet")), Some("claude-5-sonnet"));
        assert_eq!(extract_cli_model_name(Some("cli:claude:claude-haiku-5-5")), Some("claude-haiku-5-5"));
        assert_eq!(extract_cli_model_name(Some("cli:codex:gpt-5.6-terra")), Some("gpt-5.6-terra"));
        assert_eq!(extract_cli_model_name(Some("cli:antigravity:gemini-3.8-flash")), Some("gemini-3.8-flash"));
        assert_eq!(extract_cli_model_name(Some("cli:claude")), None);
        assert_eq!(extract_cli_model_name(None), None);
    }

    #[test]
    fn test_build_codex_args_fresh_turn() {
        let ws = PathBuf::from("/tmp/ws");
        let args = build_codex_args(
            &ws,
            "/usr/bin/businesskit",
            "prof_123",
            Some("cli:codex:gpt-5.6-terra"),
            Some("medium"),
            None,
            "Hello world",
        );

        assert_eq!(args[0], "exec");
        assert_ne!(args[1], "resume", "Fresh turn should NOT have resume subcommand");
        assert_eq!(args[1], "--json");
        assert!(args.contains(&"--skip-git-repo-check".to_string()));
        assert!(args.contains(&"--dangerously-bypass-approvals-and-sandbox".to_string()));
        assert!(!args.contains(&"--ephemeral".to_string()), "Codex should not have --ephemeral");
        assert_eq!(args.last().unwrap(), "Hello world");
    }

    #[test]
    fn test_build_codex_args_resume_turn() {
        let ws = PathBuf::from("/tmp/ws");
        let thread_id = "01a0bb22-699f-7690-94c2-f3bfe53f4961";
        let args = build_codex_args(
            &ws,
            "/usr/bin/businesskit",
            "prof_123",
            Some("cli:codex:gpt-5.6-terra"),
            Some("high"),
            Some(thread_id),
            "What was my secret code?",
        );

        assert_eq!(args[0], "exec");
        assert_eq!(args[1], "resume", "Resume turn MUST have resume subcommand");
        assert_eq!(args[2], "--json");
        // thread_id must be present right before the prompt message
        let len = args.len();
        assert_eq!(args[len - 2], thread_id, "Thread ID must be second-to-last arg");
        assert_eq!(args[len - 1], "What was my secret code?", "Prompt must be last arg");
    }

    #[test]
    fn test_build_claude_args_fresh_and_resume() {
        let mcp_cfg = PathBuf::from("/tmp/claude_mcp.json");
        
        // Fresh turn (no resume ref)
        let fresh_args = build_claude_args(
            &mcp_cfg,
            Some("cli:claude:claude-5-sonnet"),
            Some("high"),
            "System instructions",
            None,
            "Hello fresh",
        );
        assert!(!fresh_args.contains(&"--resume".to_string()));
        assert!(fresh_args.contains(&"-p".to_string()));
        assert!(fresh_args.contains(&"--model".to_string()));
        assert!(fresh_args.contains(&"sonnet".to_string()));

        // Resume turn
        let resume_args = build_claude_args(
            &mcp_cfg,
            Some("cli:claude:claude-5-sonnet"),
            None,
            "System instructions",
            Some("d2301b40-939e-44bb-b5bb-3f3c496da1b1"),
            "Hello resumed",
        );
        let resume_idx = resume_args.iter().position(|r| r == "--resume").expect("Must contain --resume");
        assert_eq!(resume_args[resume_idx + 1], "d2301b40-939e-44bb-b5bb-3f3c496da1b1");
    }

    #[test]
    fn test_build_agy_args_fresh_and_resume() {
        // Fresh turn — uses gemini-4-hydrogen (default)
        let fresh_args = build_agy_args(
            Some("cli:antigravity:gemini-4-hydrogen"),
            Some("low"),
            None,
            "Hello fresh agy",
        );
        assert!(!fresh_args.contains(&"--conversation".to_string()));
        assert!(fresh_args.contains(&"-p".to_string()));
        assert!(fresh_args.contains(&"--model".to_string()));
        assert!(fresh_args.contains(&"gemini-4-hydrogen-low".to_string()));

        // Resume turn
        let resume_args = build_agy_args(
            Some("cli:antigravity:gemini-4-hydrogen"),
            None,
            Some("3815df83-a2a0-4d8f-a66d-b7f312a8643e"),
            "Hello resumed agy",
        );
        let conv_idx = resume_args.iter().position(|r| r == "--conversation").expect("Must contain --conversation");
        assert_eq!(resume_args[conv_idx + 1], "3815df83-a2a0-4d8f-a66d-b7f312a8643e");
    }

    #[test]
    fn test_enrich_child_env_strips_anthropic_api_keys() {
        // Simulate parent environment having ANTHROPIC_API_KEY and ANTHROPIC_AUTH_TOKEN set
        std::env::set_var("ANTHROPIC_API_KEY", "sk-ant-test-key-should-be-stripped");
        std::env::set_var("ANTHROPIC_AUTH_TOKEN", "ant-auth-token-should-be-stripped");

        let mut cmd = Command::new("env");
        enrich_child_env(&mut cmd);

        // Run the command to inspect the actual environment received by the spawned child process
        let output = cmd.output().expect("Failed to execute env command");
        let stdout = String::from_utf8_lossy(&output.stdout);

        assert!(
            !stdout.contains("ANTHROPIC_API_KEY"),
            "ANTHROPIC_API_KEY must not be present in spawned child process environment"
        );
        assert!(
            !stdout.contains("ANTHROPIC_AUTH_TOKEN"),
            "ANTHROPIC_AUTH_TOKEN must not be present in spawned child process environment"
        );
    }

    #[test]
    fn test_agy_profile_switch_and_isolation_in_one_session() {
        let state = Mutex::new(AgyMcpState::default());
        let mut registrations: Vec<String> = Vec::new();
        let release = |st: &Mutex<AgyMcpState>, pid: &str| {
            let mut g = st.lock().unwrap();
            if g.active_profile.as_deref() == Some(pid) {
                g.active_count = g.active_count.saturating_sub(1);
                if g.active_count == 0 {
                    g.active_profile = None;
                }
            }
        };

        // 1. Open client A
        acquire_agy_mcp_profile_guard(&state, "client_a", |pid| {
            registrations.push(pid.to_string());
            Ok(())
        })
        .expect("client A acquires guard");
        assert_eq!(registrations, vec!["client_a"]);

        // 2. Trying to open client B while A is active MUST fail closed
        let err = acquire_agy_mcp_profile_guard(&state, "client_b", |pid| {
            registrations.push(pid.to_string());
            Ok(())
        })
        .expect_err("client B must be blocked while client A is active");
        assert!(err.contains("client_a") && err.contains("client_b"));
        assert_eq!(registrations, vec!["client_a"]);

        // 3. Second concurrent session for client A succeeds without re-registering
        acquire_agy_mcp_profile_guard(&state, "client_a", |pid| {
            registrations.push(pid.to_string());
            Ok(())
        })
        .expect("second client A session allowed");
        assert_eq!(registrations, vec!["client_a"]);

        // 4. Releasing only one A session still blocks client B
        release(&state, "client_a");
        assert!(acquire_agy_mcp_profile_guard(&state, "client_b", |pid| {
            registrations.push(pid.to_string());
            Ok(())
        })
        .is_err());

        // 5. After all A sessions finish, client B acquires guard and re-registers
        release(&state, "client_a");
        acquire_agy_mcp_profile_guard(&state, "client_b", |pid| {
            registrations.push(pid.to_string());
            Ok(())
        })
        .expect("client B acquires guard after A finishes");
        assert_eq!(registrations, vec!["client_a", "client_b"]);
        assert_eq!(
            state.lock().unwrap().registered_profile.as_deref(),
            Some("client_b")
        );

        // 6. Empty profile_id is rejected
        release(&state, "client_b");
        assert!(acquire_agy_mcp_profile_guard(&state, "  ", |_| Ok(())).is_err());
    }
}


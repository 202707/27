//! Workspace Scaffolding & Dynamic Sync for BusinessKit Autonomous Agents.
//!
//! Clones and updates directly from https://github.com/businesskitai/businesskit-agent
//! into `~/.businesskit/profiles/{profile_id}/workspace/`.
//!
//! SAFETY GUARANTEES:
//! 1. Custom skills (e.g. `skills/my-custom-skill/`) are untracked by Git -> NEVER deleted.
//! 2. Custom slash commands (`commands/my-command.md`) are untracked -> NEVER deleted.
//! 3. `context/*.md` (business persona, brand voice, about-me) -> Snapshotted in-memory and restored on pull.
//! 4. `memory/` and `output/` -> Git-ignored -> NEVER touched.
//! 5. Always syncs directly from the real `businesskit-agent` Git repository (no hardcoded templates).

use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::Mutex;
use serde_json::json;
use log::{info, warn};

static SESSION_SYNCED_PROFILES: Mutex<Option<HashSet<String>>> = Mutex::new(None);
static SESSION_SKIP_WARNINGS: Mutex<Option<HashMap<String, String>>> = Mutex::new(None);

fn snapshot_dir_recursive(base: &Path, dir: &Path, out: &mut HashMap<PathBuf, Vec<u8>>) {
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let p = entry.path();
            if p.is_dir() {
                snapshot_dir_recursive(base, &p, out);
            } else if p.is_file() {
                if let (Ok(rel), Ok(bytes)) = (p.strip_prefix(base), fs::read(&p)) {
                    out.insert(rel.to_path_buf(), bytes);
                }
            }
        }
    }
}

pub const AGENT_REPO_URL: &str = "https://github.com/businesskitai/businesskit-agent.git";

/// Finds the git binary across standard PATH and common system locations.
pub fn find_git_binary() -> Option<PathBuf> {
    // 1. Try PATH
    if let Ok(output) = Command::new("git").arg("--version").output() {
        if output.status.success() {
            return Some(PathBuf::from("git"));
        }
    }

    // 2. Common platform-specific locations
    let candidates = [
        "/usr/bin/git",
        "/usr/local/bin/git",
        "/opt/homebrew/bin/git",
        "C:\\Program Files\\Git\\bin\\git.exe",
        "C:\\Program Files\\Git\\cmd\\git.exe",
    ];

    for candidate in candidates {
        let p = PathBuf::from(candidate);
        if p.exists() {
            return Some(p);
        }
    }

    None
}

/// Recursively copies a directory, selectively preserving existing files in specified folder names.
fn copy_dir_all(src: &Path, dst: &Path, preserve_existing_in: &[&str]) -> std::io::Result<()> {
    fs::create_dir_all(dst)?;
    for entry in fs::read_dir(src)? {
        let entry = entry?;
        let from = entry.path();
        let to = dst.join(entry.file_name());
        let file_name = entry.file_name().to_string_lossy().to_string();

        if from.is_dir() {
            let should_preserve = preserve_existing_in.iter().any(|p| *p == file_name);
            if should_preserve && to.exists() {
                copy_missing_only(&from, &to)?;
            } else {
                copy_dir_all(&from, &to, preserve_existing_in)?;
            }
        } else {
            let is_in_preserve = preserve_existing_in.iter().any(|p| *p == file_name);
            if !(is_in_preserve && to.exists()) {
                fs::copy(&from, &to)?;
            }
        }
    }
    Ok(())
}

/// Copies only files that do not exist at destination.
fn copy_missing_only(src: &Path, dst: &Path) -> std::io::Result<()> {
    fs::create_dir_all(dst)?;
    for entry in fs::read_dir(src)? {
        let entry = entry?;
        let from = entry.path();
        let to = dst.join(entry.file_name());
        if from.is_dir() {
            copy_missing_only(&from, &to)?;
        } else if !to.exists() {
            fs::copy(&from, &to)?;
        }
    }
    Ok(())
}

/// Clones or pulls the businesskit-agent repository into `workspace`.
///
/// Ensures user customizations to `context/`, `memory/`, and custom skills are preserved.
pub fn sync_repo_from_github(workspace: &Path) -> Result<String, String> {
    sync_repo_from_url(workspace, AGENT_REPO_URL)
}

/// Clones or pulls the given agent Git repository URL into `workspace`.
///
/// Ensures user customizations to `context/`, `memory/`, and custom skills are preserved.
fn sync_repo_from_url(workspace: &Path, repo_url: &str) -> Result<String, String> {
    let git_bin = find_git_binary()
        .ok_or_else(|| "Git binary not found on system PATH".to_string())?;

    fs::create_dir_all(workspace)
        .map_err(|e| format!("Failed to create workspace directory: {}", e))?;

    let git_dir = workspace.join(".git");

    if git_dir.exists() {
        // --- SAFE UPDATE MODE (never discard user edits to tracked files or local commits) ---
        let ws_str = workspace
            .to_str()
            .ok_or_else(|| "Workspace path is not valid UTF-8".to_string())?;

        // 1. Check for local edits to tracked files; skip update and warn rather than overwriting.
        let status_res = Command::new(&git_bin)
            .args(["-C", ws_str, "status", "--porcelain", "--untracked-files=no"])
            .output()
            .map_err(|e| format!("Failed to execute git status: {}", e))?;
        if !status_res.status.success() {
            return Err(format!(
                "Git status failed: {}",
                String::from_utf8_lossy(&status_res.stderr)
            ));
        }
        let dirty_tracked = String::from_utf8_lossy(&status_res.stdout).trim().to_string();
        if !dirty_tracked.is_empty() {
            let files = dirty_tracked.lines().collect::<Vec<_>>().join(", ");
            let msg = format!(
                "Skipped workspace update: local edits to tracked file(s) blocked updating businesskit-agent ({}). This workspace may be missing security fixes from the latest release. To update, commit, stash, or revert those files (or move custom notes into untracked files), then restart the session or click Sync Workspace.",
                files
            );
            warn!("{}", msg);
            return Err(msg);
        }

        // 2. Fetch latest changes from remote (no --depth 1 so fast-forward check is exact).
        let fetch_res = Command::new(&git_bin)
            .args(["-C", ws_str, "fetch", "origin", "main"])
            .output()
            .map_err(|e| format!("Failed to execute git fetch: {}", e))?;
        if !fetch_res.status.success() {
            return Err(format!(
                "Git fetch failed: {}",
                String::from_utf8_lossy(&fetch_res.stderr)
            ));
        }

        // 3. Check if already up to date.
        let local_head = Command::new(&git_bin)
            .args(["-C", ws_str, "rev-parse", "HEAD"])
            .output()
            .map_err(|e| format!("Failed to read HEAD: {}", e))?;
        let remote_head = Command::new(&git_bin)
            .args(["-C", ws_str, "rev-parse", "origin/main"])
            .output()
            .map_err(|e| format!("Failed to read origin/main: {}", e))?;
        if local_head.status.success()
            && remote_head.status.success()
            && local_head.stdout == remote_head.stdout
        {
            info!("Agent workspace already up to date with {}", repo_url);
            return Ok("Agent workspace already up to date".to_string());
        }

        // 4. Snapshot user context files (including nested subdirectories) before fast-forwarding.
        let context_dir = workspace.join("context");
        let mut context_snapshot: HashMap<PathBuf, Vec<u8>> = HashMap::new();
        if context_dir.exists() {
            snapshot_dir_recursive(&context_dir, &context_dir, &mut context_snapshot);
        }

        // 5. Fast-forward ONLY (refuses if the workspace has local commits or diverged history).
        let merge_res = Command::new(&git_bin)
            .args(["-C", ws_str, "merge", "--ff-only", "origin/main"])
            .output()
            .map_err(|e| format!("Failed to execute git merge --ff-only: {}", e))?;
        if !merge_res.status.success() {
            let local_tip = Command::new(&git_bin)
                .args(["-C", ws_str, "log", "-n", "1", "--oneline"])
                .output()
                .ok()
                .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string())
                .filter(|s| !s.is_empty())
                .unwrap_or_else(|| "local branch".to_string());
            let msg = format!(
                "Skipped workspace update: local commit(s) or diverged history blocked fast-forwarding businesskit-agent (HEAD: {}). This workspace may be missing security fixes from the latest release. To update, back up your local commits and reset or re-sync to origin/main, then restart the session or click Sync Workspace.",
                local_tip
            );
            warn!("{}", msg);
            return Err(msg);
        }

        // 6. Restore user customized context files (including nested dirs)
        if !context_snapshot.is_empty() {
            for (rel_path, bytes) in context_snapshot {
                let dest = context_dir.join(rel_path);
                if let Some(parent) = dest.parent() {
                    let _ = fs::create_dir_all(parent);
                }
                let _ = fs::write(dest, bytes);
            }
        }

        info!("Agent workspace updated cleanly from {}", repo_url);
        Ok("Updated agent workspace from GitHub successfully".to_string())
    } else {
        // --- INITIAL CLONE MODE ---
        let is_empty = fs::read_dir(workspace)
            .map(|mut i| i.next().is_none())
            .unwrap_or(true);

        if is_empty {
            // Direct clone into empty workspace
            let clone_res = Command::new(&git_bin)
                .args(["clone", "--depth", "1", repo_url, workspace.to_str().unwrap()])
                .output()
                .map_err(|e| format!("Failed to execute git clone: {}", e))?;

            if !clone_res.status.success() {
                return Err(format!(
                    "Git clone failed: {}",
                    String::from_utf8_lossy(&clone_res.stderr)
                ));
            }
        } else {
            // Non-empty directory: clone into temp directory, then overlay files safely
            let temp_dir = std::env::temp_dir().join(format!("bk_clone_{}", uuid::Uuid::new_v4()));
            let clone_res = Command::new(&git_bin)
                .args(["clone", "--depth", "1", repo_url, temp_dir.to_str().unwrap()])
                .output()
                .map_err(|e| format!("Failed to clone to temp dir: {}", e))?;

            if !clone_res.status.success() {
                let _ = fs::remove_dir_all(&temp_dir);
                return Err(format!(
                    "Git clone failed: {}",
                    String::from_utf8_lossy(&clone_res.stderr)
                ));
            }

            // Copy all files into workspace preserving existing context/ and memory/
            let copy_res = copy_dir_all(&temp_dir, workspace, &["context", "memory"]);
            let _ = fs::remove_dir_all(&temp_dir);
            copy_res.map_err(|e| format!("Failed to overlay cloned repo into workspace: {}", e))?;
        }

        info!("Agent workspace cloned from {}", repo_url);
        Ok("Cloned agent repository into workspace".to_string())
    }
}

/// Formats the root system prompt with canonical repository links.
pub fn format_workspace_prompt(system_prompt: &str) -> String {
    format!(
        "# BusinessKit Agent Workspace\n         # Repository & Skill Catalog: https://github.com/businesskitai/businesskit-agent\n\n         {}\n",
        system_prompt
    )
}

/// Safely updates an existing workspace's `businesskit-agent` clone at most once per
/// app session per profile (keeping user `context/`, `memory/`, `output/`, custom
/// skills/commands, and `.env` vars intact), and always refreshes `.env` (`PROFILE_ID`,
/// no Turso tokens) and the `"businesskit"` MCP config entry.
/// Returns `Ok(Some(warning))` when the update was skipped due to local edits/commits
/// so the app and terminal can show a visible warning.
pub fn update_existing_workspace_once_per_session(
    workspace: &Path,
    profile_id: &str,
    system_prompt: &str,
) -> Result<Option<String>, String> {
    let should_sync = {
        let mut guard = SESSION_SYNCED_PROFILES
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        let set = guard.get_or_insert_with(HashSet::new);
        if workspace.join(".git").exists() && set.insert(profile_id.to_string()) {
            true
        } else {
            false
        }
    };

    let mut warning_msg: Option<String> = None;
    if should_sync {
        if let Err(err) = sync_repo_from_github(workspace) {
            warn!(
                "Could not update existing businesskit-agent clone for profile '{}': {}",
                profile_id, err
            );
            if err.starts_with("Skipped workspace update:") {
                let mut wguard = SESSION_SKIP_WARNINGS
                    .lock()
                    .unwrap_or_else(|e| e.into_inner());
                wguard
                    .get_or_insert_with(HashMap::new)
                    .insert(profile_id.to_string(), err.clone());
                warning_msg = Some(err);
            }
        } else {
            let mut wguard = SESSION_SKIP_WARNINGS
                .lock()
                .unwrap_or_else(|e| e.into_inner());
            if let Some(map) = wguard.as_mut() {
                map.remove(profile_id);
            }
            let _ = scaffold_workspace_mirrors_and_configs(workspace, profile_id, system_prompt);
        }
    } else {
        let wguard = SESSION_SKIP_WARNINGS
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        warning_msg = wguard.as_ref().and_then(|m| m.get(profile_id).cloned());
    }

    ensure_workspace_env_and_mcp(workspace, profile_id)?;
    Ok(warning_msg)
}

/// Fully scaffolds the agent workspace for a given profile.
///
/// Always syncs from the real `businesskit-agent` Git repository (`AGENT_REPO_URL`),
/// then mirrors commands/skills and generates MCP & instruction files.
pub fn scaffold_profile_workspace(
    workspace: &Path,
    profile_id: &str,
    system_prompt: &str,
) -> Result<(), String> {
    fs::create_dir_all(workspace)
        .map_err(|e| format!("Failed to create workspace directory: {}", e))?;

    // 1. Always sync from the real businesskit-agent GitHub repository
    if let Err(err) = sync_repo_from_github(workspace) {
        warn!(
            "Failed to sync real agent repository ({}) for workspace {}: {}",
            AGENT_REPO_URL,
            workspace.display(),
            err
        );
    }

    scaffold_workspace_mirrors_and_configs(workspace, profile_id, system_prompt)
}

const STRIPPED_TURSO_SECRET_KEYS: &[&str] = &[
    "TURSO_AUTH_TOKEN",
    "TURSO_TOKEN",
    "BK_TURSO_TOKEN",
    "TURSO_READ_ONLY_TOKEN",
    "TURSO_RO_TOKEN",
    "TURSO_DATABASE_URL",
    "TURSO_URL",
    "BK_TURSO_URL",
];

fn redact_turso_secrets_in_env(raw: &str) -> String {
    let mut out: Vec<String> = Vec::new();
    for line in raw.lines() {
        let trimmed = line.trim();
        let has_export = trimmed.starts_with("export ");
        let body = trimmed.strip_prefix("export ").unwrap_or(trimmed);
        if let Some((k, _)) = body.split_once('=') {
            let key = k.trim();
            if STRIPPED_TURSO_SECRET_KEYS.contains(&key) {
                if has_export {
                    out.push(format!("export {}=<redacted>", key));
                } else {
                    out.push(format!("{}=<redacted>", key));
                }
                continue;
            }
        }
        out.push(line.to_string());
    }
    if raw.ends_with('\n') || !out.is_empty() {
        format!("{}\n", out.join("\n"))
    } else {
        String::new()
    }
}

fn validate_workspace_profile_id(profile_id: &str) -> Result<String, String> {
    let trimmed = profile_id.trim();
    if trimmed.is_empty() {
        return Err("profile_id must be non-empty".to_string());
    }
    if (trimmed.contains("${") && trimmed.contains('}'))
        || (trimmed.contains("{{") && trimmed.contains("}}"))
    {
        return Err(format!(
            "profile_id '{}' contains an unexpanded placeholder",
            trimmed
        ));
    }
    Ok(trimmed.to_string())
}

/// Updates only the `"businesskit"` entry inside an MCP JSON config file,
/// preserving all other configured servers and top-level keys.
fn upsert_businesskit_mcp_entry(
    path: &Path,
    servers_key: &str,
    entry: serde_json::Value,
) -> Result<(), String> {
    let mut root: serde_json::Map<String, serde_json::Value> = if path.exists() {
        let raw = fs::read_to_string(path)
            .map_err(|e| format!("Failed to read MCP config {}: {}", path.display(), e))?;
        if raw.trim().is_empty() {
            serde_json::Map::new()
        } else {
            let parsed: serde_json::Value = serde_json::from_str(&raw).map_err(|e| {
                format!(
                    "Refusing to overwrite invalid JSON in MCP config {}: {}",
                    path.display(),
                    e
                )
            })?;
            parsed
                .as_object()
                .cloned()
                .ok_or_else(|| {
                    format!(
                        "Refusing to overwrite non-object MCP config {}",
                        path.display()
                    )
                })?
        }
    } else {
        serde_json::Map::new()
    };

    let servers_val = root
        .entry(servers_key.to_string())
        .or_insert_with(|| serde_json::Value::Object(serde_json::Map::new()));
    let servers_map = servers_val.as_object_mut().ok_or_else(|| {
        format!(
            "Refusing to overwrite non-object '{}' field in {}",
            servers_key,
            path.display()
        )
    })?;
    servers_map.insert("businesskit".to_string(), entry);

    let out = serde_json::to_string_pretty(&serde_json::Value::Object(root))
        .map_err(|e| format!("Failed to serialize mcp config: {}", e))?;
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    fs::write(path, out)
        .map_err(|e| format!("Failed to write MCP config {}: {}", path.display(), e))?;
    Ok(())
}

/// Ensures `workspace/.env` contains `PROFILE_ID=<id>` and no Turso URL/tokens
/// (backing up any existing `.env` to `.env.bak` before modifying it, and keeping
/// generic user env vars like `DATABASE_URL` and `AUTH_TOKEN` untouched), and
/// updates only the `"businesskit"` entry in workspace MCP configs to invoke the
/// desktop binary with `--mcp --profile <id>`.
/// Safe and idempotent for both new and existing workspaces.
pub fn ensure_workspace_env_and_mcp(workspace: &Path, profile_id: &str) -> Result<(), String> {
    let clean_profile_id = validate_workspace_profile_id(profile_id)?;
    fs::create_dir_all(workspace)
        .map_err(|e| format!("Failed to create workspace directory: {}", e))?;

    // 1. Update `.env`: keep unrelated vars (including DATABASE_URL / AUTH_TOKEN),
    //    strip only Turso/BusinessKit keys, back up to `.env.bak` if changing, set PROFILE_ID.
    let env_path = workspace.join(".env");
    let existing_raw = if env_path.exists() {
        Some(
            fs::read_to_string(&env_path)
                .map_err(|e| format!("Failed to read workspace .env: {}", e))?,
        )
    } else {
        None
    };

    let mut kept_lines: Vec<String> = Vec::new();
    if let Some(ref existing) = existing_raw {
        for line in existing.lines() {
            let trimmed = line.trim();
            let body = trimmed.strip_prefix("export ").unwrap_or(trimmed);
            if let Some((k, _)) = body.split_once('=') {
                let key = k.trim();
                if STRIPPED_TURSO_SECRET_KEYS.contains(&key)
                    || key == "PROFILE_ID"
                    || key == "BK_PROFILE_ID"
                {
                    continue;
                }
            }
            kept_lines.push(line.to_string());
        }
    }
    while kept_lines.last().map(|s| s.trim().is_empty()).unwrap_or(false) {
        kept_lines.pop();
    }
    kept_lines.push(format!("PROFILE_ID={}", clean_profile_id));
    let env_out = format!("{}\n", kept_lines.join("\n"));

    let backup_path = workspace.join(".env.bak");
    if existing_raw.as_deref() != Some(env_out.as_str()) {
        if let Some(ref prev) = existing_raw {
            // Never copy plaintext Turso credentials into `.env.bak`
            let redacted = redact_turso_secrets_in_env(prev);
            fs::write(&backup_path, redacted)
                .map_err(|e| format!("Failed to write redacted workspace .env.bak: {}", e))?;
        }
        fs::write(&env_path, env_out)
            .map_err(|e| format!("Failed to write workspace .env: {}", e))?;
    } else if backup_path.exists() {
        // Scrub any pre-existing unredacted `.env.bak` left by an older build
        if let Ok(bak_raw) = fs::read_to_string(&backup_path) {
            let redacted = redact_turso_secrets_in_env(&bak_raw);
            if redacted != bak_raw {
                fs::write(&backup_path, redacted)
                    .map_err(|e| format!("Failed to redact existing workspace .env.bak: {}", e))?;
            }
        }
    }

    // 2. Update only `"businesskit"` in MCP configs (no Turso env tokens, preserve other servers)
    let current_exe = std::env::current_exe()
        .map_err(|e| format!("Could not get current executable path: {}", e))?;
    let current_exe_str = current_exe.to_string_lossy().to_string();

    let mcp_entry = json!({
        "command": current_exe_str,
        "args": ["--mcp", "--profile", clean_profile_id]
    });

    upsert_businesskit_mcp_entry(&workspace.join(".mcp.json"), "mcpServers", mcp_entry.clone())?;
    upsert_businesskit_mcp_entry(&workspace.join("mcp_config.json"), "mcpServers", mcp_entry.clone())?;
    upsert_businesskit_mcp_entry(
        &workspace.join(".agents").join("mcp_config.json"),
        "mcpServers",
        mcp_entry.clone(),
    )?;
    upsert_businesskit_mcp_entry(
        &workspace.join(".gemini").join("mcp_config.json"),
        "mcpServers",
        mcp_entry.clone(),
    )?;

    let cursor_dir = workspace.join(".cursor");
    if cursor_dir.is_dir() {
        upsert_businesskit_mcp_entry(&cursor_dir.join("mcp.json"), "mcpServers", mcp_entry)?;
    }

    let vscode_dir = workspace.join(".vscode");
    if vscode_dir.is_dir() {
        let vscode_entry = json!({
            "type": "stdio",
            "command": current_exe_str,
            "args": ["--mcp", "--profile", clean_profile_id]
        });
        upsert_businesskit_mcp_entry(&vscode_dir.join("mcp.json"), "servers", vscode_entry)?;
    }

    Ok(())
}

/// Mirrors commands/skills and generates agent rules, instructions, and MCP configs.
fn scaffold_workspace_mirrors_and_configs(
    workspace: &Path,
    profile_id: &str,
    system_prompt: &str,
) -> Result<(), String> {

    let prompt_content = format_workspace_prompt(system_prompt);

    // 2. Mirror commands into .claude/commands/ for Claude Code
    let commands_dir = workspace.join("commands");
    let claude_commands_dir = workspace.join(".claude").join("commands");
    let is_symlink = fs::symlink_metadata(&claude_commands_dir)
        .map(|m| m.file_type().is_symlink())
        .unwrap_or(false);

    if !is_symlink {
        let _ = fs::create_dir_all(&claude_commands_dir);
        if commands_dir.exists() {
            if let Ok(entries) = fs::read_dir(&commands_dir) {
                for entry in entries.flatten() {
                    let p = entry.path();
                    let dest = claude_commands_dir.join(entry.file_name());
                    if p.is_file() && p != dest {
                        let _ = fs::copy(&p, dest);
                    }
                }
            }
        }
    }

    // 3. Mirror skills into .agents/skills/ for Antigravity & SuperConsole
    let skills_dir = workspace.join("skills");
    let agents_skills_dir = workspace.join(".agents").join("skills");
    let _ = fs::create_dir_all(&agents_skills_dir);
    if skills_dir.exists() {
        let _ = copy_dir_all(&skills_dir, &agents_skills_dir, &[]);
    }

    // 4. Antigravity rules (.agents/rules/ and .gemini/rules/)
    let agents_rules = workspace.join(".agents").join("rules");
    let _ = fs::create_dir_all(&agents_rules);
    let _ = fs::write(agents_rules.join("businesskit.md"), &prompt_content);

    let gemini_rules = workspace.join(".gemini").join("rules");
    let _ = fs::create_dir_all(&gemini_rules);
    let _ = fs::write(gemini_rules.join("businesskit.md"), &prompt_content);

    // 5. Write root instruction files
    let _ = fs::write(workspace.join("CLAUDE.md"), &prompt_content);
    let _ = fs::write(workspace.join("AGENTS.md"), &prompt_content);
    let _ = fs::write(workspace.join("GEMINI.md"), &prompt_content);
    let _ = fs::write(workspace.join("instructions.md"), &prompt_content);

    // 6. Write workspace .env (PROFILE_ID only, no Turso tokens) & MCP server configurations
    ensure_workspace_env_and_mcp(workspace, profile_id)?;

    // 7. Ensure output directory exists with marker
    let output_dir = workspace.join("output");
    let _ = fs::create_dir_all(&output_dir);
    let _ = fs::write(output_dir.join(".bk-output-marker"), "BusinessKit Output Artifacts\n");

    Ok(())
}

/// Tauri IPC command to trigger synchronization with the latest businesskit-agent repository.
#[tauri::command]
pub async fn sync_agent_workspace(profile_id: String) -> Result<String, String> {
    let workspace = dirs::home_dir()
        .ok_or_else(|| "Could not find user home directory".to_string())?
        .join(".businesskit")
        .join("profiles")
        .join(&profile_id)
        .join("workspace");

    sync_repo_from_github(&workspace)?;

    // Re-scaffold mirrors and MCP configurations
    let system_prompt = "BusinessKit autonomous business operations";
    scaffold_profile_workspace(&workspace, &profile_id, system_prompt)?;

    Ok(format!(
        "Workspace for profile {} synchronized with {}",
        profile_id, AGENT_REPO_URL
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_find_git_binary() {
        let git = find_git_binary();
        assert!(git.is_some(), "Git should be available on development host");
    }

    #[test]
    fn test_scaffold_creates_mirror_structure_and_preserves_customizations() {
        let git_bin = find_git_binary().expect("Git must be installed for scaffold test");
        let unique_id = uuid::Uuid::new_v4().to_string();
        let remote_repo = std::env::temp_dir().join(format!("bk_test_remote_{}", unique_id));
        let ws = std::env::temp_dir().join(format!("bk_test_ws_{}", unique_id));
        let profile_id = "test-profile-123";
        let prompt = "System prompt test";

        // Create a real local git repository to simulate businesskit-agent
        fs::create_dir_all(remote_repo.join("commands")).unwrap();
        fs::create_dir_all(remote_repo.join("skills").join("billing")).unwrap();
        fs::create_dir_all(remote_repo.join("context")).unwrap();
        fs::write(remote_repo.join("commands").join("create-invoice.md"), "# Create Invoice v1").unwrap();
        fs::write(remote_repo.join("skills").join("billing").join("SKILL.md"), "# Billing v1").unwrap();
        fs::write(remote_repo.join("context").join("business.md"), "Default Business").unwrap();

        let run_git = |dir: &Path, args: &[&str]| {
            let out = Command::new(&git_bin).arg("-C").arg(dir).args(args).output().unwrap();
            assert!(
                out.status.success(),
                "git {:?} failed: {}",
                args,
                String::from_utf8_lossy(&out.stderr)
            );
        };
        run_git(&remote_repo, &["init", "-b", "main"]);
        run_git(&remote_repo, &["config", "user.email", "test@businesskit.test"]);
        run_git(&remote_repo, &["config", "user.name", "Test"]);
        run_git(&remote_repo, &["add", "."]);
        run_git(&remote_repo, &["commit", "-m", "initial"]);

        let remote_url = format!("file://{}", remote_repo.to_str().unwrap());
        sync_repo_from_url(&ws, &remote_url).expect("Initial clone from real git repo should succeed");
        scaffold_workspace_mirrors_and_configs(&ws, profile_id, prompt)
            .expect("Mirror and config scaffolding should succeed");

        assert!(ws.join("CLAUDE.md").exists());
        assert!(ws.join("AGENTS.md").exists());
        assert!(ws.join(".mcp.json").exists());
        assert!(ws.join("commands").join("create-invoice.md").exists());
        assert!(ws.join(".claude").join("commands").join("create-invoice.md").exists());
        assert!(ws.join("skills").join("billing").join("SKILL.md").exists());
        assert!(ws.join(".agents").join("skills").join("billing").join("SKILL.md").exists());
        assert!(ws.join("context").join("business.md").exists());
        assert!(ws.join("output").join(".bk-output-marker").exists());
        let env_after_init = fs::read_to_string(ws.join(".env")).unwrap();
        assert_eq!(env_after_init.trim(), format!("PROFILE_ID={}", profile_id));
        assert!(!env_after_init.contains("TURSO_AUTH_TOKEN"));

        // 1. User adds custom untracked context files (including a nested file)
        //    (Editing a *tracked* file skips the update instead — tested separately below.)
        let custom_biz = ws.join("context").join("user-business.md");
        fs::write(&custom_biz, "Custom Business Content 12345").unwrap();
        let nested_ctx_dir = ws.join("context").join("sub");
        fs::create_dir_all(&nested_ctx_dir).unwrap();
        let nested_ctx = nested_ctx_dir.join("notes.md");
        fs::write(&nested_ctx, "Nested custom context").unwrap();

        // 2. User adds custom skill
        let custom_skill = ws.join("skills").join("my-custom-skill");
        fs::create_dir_all(&custom_skill).unwrap();
        let custom_skill_file = custom_skill.join("SKILL.md");
        fs::write(&custom_skill_file, "Custom Skill Content").unwrap();

        // 3. User adds custom command
        let custom_cmd = ws.join("commands").join("my-custom-cmd.md");
        fs::write(&custom_cmd, "Custom Command Content").unwrap();

        // 4. Upstream repo receives an update
        fs::write(remote_repo.join("skills").join("billing").join("SKILL.md"), "# Billing v2").unwrap();
        run_git(&remote_repo, &["add", "."]);
        run_git(&remote_repo, &["commit", "-m", "update billing skill"]);

        // Run sync + mirror again (simulating update)
        sync_repo_from_url(&ws, &remote_url).expect("Repo update should succeed");
        scaffold_workspace_mirrors_and_configs(&ws, profile_id, prompt).unwrap();

        // Verify upstream update arrived AND custom files are preserved!
        assert_eq!(
            fs::read_to_string(ws.join(".agents").join("skills").join("billing").join("SKILL.md")).unwrap(),
            "# Billing v2"
        );
        assert_eq!(fs::read_to_string(&custom_biz).unwrap(), "Custom Business Content 12345");
        assert_eq!(fs::read_to_string(&nested_ctx).unwrap(), "Nested custom context");
        assert!(custom_skill_file.exists());
        assert_eq!(fs::read_to_string(&custom_skill_file).unwrap(), "Custom Skill Content");
        assert!(custom_cmd.exists());
        assert_eq!(fs::read_to_string(&custom_cmd).unwrap(), "Custom Command Content");

        // Clean up
        let _ = fs::remove_dir_all(&ws);
        let _ = fs::remove_dir_all(&remote_repo);
    }

    #[test]
    fn test_ensure_workspace_env_and_mcp_upgrades_existing_workspace_and_strips_tokens() {
        let unique_id = uuid::Uuid::new_v4().to_string();
        let ws = std::env::temp_dir().join(format!("bk_test_upgrade_ws_{}", unique_id));
        fs::create_dir_all(ws.join(".cursor")).unwrap();
        fs::create_dir_all(ws.join(".vscode")).unwrap();
        let original_env = "CUSTOM_FLAG=1\nDATABASE_URL=postgres://my-app/db\nAUTH_TOKEN=my-app-tok\nTURSO_DATABASE_URL=libsql://secret.turso.io\nTURSO_AUTH_TOKEN=secret-write-tok\nBK_PROFILE_ID=stale\n";
        fs::write(ws.join(".env"), original_env).unwrap();
        fs::write(
            ws.join(".mcp.json"),
            r#"{"mcpServers":{"github":{"command":"npx","args":["-y","@modelcontextprotocol/server-github"]},"businesskit":{"command":"node","args":["bin/businesskit.js"],"env":{"TURSO_AUTH_TOKEN":"secret-write-tok"}}}}"#,
        )
        .unwrap();
        fs::write(
            ws.join(".vscode/mcp.json"),
            r#"{"servers":{"playwright":{"type":"stdio","command":"npx","args":["@playwright/mcp"]},"businesskit":{"type":"stdio","command":"node","args":["bin/businesskit.js"]}}}"#,
        )
        .unwrap();

        ensure_workspace_env_and_mcp(&ws, "prof_new_client").unwrap();

        // `.env.bak` keeps non-secret lines but redacts all Turso secrets
        let backup_content = fs::read_to_string(ws.join(".env.bak")).unwrap();
        assert!(backup_content.contains("CUSTOM_FLAG=1"));
        assert!(backup_content.contains("DATABASE_URL=postgres://my-app/db"));
        assert!(backup_content.contains("AUTH_TOKEN=my-app-tok"));
        assert!(backup_content.contains("TURSO_AUTH_TOKEN=<redacted>"));
        assert!(backup_content.contains("TURSO_DATABASE_URL=<redacted>"));
        assert!(!backup_content.contains("secret-write-tok"));
        assert!(!backup_content.contains("libsql://secret.turso.io"));

        // Walk EVERY file in workspace and assert no token or Turso URL remains anywhere
        fn assert_no_secret_in_tree(dir: &Path) {
            for entry in fs::read_dir(dir).unwrap() {
                let p = entry.unwrap().path();
                if p.is_dir() {
                    assert_no_secret_in_tree(&p);
                } else {
                    let body = fs::read_to_string(&p).unwrap_or_default();
                    assert!(
                        !body.contains("secret-write-tok") && !body.contains("libsql://secret.turso.io"),
                        "Secret leaked in workspace file: {}",
                        p.display()
                    );
                }
            }
        }
        assert_no_secret_in_tree(&ws);

        // Generic user env vars preserved; only Turso/BusinessKit keys stripped
        let env_content = fs::read_to_string(ws.join(".env")).unwrap();
        assert!(env_content.contains("CUSTOM_FLAG=1"));
        assert!(env_content.contains("DATABASE_URL=postgres://my-app/db"));
        assert!(env_content.contains("AUTH_TOKEN=my-app-tok"));
        assert!(env_content.contains("PROFILE_ID=prof_new_client"));
        assert!(!env_content.contains("TURSO_AUTH_TOKEN"));
        assert!(!env_content.contains("TURSO_DATABASE_URL"));
        assert!(!env_content.contains("BK_PROFILE_ID"));

        // Other MCP servers preserved in `.mcp.json`
        let mcp_root: serde_json::Value =
            serde_json::from_str(&fs::read_to_string(ws.join(".mcp.json")).unwrap()).unwrap();
        assert_eq!(mcp_root["mcpServers"]["github"]["command"], "npx");

        for rel in [
            ".mcp.json",
            "mcp_config.json",
            ".agents/mcp_config.json",
            ".gemini/mcp_config.json",
            ".cursor/mcp.json",
        ] {
            let parsed: serde_json::Value =
                serde_json::from_str(&fs::read_to_string(ws.join(rel)).unwrap()).unwrap();
            let args = parsed["mcpServers"]["businesskit"]["args"].as_array().unwrap();
            assert_eq!(args[0], "--mcp");
            assert_eq!(args[1], "--profile");
            assert_eq!(args[2], "prof_new_client");
            assert!(parsed["mcpServers"]["businesskit"]["env"].is_null());
        }

        // Other MCP servers preserved in `.vscode/mcp.json`
        let vs: serde_json::Value =
            serde_json::from_str(&fs::read_to_string(ws.join(".vscode/mcp.json")).unwrap()).unwrap();
        assert_eq!(vs["servers"]["playwright"]["command"], "npx");
        let vs_args = vs["servers"]["businesskit"]["args"].as_array().unwrap();
        assert_eq!(vs_args[0], "--mcp");
        assert_eq!(vs_args[1], "--profile");
        assert_eq!(vs_args[2], "prof_new_client");
        assert!(vs["servers"]["businesskit"]["env"].is_null());

        // Second run is idempotent and does NOT restore plaintext tokens into `.env.bak`
        ensure_workspace_env_and_mcp(&ws, "prof_new_client").unwrap();
        assert_eq!(fs::read_to_string(ws.join(".env.bak")).unwrap(), backup_content);

        // Even if a legacy unredacted `.env.bak` exists, re-running scrubs it
        fs::write(ws.join(".env.bak"), original_env).unwrap();
        ensure_workspace_env_and_mcp(&ws, "prof_new_client").unwrap();
        assert_no_secret_in_tree(&ws);

        assert!(ensure_workspace_env_and_mcp(&ws, "${PROFILE_ID}").is_err());
        assert!(ensure_workspace_env_and_mcp(&ws, "{{PROFILE_ID}}").is_err());
        assert!(ensure_workspace_env_and_mcp(&ws, "   ").is_err());

        // Malformed JSON is rejected instead of wiped
        fs::write(ws.join(".mcp.json"), "{not valid json").unwrap();
        assert!(ensure_workspace_env_and_mcp(&ws, "prof_new_client").is_err());
        assert_eq!(fs::read_to_string(ws.join(".mcp.json")).unwrap(), "{not valid json");

        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn test_sync_skips_when_tracked_skill_is_edited_or_local_commit_exists() {
        let git_bin = find_git_binary().expect("Git must be installed for scaffold test");
        let run_git = |dir: &Path, args: &[&str]| {
            let out = Command::new(&git_bin).arg("-C").arg(dir).args(args).output().unwrap();
            assert!(
                out.status.success(),
                "git {:?} failed: {}",
                args,
                String::from_utf8_lossy(&out.stderr)
            );
        };

        let unique_id = uuid::Uuid::new_v4().to_string();
        let remote_repo = std::env::temp_dir().join(format!("bk_test_safe_remote_{}", unique_id));
        let ws_dirty = std::env::temp_dir().join(format!("bk_test_safe_dirty_{}", unique_id));
        let ws_commit = std::env::temp_dir().join(format!("bk_test_safe_commit_{}", unique_id));

        fs::create_dir_all(remote_repo.join("skills").join("billing")).unwrap();
        let skill_rel = Path::new("skills").join("billing").join("SKILL.md");
        fs::write(remote_repo.join(&skill_rel), "# Billing v1").unwrap();
        run_git(&remote_repo, &["init", "-b", "main"]);
        run_git(&remote_repo, &["config", "user.email", "test@businesskit.test"]);
        run_git(&remote_repo, &["config", "user.name", "Test"]);
        run_git(&remote_repo, &["add", "."]);
        run_git(&remote_repo, &["commit", "-m", "v1"]);
        let remote_url = format!("file://{}", remote_repo.to_str().unwrap());

        // Clone both workspaces at v1
        sync_repo_from_url(&ws_dirty, &remote_url).unwrap();
        sync_repo_from_url(&ws_commit, &remote_url).unwrap();

        // Advance upstream to v2
        fs::write(remote_repo.join(&skill_rel), "# Billing v2 upstream").unwrap();
        run_git(&remote_repo, &["add", "."]);
        run_git(&remote_repo, &["commit", "-m", "v2"]);

        // Case 1: Edited tracked skill file -> update skipped, user edit intact
        fs::write(ws_dirty.join(&skill_rel), "# User custom billing edit").unwrap();
        let err_dirty = sync_repo_from_url(&ws_dirty, &remote_url)
            .expect_err("dirty tracked file must skip update");
        assert!(err_dirty.contains("Skipped workspace update"));
        assert_eq!(
            fs::read_to_string(ws_dirty.join(&skill_rel)).unwrap(),
            "# User custom billing edit"
        );

        // Case 2: Local commit ahead of origin/main -> fast-forward refused, local commit intact
        fs::write(ws_commit.join("LOCAL_NOTES.md"), "my local commit").unwrap();
        run_git(&ws_commit, &["config", "user.email", "user@businesskit.test"]);
        run_git(&ws_commit, &["config", "user.name", "User"]);
        run_git(&ws_commit, &["add", "LOCAL_NOTES.md"]);
        run_git(&ws_commit, &["commit", "-m", "user local commit"]);
        let err_commit = sync_repo_from_url(&ws_commit, &remote_url)
            .expect_err("local commit must refuse fast-forward");
        assert!(err_commit.contains("Skipped workspace update"));
        assert_eq!(
            fs::read_to_string(ws_commit.join("LOCAL_NOTES.md")).unwrap(),
            "my local commit"
        );
        assert_eq!(
            fs::read_to_string(ws_commit.join(&skill_rel)).unwrap(),
            "# Billing v1"
        );

        let _ = fs::remove_dir_all(&remote_repo);
        let _ = fs::remove_dir_all(&ws_dirty);
        let _ = fs::remove_dir_all(&ws_commit);
    }
}

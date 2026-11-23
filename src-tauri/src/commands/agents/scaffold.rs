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
//! 5. Offline Fallback -> Embedded static templates compiled in via `include_str!` if Git/network is unavailable.

use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use serde_json::json;
use log::{info, warn};

pub const AGENT_REPO_URL: &str = "https://github.com/businesskitai/businesskit-agent.git";

/// Embedded static template files from businesskit-agent repository (offline fallback).
pub const AGENT_STATIC_TEMPLATES: &[(&str, &str)] = &[
    ("commands/add-contact.md", include_str!("../../../../businesskit-agent/commands/add-contact.md")),
    ("commands/add-inventory-from-invoice.md", include_str!("../../../../businesskit-agent/commands/add-inventory-from-invoice.md")),
    ("commands/adjust-stock.md", include_str!("../../../../businesskit-agent/commands/adjust-stock.md")),
    ("commands/capabilities.md", include_str!("../../../../businesskit-agent/commands/capabilities.md")),
    ("commands/check-stock.md", include_str!("../../../../businesskit-agent/commands/check-stock.md")),
    ("commands/create-component.md", include_str!("../../../../businesskit-agent/commands/create-component.md")),
    ("commands/create-invoice.md", include_str!("../../../../businesskit-agent/commands/create-invoice.md")),
    ("commands/create-new-bill.md", include_str!("../../../../businesskit-agent/commands/create-new-bill.md")),
    ("commands/create-page.md", include_str!("../../../../businesskit-agent/commands/create-page.md")),
    ("commands/list-components.md", include_str!("../../../../businesskit-agent/commands/list-components.md")),
    ("commands/list-content.md", include_str!("../../../../businesskit-agent/commands/list-content.md")),
    ("commands/list-pages.md", include_str!("../../../../businesskit-agent/commands/list-pages.md")),
    ("commands/publish-page.md", include_str!("../../../../businesskit-agent/commands/publish-page.md")),
    ("commands/send-invoice.md", include_str!("../../../../businesskit-agent/commands/send-invoice.md")),
    ("commands/seo-audit.md", include_str!("../../../../businesskit-agent/commands/seo-audit.md")),
    ("commands/update-contact.md", include_str!("../../../../businesskit-agent/commands/update-contact.md")),
    ("commands/update-content.md", include_str!("../../../../businesskit-agent/commands/update-content.md")),
    ("commands/update-page.md", include_str!("../../../../businesskit-agent/commands/update-page.md")),
    ("commands/update-price.md", include_str!("../../../../businesskit-agent/commands/update-price.md")),
    ("commands/update-agent.md", include_str!("../../../../businesskit-agent/commands/update-agent.md")),
    ("commands/write-blog.md", include_str!("../../../../businesskit-agent/commands/write-blog.md")),
    ("commands/write-docs.md", include_str!("../../../../businesskit-agent/commands/write-docs.md")),
    ("commands/write-guide.md", include_str!("../../../../businesskit-agent/commands/write-guide.md")),
    ("commands/write-newsletter.md", include_str!("../../../../businesskit-agent/commands/write-newsletter.md")),
    ("context/about-me.md", include_str!("../../../../businesskit-agent/context/about-me.md")),
    ("context/brand-voice.md", include_str!("../../../../businesskit-agent/context/brand-voice.md")),
    ("context/brand.md", include_str!("../../../../businesskit-agent/context/brand.md")),
    ("context/business.md", include_str!("../../../../businesskit-agent/context/business.md")),
    ("context/working-style.md", include_str!("../../../../businesskit-agent/context/working-style.md")),
    ("memory/readme.md", include_str!("../../../../businesskit-agent/memory/readme.md")),
    ("skills/README.md", include_str!("../../../../businesskit-agent/skills/README.md")),
    ("skills/billing/SKILL.md", include_str!("../../../../businesskit-agent/skills/billing/SKILL.md")),
    ("skills/brand/SKILL.md", include_str!("../../../../businesskit-agent/skills/brand/SKILL.md")),
    ("skills/cms/SKILL.md", include_str!("../../../../businesskit-agent/skills/cms/SKILL.md")),
    ("skills/cms/references/cms-hubs.md", include_str!("../../../../businesskit-agent/skills/cms/references/cms-hubs.md")),
    ("skills/cms/references/html-blocks.md", include_str!("../../../../businesskit-agent/skills/cms/references/html-blocks.md")),
    ("skills/copywriting/SKILL.md", include_str!("../../../../businesskit-agent/skills/copywriting/SKILL.md")),
    ("skills/crm/SKILL.md", include_str!("../../../../businesskit-agent/skills/crm/SKILL.md")),
    ("skills/docs/SKILL.md", include_str!("../../../../businesskit-agent/skills/docs/SKILL.md")),
    ("skills/docs/references/how-to.md", include_str!("../../../../businesskit-agent/skills/docs/references/how-to.md")),
    ("skills/humanizer/SKILL.md", include_str!("../../../../businesskit-agent/skills/humanizer/SKILL.md")),
    ("skills/inbox/SKILL.md", include_str!("../../../../businesskit-agent/skills/inbox/SKILL.md")),
    ("skills/inventory/SKILL.md", include_str!("../../../../businesskit-agent/skills/inventory/SKILL.md")),
    ("skills/pages/SKILL.md", include_str!("../../../../businesskit-agent/skills/pages/SKILL.md")),
    ("skills/pages/references/sections-catalog.json", include_str!("../../../../businesskit-agent/skills/pages/references/sections-catalog.json")),
    ("skills/social/SKILL.md", include_str!("../../../../businesskit-agent/skills/social/SKILL.md")),
    ("skills/social/content-seo.md", include_str!("../../../../businesskit-agent/skills/social/content-seo.md")),
    (".claude/settings.json", include_str!("../../../../businesskit-agent/.claude/settings.json")),
    (".claude/settings.local.json", include_str!("../../../../businesskit-agent/.claude/settings.local.json")),
];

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
    let git_bin = find_git_binary()
        .ok_or_else(|| "Git binary not found on system PATH".to_string())?;

    fs::create_dir_all(workspace)
        .map_err(|e| format!("Failed to create workspace directory: {}", e))?;

    let git_dir = workspace.join(".git");

    if git_dir.exists() {
        // --- SAFE UPDATE MODE (git fetch + reset --hard) ---
        // 1. Snapshot user context files in memory before updating
        let context_dir = workspace.join("context");
        let mut context_snapshot: HashMap<String, String> = HashMap::new();
        if context_dir.exists() {
            if let Ok(entries) = fs::read_dir(&context_dir) {
                for entry in entries.flatten() {
                    let path = entry.path();
                    if path.is_file() {
                        if let Ok(content) = fs::read_to_string(&path) {
                            context_snapshot.insert(
                                entry.file_name().to_string_lossy().to_string(),
                                content,
                            );
                        }
                    }
                }
            }
        }

        // 2. Fetch latest changes from GitHub
        let fetch_res = Command::new(&git_bin)
            .args(["-C", workspace.to_str().unwrap(), "fetch", "--depth", "1", "origin", "main"])
            .output()
            .map_err(|e| format!("Failed to execute git fetch: {}", e))?;

        if !fetch_res.status.success() {
            return Err(format!(
                "Git fetch failed: {}",
                String::from_utf8_lossy(&fetch_res.stderr)
            ));
        }

        // 3. Reset tracked files to origin/main (untracked custom skills/commands remain untouched)
        let reset_res = Command::new(&git_bin)
            .args(["-C", workspace.to_str().unwrap(), "reset", "--hard", "origin/main"])
            .output()
            .map_err(|e| format!("Failed to execute git reset: {}", e))?;

        if !reset_res.status.success() {
            return Err(format!(
                "Git reset failed: {}",
                String::from_utf8_lossy(&reset_res.stderr)
            ));
        }

        // 4. Restore user customized context files
        if !context_snapshot.is_empty() {
            let _ = fs::create_dir_all(&context_dir);
            for (filename, content) in context_snapshot {
                let _ = fs::write(context_dir.join(filename), content);
            }
        }

        info!("Agent workspace updated cleanly from {}", AGENT_REPO_URL);
        Ok("Updated agent workspace from GitHub successfully".to_string())
    } else {
        // --- INITIAL CLONE MODE ---
        let is_empty = fs::read_dir(workspace)
            .map(|mut i| i.next().is_none())
            .unwrap_or(true);

        if is_empty {
            // Direct clone into empty workspace
            let clone_res = Command::new(&git_bin)
                .args(["clone", "--depth", "1", AGENT_REPO_URL, workspace.to_str().unwrap()])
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
                .args(["clone", "--depth", "1", AGENT_REPO_URL, temp_dir.to_str().unwrap()])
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

        info!("Agent workspace cloned from {}", AGENT_REPO_URL);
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

/// Fully scaffolds the agent workspace for a given profile.
///
/// Attempts to sync dynamically with GitHub, falling back to embedded static templates
/// if Git or internet connection is unavailable.
pub fn scaffold_profile_workspace(
    workspace: &Path,
    profile_id: &str,
    system_prompt: &str,
) -> Result<(), String> {
    fs::create_dir_all(workspace)
        .map_err(|e| format!("Failed to create workspace directory: {}", e))?;

    // 1. Attempt dynamic Git clone / pull from GitHub
    if let Err(err) = sync_repo_from_github(workspace) {
        warn!(
            "GitHub sync not available ({}), falling back to embedded templates for workspace {}",
            err,
            workspace.display()
        );

        // Fallback: write embedded templates
        for (rel_path, content) in AGENT_STATIC_TEMPLATES {
            let dest = workspace.join(rel_path);
            if (rel_path.starts_with("context/") || rel_path.starts_with("memory/")) && dest.exists() {
                continue;
            }
            if let Some(parent) = dest.parent() {
                let _ = fs::create_dir_all(parent);
            }
            let _ = fs::write(&dest, content);
        }
    }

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

    // 6. Write MCP server configurations
    let current_exe = std::env::current_exe()
        .map_err(|e| format!("Could not get current executable path: {}", e))?;
    let current_exe_str = current_exe.to_string_lossy().to_string();

    let mcp_config = json!({
        "mcpServers": {
            "businesskit": {
                "command": current_exe_str,
                "args": ["--mcp", "--profile", profile_id]
            }
        }
    });
    let mcp_json_str = serde_json::to_string_pretty(&mcp_config)
        .map_err(|e| format!("Failed to serialize mcp config: {}", e))?;

    // Root .mcp.json (Claude Code, Cursor)
    let _ = fs::write(workspace.join(".mcp.json"), &mcp_json_str);

    // Root mcp_config.json
    let _ = fs::write(workspace.join("mcp_config.json"), &mcp_json_str);

    // .agents/mcp_config.json & .gemini/mcp_config.json (Antigravity)
    let agents_dir = workspace.join(".agents");
    let _ = fs::create_dir_all(&agents_dir);
    let _ = fs::write(agents_dir.join("mcp_config.json"), &mcp_json_str);

    let gemini_dir = workspace.join(".gemini");
    let _ = fs::create_dir_all(&gemini_dir);
    let _ = fs::write(gemini_dir.join("mcp_config.json"), &mcp_json_str);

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
    fn test_embedded_templates_count() {
        assert!(AGENT_STATIC_TEMPLATES.len() >= 45);
        let command_count = AGENT_STATIC_TEMPLATES
            .iter()
            .filter(|(p, _)| p.starts_with("commands/"))
            .count();
        assert_eq!(command_count, 24);

        let skill_count = AGENT_STATIC_TEMPLATES
            .iter()
            .filter(|(p, _)| p.starts_with("skills/"))
            .count();
        assert!(skill_count >= 15);
    }

    #[test]
    fn test_scaffold_creates_mirror_structure_and_preserves_customizations() {
        let unique_id = uuid::Uuid::new_v4().to_string();
        let ws = std::env::temp_dir().join(format!("bk_test_ws_{}", unique_id));
        let profile_id = "test-profile-123";
        let prompt = "System prompt test";

        scaffold_profile_workspace(&ws, profile_id, prompt).expect("Scaffold should succeed");

        assert!(ws.join("CLAUDE.md").exists());
        assert!(ws.join("AGENTS.md").exists());
        assert!(ws.join(".mcp.json").exists());
        assert!(ws.join("commands").join("create-invoice.md").exists());
        assert!(ws.join(".claude").join("commands").join("create-invoice.md").exists());
        assert!(ws.join("skills").join("billing").join("SKILL.md").exists());
        assert!(ws.join(".agents").join("skills").join("billing").join("SKILL.md").exists());
        assert!(ws.join("context").join("business.md").exists());
        assert!(ws.join("output").join(".bk-output-marker").exists());

        // 1. User customizes context
        let custom_biz = ws.join("context").join("business.md");
        fs::write(&custom_biz, "Custom Business Content 12345").unwrap();

        // 2. User adds custom skill
        let custom_skill = ws.join("skills").join("my-custom-skill");
        fs::create_dir_all(&custom_skill).unwrap();
        let custom_skill_file = custom_skill.join("SKILL.md");
        fs::write(&custom_skill_file, "Custom Skill Content").unwrap();

        // 3. User adds custom command
        let custom_cmd = ws.join("commands").join("my-custom-cmd.md");
        fs::write(&custom_cmd, "Custom Command Content").unwrap();

        // Run scaffold again (simulating update)
        scaffold_profile_workspace(&ws, profile_id, prompt).unwrap();

        // Verify custom files are preserved!
        let content_after = fs::read_to_string(&custom_biz).unwrap();
        assert_eq!(content_after, "Custom Business Content 12345");

        assert!(custom_skill_file.exists());
        assert_eq!(fs::read_to_string(&custom_skill_file).unwrap(), "Custom Skill Content");

        assert!(custom_cmd.exists());
        assert_eq!(fs::read_to_string(&custom_cmd).unwrap(), "Custom Command Content");

        // Clean up
        let _ = fs::remove_dir_all(&ws);
    }
}

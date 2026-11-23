//! Workspace Scaffolding for BusinessKit Autonomous Agents.
//!
//! Mirrors https://github.com/businesskitai/businesskit-agent directly into
//! `~/.businesskit/profiles/{profile_id}/workspace/`.
//!
//! All templates are embedded directly into the binary at compile time via `include_str!`,
//! ensuring 100% offline, zero-network, zero-git scaffolding on every user device.

use std::path::Path;
use std::fs;
use serde_json::json;

/// Embedded static template files from businesskit-agent repository.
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

/// Formats the root system prompt with canonical repository links.
pub fn format_workspace_prompt(system_prompt: &str) -> String {
    format!(
        "# BusinessKit Agent Workspace\n         # Repository & Skill Catalog: https://github.com/businesskitai/businesskit-agent\n\n         {}\n",
        system_prompt
    )
}

/// Fully scaffolds the agent workspace for a given profile, mirroring businesskit-agent.
pub fn scaffold_profile_workspace(
    workspace: &Path,
    profile_id: &str,
    system_prompt: &str,
) -> Result<(), String> {
    // 1. Ensure workspace directory exists
    fs::create_dir_all(workspace)
        .map_err(|e| format!("Failed to create workspace directory: {}", e))?;

    let prompt_content = format_workspace_prompt(system_prompt);

    // 2. Write embedded static files (commands, skills, context, memory, claude settings)
    for (rel_path, content) in AGENT_STATIC_TEMPLATES {
        let dest = workspace.join(rel_path);

        // Protect user custom context and memory: never overwrite existing files
        if (rel_path.starts_with("context/") || rel_path.starts_with("memory/")) && dest.exists() {
            continue;
        }

        if let Some(parent) = dest.parent() {
            let _ = fs::create_dir_all(parent);
        }
        let _ = fs::write(&dest, content);
    }

    // 3. Mirror commands into .claude/commands/ for Claude Code
    let claude_commands_dir = workspace.join(".claude").join("commands");
    let _ = fs::create_dir_all(&claude_commands_dir);
    for (rel_path, content) in AGENT_STATIC_TEMPLATES {
        if rel_path.starts_with("commands/") {
            if let Some(file_name) = Path::new(rel_path).file_name() {
                let _ = fs::write(claude_commands_dir.join(file_name), content);
            }
        }
    }

    // 4. Mirror skills into .agents/skills/ for Antigravity & SuperConsole
    for (rel_path, content) in AGENT_STATIC_TEMPLATES {
        if rel_path.starts_with("skills/") {
            let sub_path = rel_path.strip_prefix("skills/").unwrap_or(rel_path);
            let dest = workspace.join(".agents").join("skills").join(sub_path);
            if let Some(parent) = dest.parent() {
                let _ = fs::create_dir_all(parent);
            }
            let _ = fs::write(&dest, content);
        }
    }

    // 5. Antigravity rules (.agents/rules/ and .gemini/rules/)
    let agents_rules = workspace.join(".agents").join("rules");
    let _ = fs::create_dir_all(&agents_rules);
    let _ = fs::write(agents_rules.join("businesskit.md"), &prompt_content);

    let gemini_rules = workspace.join(".gemini").join("rules");
    let _ = fs::create_dir_all(&gemini_rules);
    let _ = fs::write(gemini_rules.join("businesskit.md"), &prompt_content);

    // 6. Write root instruction files
    let _ = fs::write(workspace.join("CLAUDE.md"), &prompt_content);
    let _ = fs::write(workspace.join("AGENTS.md"), &prompt_content);
    let _ = fs::write(workspace.join("GEMINI.md"), &prompt_content);
    let _ = fs::write(workspace.join("instructions.md"), &prompt_content);

    // 7. Write MCP server configurations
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

    // 8. Ensure output directory exists with marker
    let output_dir = workspace.join("output");
    let _ = fs::create_dir_all(&output_dir);
    let _ = fs::write(output_dir.join(".bk-output-marker"), "BusinessKit Output Artifacts\n");

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_embedded_templates_count() {
        assert!(AGENT_STATIC_TEMPLATES.len() >= 45);
        let command_count = AGENT_STATIC_TEMPLATES
            .iter()
            .filter(|(p, _)| p.starts_with("commands/"))
            .count();
        assert_eq!(command_count, 23);

        let skill_count = AGENT_STATIC_TEMPLATES
            .iter()
            .filter(|(p, _)| p.starts_with("skills/"))
            .count();
        assert!(skill_count >= 15);
    }

    #[test]
    fn test_scaffold_creates_mirror_structure() {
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

        // Test user customization preservation
        let custom_biz = ws.join("context").join("business.md");
        fs::write(&custom_biz, "Custom Business Content").unwrap();

        // Run scaffold again
        scaffold_profile_workspace(&ws, profile_id, prompt).unwrap();
        let content_after = fs::read_to_string(&custom_biz).unwrap();
        assert_eq!(content_after, "Custom Business Content");

        // Clean up
        let _ = fs::remove_dir_all(&ws);
    }
}

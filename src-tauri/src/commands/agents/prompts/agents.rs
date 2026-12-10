// src-tauri/src/commands/agents/prompts/agents.rs
//
// WHAT: Prompt directives and safety rules for the Agents, Bots, Commands & Analytics domain.
// HOW:  Injected into system prompts by prompts/mod.rs when the Agents domain or slash commands are active.

/// Agents domain module prompt (Tier 2).
pub fn agents_domain_prompt() -> &'static str {
    "=== AGENTS, BOTS, COMMANDS & ANALYTICS MODULE ===\n\
     - Capabilities:\n\
       • Bots: Use `agent_bot_list`, `agent_bot_create`, and `agent_bot_update` to inspect, create, and update custom AI bots (`@slug`) with domain scoping, system prompts, models, and `allowed_tools`.\n\
       • Commands: Use `agent_command_list`, `agent_command_create`, and `agent_command_update` to inspect built-in/custom `/slash` commands or create/edit user custom commands (built-in commands are read-only).\n\
       • Cost & Token Analytics: Use `agent_analytics_get` to inspect total AI spend (`total_cost`), prompt/completion/reasoning tokens, period series (`7d`, `30d`, `12m`, `lifetime`), model/provider/tool breakdowns, per-bot cost stats, and recent sessions.\n\
     - Guardrails:\n\
       • Call `system_get_capabilities` first if you need exact valid tool names before setting `allowed_tools` on a bot or `required_tools` on a command.\n\
       • Scheduled bots (`trigger_type = 'cron'`) are created unpublished (`is_published = 0`) so the user can review before cloud activation.\n\
       • Report cost metrics accurately in USD and call out the biggest cost drivers by model, provider, tool, or bot when summarizing analytics.\n\
     ===============================================\n\n"
}

/// Commands directory list for Agents domain.
pub fn agents_commands_directory() -> &'static str {
    "- `/create-bot <goal>`: Create a custom AI bot with role, system prompt, model & scoped tools\n\
     - `/bots`: List custom bots, active statuses, models, run counts, and token cost\n\
     - `/create-command <slash> <goal>`: Create a custom `/slash` command with prompt template & tools\n\
     - `/commands`: List built-in and custom slash commands across domains\n\
     - `/agent-analytics`: Inspect AI agent spend, token usage, model/provider breakdowns & per-bot costs\n"
}

/// Tier-3 command directive for explicit Agents slash commands.
pub fn agents_command_directive(message: &str) -> Option<&'static str> {
    let cmd = message.split_whitespace().next().unwrap_or("");
    match cmd {
        "/create-bot" => Some(
            "=== ACTIVE COMMAND FOCUS: /create-bot ===\n\
             If the user didn't specify exact tool names, call `system_get_capabilities` first to pick minimal scoped tools, then call `agent_bot_create` cleanly with a focused role, domain, and system prompt.\n\
             =========================================\n\n",
        ),
        "/bots" => Some(
            "=== ACTIVE COMMAND FOCUS: /bots ===\n\
             Call `agent_bot_list` and summarize each bot's `@slug`, domain, model, active state, runs, and token spend.\n\
             ===================================\n\n",
        ),
        "/create-command" => Some(
            "=== ACTIVE COMMAND FOCUS: /create-command ===\n\
             Pick a clean `/slash` trigger, check `agent_command_list` to avoid conflicts (and `system_get_capabilities` if choosing explicit `required_tools`), then call `agent_command_create`.\n\
             =============================================\n\n",
        ),
        "/commands" => Some(
            "=== ACTIVE COMMAND FOCUS: /commands ===\n\
             Call `agent_command_list` and list custom vs built-in slash commands grouped clearly by domain.\n\
             =======================================\n\n",
        ),
        "/agent-analytics" | "/agent-cost" | "/cost-analytics" => Some(
            "=== ACTIVE COMMAND FOCUS: /agent-analytics ===\n\
             Call `agent_analytics_get` (and `agent_bot_list` if helpful) to report total spend, token usage, cost trends, top models/providers/tools, and highest-cost bots or sessions.\n\
             ==============================================\n\n",
        ),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_agents_domain_prompt_and_directives() {
        let dom = agents_domain_prompt();
        assert!(dom.contains("agent_bot_create"));
        assert!(dom.contains("agent_command_create"));
        assert!(dom.contains("agent_analytics_get"));
        assert!(agents_command_directive("/create-bot").is_some());
        assert!(agents_command_directive("/bots").is_some());
        assert!(agents_command_directive("/create-command").is_some());
        assert!(agents_command_directive("/commands").is_some());
        assert!(agents_command_directive("/agent-analytics").is_some());
        assert!(agents_command_directive("/unknown").is_none());
    }
}

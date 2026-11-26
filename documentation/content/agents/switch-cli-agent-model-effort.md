---
title: "Switch Models"
subtitle: "Configure Agent Reasoning Effort and Intelligence Models"
seo_title: "Agents: Switching AI Models and Reasoning Effort Levels"
slug: switch-cli-agent-model-effort
description: "Configure CLI coding agent models, toggle extended thinking tokens, and adjust low, medium, or high reasoning effort in BusinessKit desktop environments."
app: agents
collection: "Local CLI Agents"
type: recipe
order: 6
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/commands/agents/cli.rs
related:
  - agents/run-local-cli-agents
  - agents/hosted-cli-terminal-modes-compared
  - agents/resume-cli-session
  - agents/track-agent-usage-cost
faq:
  - q: "Where does BusinessKit read the active CLI agent settings from?"
  - a: "Settings are read directly from local CLI config files, such as ~/.gemini/antigravity-cli/settings.json or ~/.claude/settings.json."
  - q: "What does the reasoning effort setting control?"
  - a: "Reasoning effort controls how many thinking tokens an agent spends analyzing complex code structures before generating responses and tool calls."
  - q: "Can I use different effort levels for different tasks?"
  - a: "Yes. You can select low effort for quick questions and syntax corrections, or switch to high effort for multi-file refactoring and bug investigation."
---

**You can adjust your CLI agent's underlying AI model and reasoning effort directly from the Agent Hub header or via local settings files.** BusinessKit inspects your local CLI configuration files in real time, detecting whether thinking is enabled and whether the agent runs with low, medium, or high reasoning intensity.

## Model and Effort Parameters

When running Antigravity (`agy`), Claude Code, or Codex, BusinessKit extracts current execution parameters:

| Configuration Field | Supported Values | Impact on Execution |
| --- | --- | --- |
| **Active Model** | Gemini 3.7 Flash, Claude 3.7 Sonnet, GPT-4o | Base capability, context window size, and speed |
| **Reasoning Effort** | `low`, `medium`, `high` | Determines token budget allocated for deep thinking |
| **Thinking State** | `true`, `false` | Toggles whether internal chain-of-thought tokens are emitted |
| **Source Config** | `~/.gemini/antigravity-cli/settings.json` | Local file location where settings reside |

```text
Antigravity Settings Inspector (~/.gemini/antigravity-cli/settings.json)
  ├── "model": "gemini-3.7-flash (high)"
  │     ├── Provider: Antigravity
  │     ├── Base Model: Gemini 3.7 Flash
  │     └── Effort Level: High (Extended Thinking Enabled)
  └── BusinessKit Agent Status Indicator:
        [AGY: Gemini 3.7 Flash · High Effort · Thinking ON]
```

## How to Switch Models and Effort

### Method 1: Using the Agent Hub Toolbar

1. Open the [Agent Hub](/docs/agents/open-agent-hub) and select **CLI Mode**.
2. Click the **Model & Effort** badge located beside the engine selector in the top toolbar.
3. In the dropdown menu, select your preferred model tier.
4. Choose the reasoning effort level:
   - **Low Effort**: Fast responses for simple edits, single-line bug fixes, and file lookups.
   - **Medium Effort**: Balanced analysis for component building and feature implementations.
   - **High Effort**: Maximum thinking depth for architectural refactoring and elusive bugs.
5. Click **Apply Settings**. BusinessKit updates your local configuration immediately.

### Method 2: Editing Local Settings Files Directly

You can also customize settings by modifying your configuration file:

```json
{
  "model": "gemini-3.7-flash",
  "thinking": true,
  "effort": "high"
}
```

BusinessKit watches configuration files and updates the active status indicator without requiring an application restart.

## Cost and Token Tracking

Higher effort levels consume more reasoning tokens, increasing execution costs. You can monitor token expenditures across models in [Track Agent Usage and Cost](/docs/agents/track-agent-usage-cost).

## Related Documentation

- [Run Local CLI Agents](/docs/agents/run-local-cli-agents): Spawning local CLI subprocesses.
- [Resume a CLI Session](/docs/agents/resume-cli-session): Keeping context across terminal turns.
- [Track Agent Usage and Cost](/docs/agents/track-agent-usage-cost): Monitoring token and financial metrics.
- [Where Agent Files Go](/docs/agents/where-agent-files-go): Locating generated files and workspaces.

```html
<p class="lead">Toggle between lightweight, high-speed models and high-effort reasoning models for complex refactoring or multi-file code generation.</p>
```

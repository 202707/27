---
title: "Local CLI Agents"
subtitle: "Execute Claude, Antigravity, and Codex Subprocesses"
seo_title: "Agents: Running Local CLI Coding Agents in BusinessKit"
slug: run-local-cli-agents
description: "Run local CLI coding agents like Claude Code, Antigravity, and Codex inside BusinessKit. Stream NDJSON progress feeds and manage background code refactoring."
app: agents
collection: "Local CLI Agents"
type: recipe
order: 5
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/commands/agents/cli.rs
related:
  - agents/hosted-cli-terminal-modes-compared
  - agents/switch-cli-agent-model-effort
  - agents/resume-cli-session
  - agents/where-agent-files-go
faq:
  - q: "Which CLI agents can I run inside BusinessKit?"
  - a: "BusinessKit supports Claude Code (`claude`), Google Antigravity (`agy`), and OpenAI Codex (`codex`) installed in your system PATH."
  - q: "Do I need to install Node.js or Python to run CLI agents?"
  - a: "CLI agents require their respective system binaries to be installed in your desktop shell environment before launching them in BusinessKit."
  - q: "How does BusinessKit capture CLI agent outputs?"
  - a: "BusinessKit spawns the CLI binary in headless mode, parses its streaming NDJSON stdout, and emits unified chat events directly into the frontend interface."
---

**BusinessKit can spawn local command-line coding agents such as Claude Code, Antigravity, and Codex as headless background subprocesses.** When launched, BusinessKit manages process lifecycles, streams NDJSON output events into clean chat bubbles, and connects the agent to your profile database tools over an embedded Model Context Protocol (MCP) bridge.

## Supported CLI Agent Engines

| CLI Agent | Binary Command | Typical Strengths | Configuration Source |
| --- | --- | --- | --- |
| **Claude Code** | `claude` | Deep codebase refactoring and git commits | `~/.claude/settings.json` |
| **Google Antigravity** | `agy` | Multi-turn IDE pairing and terminal tasks | `~/.gemini/antigravity-cli/settings.json` |
| **OpenAI Codex** | `codex` | Script generation and data transformations | System environment keys |

```text
User Prompt in Agent Hub (CLI Mode Selected)
                    │
                    ▼
┌──────────────────────────────────────────────┐
│  Rust Backend CLI Runner (cli.rs)            │
│  - Spawns subprocess: `agy` or `claude`      │
│  - Injects MCP stdio toolbelt flag           │
│  - Sets working directory to profile cache   │
└───────────────────┬──────────────────────────┘
                    │ Streams NDJSON stdout
                    ▼
┌──────────────────────────────────────────────┐
│  Tauri Unified Event Pipeline                │
│  - chat-token (streaming response chunks)    │
│  - chat-tool-call (database tool executions) │
│  - chat-done (session persistence to UserDB) │
└───────────────────┬──────────────────────────┘
                    │
                    ▼
       Rendered in Agent Hub Chat View
```

## Running a CLI Agent Step-by-Step

### 1. Verify Binary Installation

Ensure that your preferred CLI tool is accessible from your system terminal:

```bash
# Verify Claude Code
claude --version

# Verify Antigravity CLI
agy --version
```

### 2. Switch to CLI Mode in Agent Hub

1. Open the [Agent Hub](/docs/agents/open-agent-hub) (`Cmd + K` or select **Agents** from the sidebar).
2. In the top toolbar, switch the mode selector from **Hosted** to **CLI**.
3. Select your desired engine: **Antigravity (AGY)**, **Claude**, or **Codex**.
4. The status bar displays the active model and reasoning effort configured in your local environment. See [Switch the CLI Agent's Model and Effort](/docs/agents/switch-cli-agent-model-effort).

### 3. Send Your Instructions

1. Enter your prompt in the message box (e.g., `Refactor the CSS styles in our custom website theme`).
2. Press `Enter`.
3. BusinessKit launches the headless subprocess. Output appears in real-time with expandable tool call cards showing files touched and commands executed.

### 4. Canceling a Running Subprocess

If an agent enters an unwanted loop:

- Click the red **Stop** button in the chat input bar.
- BusinessKit sends a cooperative termination signal (`SIGTERM`) to the child process and frees system resources immediately.

## Related Documentation

- [Hosted, CLI and Terminal Modes Compared](/docs/agents/hosted-cli-terminal-modes-compared): Choosing the right agent environment.
- [Switch the CLI Agent's Model and Effort](/docs/agents/switch-cli-agent-model-effort): Adjusting reasoning intensity.
- [Resume a CLI Session](/docs/agents/resume-cli-session): Continuing multi-turn developer threads.
- [Where Agent Files Go](/docs/agents/where-agent-files-go): Locating generated files and workspaces.

```html
<p class="lead">Spawn and supervise autonomous CLI coding agents like Claude Code or Antigravity directly inside your project directory.</p>
```

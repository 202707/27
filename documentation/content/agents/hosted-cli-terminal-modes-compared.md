---
title: "Agent Modes"
subtitle: "Choosing Between Hosted, CLI, and Terminal Modes"
seo_title: "Agents: Comparing Hosted, CLI, and Terminal Execution Modes"
slug: hosted-cli-terminal-modes-compared
description: "Compare Hosted API models, headless CLI subprocesses, and interactive desktop terminal modes in BusinessKit. Choose the best agent engine for your workflow."
app: agents
collection: "Get Started"
type: concept
order: 3
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/commands/agents/chat.rs
  - src-tauri/src/commands/agents/cli.rs
  - src-tauri/src/commands/agents/pty.rs
related:
  - agents/what-are-agents
  - agents/open-agent-hub
  - agents/run-local-cli-agents
  - agents/work-in-built-in-terminal
faq:
  - q: "Can I run local CLI agents on iOS or Android devices?"
  - a: "No. Local CLI agents and interactive PTY terminals require desktop operating systems with native subprocess execution. Mobile devices use hosted API mode."
  - q: "Which mode is best for simple operational questions and inventory checks?"
  - a: "Hosted mode provides the fastest turnaround for quick business inquiries, draft generation, and database tool execution without local prerequisites."
  - q: "Do local CLI agents require their own API keys or subscriptions?"
  - a: "Yes. CLI binaries such as Claude Code or Antigravity rely on your existing local CLI environment authentication and developer credentials."
---

**BusinessKit provides three execution modes for agents: Hosted API mode, Headless CLI mode, and Interactive Terminal mode.** Hosted mode handles quick database automation using commercial LLMs across desktop and mobile, while CLI and Terminal modes unlock deep local developer workflows and file modifications on desktop computers.

## Feature Comparison Matrix

| Feature / Capability | Hosted Mode | Headless CLI Mode | Built-in Terminal |
| --- | --- | --- | --- |
| **Primary Use Case** | Business inquiries, billing, tools | Coding, multi-file refactoring | Interactive shell scripting, git |
| **Supported Devices** | macOS, Windows, iOS, Android | macOS, Windows (Desktop only) | macOS, Windows (Desktop only) |
| **Underlying Engine** | Streaming API (Claude, GPT, Gemini) | Local CLI binary (`claude`, `agy`) | Pseudo-terminal (`portable-pty`) |
| **Toolbelt Integration** | Direct UserDB tool calling | Native MCP server over stdio | Standard terminal commands |
| **Prerequisites** | None (cloud provider ready) | Installed CLI binary in system PATH | None (uses default system shell) |
| **Output Presentation** | Clean chat bubbles & markdown | Structured NDJSON tool stream | Raw ANSI terminal rendering |

```
                              Execution Architecture
                                        │
        ┌───────────────────────────────┼───────────────────────────────┐
        ▼                               ▼                               ▼
   Hosted Mode                      CLI Mode                      Terminal Mode
┌──────────────────┐            ┌──────────────────┐            ┌──────────────────┐
│ Cloud API Stream │            │ Headless Process │            │ Real PTY Process │
│ (chat.rs)        │            │ (cli.rs)         │            │ (pty.rs)         │
│ - Direct HTTP    │            │ - Spawns binary  │            │ - xterm.js UI    │
│ - Zero local env │            │ - Streams NDJSON │            │ - Shell commands │
│ - Mobile ready   │            │ - Desktop only   │            │ - Desktop only   │
└──────────────────┘            └──────────────────┘            └──────────────────┘
```

## Hosted Mode

Hosted mode connects directly to leading commercial AI models over streaming HTTPS. It requires no local command-line tools and works identically on desktop and mobile.

- **Strengths**: Immediate setup, fast conversational responses, mobile compatibility, and automated tool calling against your database.
- **Best For**: Generating invoices with `/bill`, checking low stock with `/inventory`, authoring blog posts, and analyzing profit figures.
- Learn more in [Chat with Hosted AI Models](/docs/agents/chat-with-hosted-ai-models).

## Headless CLI Mode

CLI mode launches local coding agent binaries (such as Claude Code, Antigravity, or OpenAI Codex) as background subprocesses managed by BusinessKit.

- **Strengths**: Leverages your local developer toolchain, automated unit test runs, and deep file edits with structured progress feeds.
- **Best For**: Building custom integrations, generating website templates, and managing code repositories.
- Learn more in [Run Local CLI Agents](/docs/agents/run-local-cli-agents).

## Built-in Terminal Mode

Terminal mode embeds a complete interactive pseudo-terminal (PTY) into the desktop app powered by `portable-pty` and rendered with `xterm.js`.

- **Strengths**: Full terminal control with color themes, arrow key navigation, keyboard interrupts, and direct access to profile `output/` folders.
- **Best For**: Running git operations, compiling scripts, monitoring build logs, and inspecting local files.
- Learn more in [Work in the Built-in Terminal](/docs/agents/work-in-built-in-terminal).

## Related Documentation

- [What Are Agents](/docs/agents/what-are-agents): Overview of the agent platform.
- [What Works on Mobile](/docs/agents/what-works-on-mobile): Mobile device capabilities and boundaries.
- [Run Local CLI Agents](/docs/agents/run-local-cli-agents): Configuring and executing local CLI binaries.
- [Work in the Built-in Terminal](/docs/agents/work-in-built-in-terminal): Using the embedded desktop terminal.

```html
<p class="lead">Compare the strengths and security perimeters of hosted cloud chat, autonomous CLI coding agents, and raw interactive PTY terminals.</p>
```

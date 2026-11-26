---
title: "Mobile Agent Support"
subtitle: "Agent Capabilities Across iOS and Android Devices"
seo_title: "Agents: Autonomous Agent Capabilities and Limitations on Mobile"
slug: what-works-on-mobile
description: "Understand mobile agent capabilities in BusinessKit. Learn how hosted chat and database tools run on phones while local CLI and terminal modes stay on desktop."
app: agents
collection: "Get Started"
type: concept
order: 4
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/commands/agents/pty.rs
  - src-tauri/src/commands/agents/cli.rs
related:
  - agents/what-are-agents
  - agents/hosted-cli-terminal-modes-compared
  - agents/chat-with-hosted-ai-models
  - agents/fix-missing-terminal-on-mobile
faq:
  - q: "Can I use agent slash commands on my mobile phone?"
  - a: "Yes. All operational slash commands such as /bill, /inventory, and /receive-stock execute reliably in hosted mode on iOS and Android."
  - q: "Why is the Terminal tab missing on mobile devices?"
  - a: "Mobile operating systems sandbox applications and prohibit spawning interactive shell subprocesses. The Terminal tab is hidden on iOS and Android."
  - q: "Do mobile agent chats sync with my desktop history?"
  - a: "Yes. All chat sessions, tool outputs, and token counts are stored in your profile database and synchronize across all authenticated devices."
---

**Mobile devices support Hosted Agent Mode and database tools, but cannot run local CLI binaries or interactive terminal sessions.** On iOS and Android, BusinessKit allows you to chat with cloud models, execute operational slash commands, and automate database updates, while desktop-only developer features remain hidden.

## Mobile versus Desktop Feature Support

Mobile operating system sandboxing enforces specific technical boundaries:

| Agent Feature | Desktop (macOS / Windows) | Mobile (iOS / Android) | Technical Reason |
| --- | --- | --- | --- |
| **Hosted AI Chat** | Supported | Supported | Direct HTTPS API streaming |
| **Operational Toolbelt** | Supported | Supported | Executes via mobile-bundled TLS engine |
| **Slash Commands (`/bill`)** | Supported | Supported | Resolves directly to database tool handlers |
| **Session History Sync** | Supported | Supported | Cloud database persistence |
| **Local CLI Subprocesses** | Supported | Not Supported | Mobile sandbox blocks arbitrary binary execution |
| **Built-in PTY Terminal** | Supported | Not Supported | Requires desktop pseudo-terminal system calls |

```
Mobile Device (iPhone / Android)
+─────────────────────────────────────────────────────────+
|               Mobile Agent Hub Interface                |
|  - Hosted AI Chat (Streaming via HTTPS)                 |
|  - Full Toolbelt (/bill, /inventory, /blog)             |
|  - Profile History & Analytics Sync                     |
+────────────────────────────┬────────────────────────────+
                             │
     [CLI and Terminal tabs hidden automatically]
                             │
                             ▼
+─────────────────────────────────────────────────────────+
|          Cloud Profile Database (UserDB)                |
|  - Syncs operations and chat records to desktop         |
+─────────────────────────────────────────────────────────+
```

## What Works on Mobile

You can perform full business operations from your phone:

- **Conversational Queries**: Ask about daily sales, customer balances, or pending supplier orders.
- **Fast-Path Slash Commands**: Execute `/bill` to generate customer invoices on the floor, or `/inventory` to check stock levels from the stockroom.
- **Stock Receiving**: Chat with an agent to log incoming inventory receipts as deliveries arrive at your loading dock.
- **Content Drafting**: Draft social updates or blog posts while away from your desk.

## What Requires a Desktop Computer

Certain technical capabilities are restricted to macOS and Windows:

- Spawning local developer coding tools like Claude Code, Antigravity (`agy`), or Codex.
- Accessing the built-in interactive shell terminal (`xterm.js`).
- Running desktop MCP stdio servers to link external IDEs to BusinessKit data.

If you attempt to access terminal functionality on mobile, review [Fix a Missing Terminal on Mobile](/docs/agents/fix-missing-terminal-on-mobile).

## Related Documentation

- [What Are Agents](/docs/agents/what-are-agents): Core concepts and security model.
- [Hosted, CLI and Terminal Modes Compared](/docs/agents/hosted-cli-terminal-modes-compared): Breakdown of execution modes.
- [Chat with Hosted AI Models](/docs/agents/chat-with-hosted-ai-models): How to use cloud intelligence.
- [Fix a Missing Terminal on Mobile](/docs/agents/fix-missing-terminal-on-mobile): Troubleshooting mobile interface differences.

```html
<p class="lead">Learn which AI capabilities run natively on iOS and Android (hosted cloud models and tool calls) versus desktop-only features (raw PTY terminals and local node processes).</p>
```

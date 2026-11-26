---
title: "What Are Agents"
subtitle: "Autonomous Business Automation and Coding Intelligence"
seo_title: "Agents: Autonomous AI Agents Architecture in BusinessKit"
slug: what-are-agents
description: "Learn how BusinessKit Agents automate store operations, execute coding tasks, manage inventory, and interact safely with your profile database over tools."
app: agents
collection: "Get Started"
type: concept
order: 1
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/commands/agents/mod.rs
  - src-tauri/src/commands/agents/tools/mod.rs
related:
  - agents/open-agent-hub
  - agents/hosted-cli-terminal-modes-compared
  - agents/what-works-on-mobile
  - settings-account/how-data-is-stored
faq:
  - q: "Can an agent modify my central account credentials or billing plan?"
  - a: "No. The agent toolbelt operates strictly inside the active profile database. Agents have zero network access or query handles for the central database."
  - q: "What execution modes do BusinessKit agents support?"
  - a: "BusinessKit supports hosted cloud models, local CLI coding agents such as Claude and Antigravity, and interactive desktop pseudo-terminal sessions."
  - q: "Do agents execute actions autonomously or require approval?"
  - a: "Agents run multi-turn tool loops to perform verified actions such as creating invoices, receiving inventory, and drafting posts with full audit logging."
---

**BusinessKit Agents are autonomous assistants that perform daily business operations and software tasks across your workspace.** Instead of navigating multiple dashboards manually, you can instruct agents to receive stock shipments, generate customer invoices, publish blog articles, or run local coding tools, with all database queries strictly constrained to your active profile.

## Agent System Overview

BusinessKit integrates a multi-mode agent architecture directly into the desktop and mobile interface:

```
                          ┌───────────────────────────┐
                          │         Agent Hub         │
                          └─────────────┬─────────────┘
                                        │
           Selects execution mode based on environment & preference
                                        │
       ┌────────────────────────────────┼────────────────────────────────┐
       │                                │                                │
       ▼                                ▼                                ▼
Hosted Cloud AI                  Local CLI Agents               Built-in Terminal
- Anthropic Claude               - Claude Code CLI              - Interactive shell
- OpenAI GPT & Gemini            - Antigravity (AGY)            - Full ANSI support
- DeepSeek, Groq & Ollama        - Codex CLI                    - Direct file outputs
       │                                │                                │
       └────────────────────────────────┼────────────────────────────────┘
                                        │
               Executes authorized tools via strict security bridge
                                        │
                                        ▼
                   ┌─────────────────────────────────────────┐
                   │    Profile Toolbelt (UserDB Only)       │
                   │  - inventory_receive_purchase_invoice   │
                   │  - invoice_create & invoice_send        │
                   │  - product_update_pricing               │
                   │  - contact_create & blog_post_create    │
                   └─────────────────────────────────────────┘
```

## What Agents Can Do

Agents interact with your operational database through a unified Rust toolbelt:

- **Inventory Operations**: Ingest supplier delivery bills, create purchase invoices, update catalog selling rates, and adjust stock counts.
- **Sales & Billing**: Draft invoices, send customer bills, and compute tax totals automatically.
- **Content & Publishing**: Generate blog posts, format website pages, and schedule marketing announcements.
- **CRM Automation**: Record new leads, update deal values, and organize contact lists.

## Three Distinct Execution Modes

1. **Hosted API Mode**: Stream replies directly from commercial providers (Anthropic, OpenAI, Google Gemini, DeepSeek, Groq) or local Ollama endpoints with zero installation.
2. **Headless CLI Subprocess Runner**: Launch local terminal binaries like Claude Code or Antigravity with streamed tool calls and session resumption.
3. **Interactive Terminal (PTY)**: Work in a real pseudo-terminal embedded in the desktop app with full terminal command execution.

Review [Hosted, CLI and Terminal Modes Compared](/docs/agents/hosted-cli-terminal-modes-compared) for mode details.

## Security Boundary

To protect account credentials and financial controls:

- Tool execution handles connect strictly to the active profile database (`UserDB`).
- Agents possess zero access to the central database, organization memberships, or user passwords.
- All actions are recorded in rolling analytics logs. Learn more in [Keep Agents Away from Account Credentials](/docs/agents/keep-agents-away-from-account-credentials).

## Related Documentation

- [Open the Agent Hub](/docs/agents/open-agent-hub): Navigating to the agent interface.
- [Hosted, CLI and Terminal Modes Compared](/docs/agents/hosted-cli-terminal-modes-compared): Breakdown of hosted, CLI, and terminal workflows.
- [What Works on Mobile](/docs/agents/what-works-on-mobile): Platform differences on iOS and Android.
- [How Your Data Is Stored](/docs/settings-account/how-data-is-stored): Understanding the database security model.

```html
<p class="lead">Autonomous AI Agents in BusinessKit act as intelligent digital staff, capable of running terminal commands, managing stock, preparing invoices, and executing marketing tasks.</p>
<h2>Agent Architecture</h2>
<table>
  <thead>
    <tr>
      <th>Execution Mode</th>
      <th>Engine</th>
      <th>Key Use Case</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Hosted Models</strong></td>
      <td>Claude, Gemini, OpenAI via API</td>
      <td>Business planning, drafting, Q&A</td>
    </tr>
    <tr>
      <td><strong>Local CLI</strong></td>
      <td>Claude Code, Codex, Antigravity CLI</td>
      <td>Direct filesystem refactoring & builds</td>
    </tr>
    <tr>
      <td><strong>MCP Server</strong></td>
      <td>Stdio BusinessKit Tools</td>
      <td>External tool invocation & data queries</td>
    </tr>
  </tbody>
</table>
```

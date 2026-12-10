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

## Content / CMS HTML Export

```html
<p><strong>BusinessKit Agents are autonomous assistants that perform daily business operations and software tasks across your workspace.</strong> Instead of navigating multiple dashboards manually, you can instruct agents to receive stock shipments, generate customer invoices, publish blog articles, or run local coding tools, with all database queries strictly constrained to your active profile.</p>

<h2>Agent System Overview</h2>

<p>BusinessKit integrates a multi-mode agent architecture directly into the desktop and mobile interface:</p>

<pre><code class="language-plaintext">                          ┌───────────────────────────┐
                          │         Agent Hub         │
                          └─────────────┬─────────────┘
                                        │
           Selects execution mode based on environment &amp; preference
                                        │
       ┌────────────────────────────────┼────────────────────────────────┐
       │                                │                                │
       ▼                                ▼                                ▼
Hosted Cloud AI                  Local CLI Agents               Built-in Terminal
- Anthropic Claude               - Claude Code CLI              - Interactive shell
- OpenAI GPT &amp; Gemini            - Antigravity (AGY)            - Full ANSI support
- DeepSeek, Groq &amp; Ollama        - Codex CLI                    - Direct file outputs
       │                                │                                │
       └────────────────────────────────┼────────────────────────────────┘
                                        │
               Executes authorized tools via strict security bridge
                                        │
                                        ▼
                   ┌─────────────────────────────────────────┐
                   │    Profile Toolbelt (UserDB Only)       │
                   │  - inventory_receive_purchase_invoice   │
                   │  - invoice_create &amp; invoice_send        │
                   │  - product_update_pricing               │
                   │  - contact_create &amp; blog_post_create    │
                   └─────────────────────────────────────────┘</code></pre>

<h2>What Agents Can Do</h2>

<p>Agents interact with your operational database through a unified Rust toolbelt:</p>

<ul>
  <li><strong>Inventory Operations</strong>: Ingest supplier delivery bills, create purchase invoices, update catalog selling rates, and adjust stock counts.</li>
  <li><strong>Sales &amp; Billing</strong>: Draft invoices, send customer bills, and compute tax totals automatically.</li>
  <li><strong>Content &amp; Publishing</strong>: Generate blog posts, format website pages, and schedule marketing announcements.</li>
  <li><strong>CRM Automation</strong>: Record new leads, update deal values, and organize contact lists.</li>
</ul>

<h2>Three Distinct Execution Modes</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Hosted API Mode</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Hosted API Mode</strong>: Stream replies directly from commercial providers (Anthropic, OpenAI, Google Gemini, DeepSeek, Groq) or local Ollama endpoints with zero installation.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Headless CLI Subprocess Runner</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Headless CLI Subprocess Runner</strong>: Launch local terminal binaries like Claude Code or Antigravity with streamed tool calls and session resumption.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Interactive Terminal (PTY)</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Interactive Terminal (PTY)</strong>: Work in a real pseudo-terminal embedded in the desktop app with full terminal command execution.</p>
    </div>
  </div>
</div>

<p>Review <a href="/docs/agents/hosted-cli-terminal-modes-compared">Hosted, CLI and Terminal Modes Compared</a> for mode details.</p>

<h2>Security Boundary</h2>

<p>To protect account credentials and financial controls:</p>

<ul>
  <li>Tool execution handles connect strictly to the active profile database (<code>UserDB</code>).</li>
  <li>Agents possess zero access to the central database, organization memberships, or user passwords.</li>
  <li>All actions are recorded in rolling analytics logs. Learn more in <a href="/docs/agents/keep-agents-away-from-account-credentials">Keep Agents Away from Account Credentials</a>.</li>
</ul>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can an agent modify my central account credentials or billing plan?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. The agent toolbelt operates strictly inside the active profile database. Agents have zero network access or query handles for the central database.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What execution modes do BusinessKit agents support?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit supports hosted cloud models, local CLI coding agents such as Claude and Antigravity, and interactive desktop pseudo-terminal sessions.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Do agents execute actions autonomously or require approval?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Agents run multi-turn tool loops to perform verified actions such as creating invoices, receiving inventory, and drafting posts with full audit logging.</p>
    </div>
  </div>
</div>
```

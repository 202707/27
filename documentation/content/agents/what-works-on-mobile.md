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

## Content / CMS HTML Export

```html
<p><strong>Mobile devices support Hosted Agent Mode and database tools, but cannot run local CLI binaries or interactive terminal sessions.</strong> On iOS and Android, BusinessKit allows you to chat with cloud models, execute operational slash commands, and automate database updates, while desktop-only developer features remain hidden.</p>

<h2>Mobile versus Desktop Feature Support</h2>

<p>Mobile operating system sandboxing enforces specific technical boundaries:</p>

<table>
  <thead>
    <tr>
      <th>Agent Feature</th>
      <th>Desktop (macOS / Windows)</th>
      <th>Mobile (iOS / Android)</th>
      <th>Technical Reason</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Hosted AI Chat</strong></td>
      <td>Supported</td>
      <td>Supported</td>
      <td>Direct HTTPS API streaming</td>
    </tr>
    <tr>
      <td><strong>Operational Toolbelt</strong></td>
      <td>Supported</td>
      <td>Supported</td>
      <td>Executes via mobile-bundled TLS engine</td>
    </tr>
    <tr>
      <td><strong>Slash Commands (<code>/bill</code>)</strong></td>
      <td>Supported</td>
      <td>Supported</td>
      <td>Resolves directly to database tool handlers</td>
    </tr>
    <tr>
      <td><strong>Session History Sync</strong></td>
      <td>Supported</td>
      <td>Supported</td>
      <td>Cloud database persistence</td>
    </tr>
    <tr>
      <td><strong>Local CLI Subprocesses</strong></td>
      <td>Supported</td>
      <td>Not Supported</td>
      <td>Mobile sandbox blocks arbitrary binary execution</td>
    </tr>
    <tr>
      <td><strong>Built-in PTY Terminal</strong></td>
      <td>Supported</td>
      <td>Not Supported</td>
      <td>Requires desktop pseudo-terminal system calls</td>
    </tr>
  </tbody>
</table>

<pre><code class="language-plaintext">Mobile Device (iPhone / Android)
+─────────────────────────────────────────────────────────+
|               Mobile Agent Hub Interface                |
|  - Hosted AI Chat (Streaming via HTTPS)                 |
|  - Full Toolbelt (/bill, /inventory, /blog)             |
|  - Profile History &amp; Analytics Sync                     |
+────────────────────────────┬────────────────────────────+
                             │
     [CLI and Terminal tabs hidden automatically]
                             │
                             ▼
+─────────────────────────────────────────────────────────+
|          Cloud Profile Database (UserDB)                |
|  - Syncs operations and chat records to desktop         |
+─────────────────────────────────────────────────────────+</code></pre>

<h2>What Works on Mobile</h2>

<p>You can perform full business operations from your phone:</p>

<ul>
  <li><strong>Conversational Queries</strong>: Ask about daily sales, customer balances, or pending supplier orders.</li>
  <li><strong>Fast-Path Slash Commands</strong>: Execute <code>/bill</code> to generate customer invoices on the floor, or <code>/inventory</code> to check stock levels from the stockroom.</li>
  <li><strong>Stock Receiving</strong>: Chat with an agent to log incoming inventory receipts as deliveries arrive at your loading dock.</li>
  <li><strong>Content Drafting</strong>: Draft social updates or blog posts while away from your desk.</li>
</ul>

<h2>What Requires a Desktop Computer</h2>

<p>Certain technical capabilities are restricted to macOS and Windows:</p>

<ul>
  <li>Spawning local developer coding tools like Claude Code, Antigravity (<code>agy</code>), or Codex.</li>
  <li>Accessing the built-in interactive shell terminal (<code>xterm.js</code>).</li>
  <li>Running desktop MCP stdio servers to link external IDEs to BusinessKit data.</li>
</ul>

<p>If you attempt to access terminal functionality on mobile, review <a href="/docs/agents/fix-missing-terminal-on-mobile">Fix a Missing Terminal on Mobile</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I use agent slash commands on my mobile phone?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. All operational slash commands such as /bill, /inventory, and /receive-stock execute reliably in hosted mode on iOS and Android.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Why is the Terminal tab missing on mobile devices?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Mobile operating systems sandbox applications and prohibit spawning interactive shell subprocesses. The Terminal tab is hidden on iOS and Android.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Do mobile agent chats sync with my desktop history?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. All chat sessions, tool outputs, and token counts are stored in your profile database and synchronize across all authenticated devices.</p>
    </div>
  </div>
</div>
```

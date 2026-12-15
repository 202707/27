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

## Content / CMS HTML Export

```html
<p><strong>BusinessKit provides three execution modes for agents: Hosted API mode, Headless CLI mode, and Interactive Terminal mode.</strong> Hosted mode handles quick database automation using commercial LLMs across desktop and mobile, while CLI and Terminal modes unlock deep local developer workflows and file modifications on desktop computers.</p>

<h2>Feature Comparison Matrix</h2>

<table>
  <thead>
    <tr>
      <th>Feature / Capability</th>
      <th>Hosted Mode</th>
      <th>Headless CLI Mode</th>
      <th>Built-in Terminal</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Primary Use Case</strong></td>
      <td>Business inquiries, billing, tools</td>
      <td>Coding, multi-file refactoring</td>
      <td>Interactive shell scripting, git</td>
    </tr>
    <tr>
      <td><strong>Supported Devices</strong></td>
      <td>macOS, Windows, iOS, Android</td>
      <td>macOS, Windows (Desktop only)</td>
      <td>macOS, Windows (Desktop only)</td>
    </tr>
    <tr>
      <td><strong>Underlying Engine</strong></td>
      <td>Streaming API (Claude, GPT, Gemini)</td>
      <td>Local CLI binary (<code>claude</code>, <code>agy</code>)</td>
      <td>Pseudo-terminal (<code>portable-pty</code>)</td>
    </tr>
    <tr>
      <td><strong>Toolbelt Integration</strong></td>
      <td>Direct UserDB tool calling</td>
      <td>Native MCP server over stdio</td>
      <td>Standard terminal commands</td>
    </tr>
    <tr>
      <td><strong>Prerequisites</strong></td>
      <td>None (cloud provider ready)</td>
      <td>Installed CLI binary in system PATH</td>
      <td>None (uses default system shell)</td>
    </tr>
    <tr>
      <td><strong>Output Presentation</strong></td>
      <td>Clean chat bubbles &amp; markdown</td>
      <td>Structured NDJSON tool stream</td>
      <td>Raw ANSI terminal rendering</td>
    </tr>
  </tbody>
</table>

<pre><code class="language-plaintext">                              Execution Architecture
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
└──────────────────┘            └──────────────────┘            └──────────────────┘</code></pre>

<h2>Hosted Mode</h2>

<p>Hosted mode connects directly to leading commercial AI models over streaming HTTPS. It requires no local command-line tools and works identically on desktop and mobile.</p>

<ul>
  <li><strong>Strengths</strong>: Immediate setup, fast conversational responses, mobile compatibility, and automated tool calling against your database.</li>
  <li><strong>Best For</strong>: Generating invoices with <code>/bill</code>, checking low stock with <code>/inventory</code>, authoring blog posts, and analyzing profit figures.</li>
  <li>Learn more in <a href="/docs/agents/chat-with-hosted-ai-models">Chat with Hosted AI Models</a>.</li>
</ul>

<h2>Headless CLI Mode</h2>

<p>CLI mode launches local coding agent binaries (such as Claude Code, Antigravity, or OpenAI Codex) as background subprocesses managed by BusinessKit.</p>

<ul>
  <li><strong>Strengths</strong>: Leverages your local developer toolchain, automated unit test runs, and deep file edits with structured progress feeds.</li>
  <li><strong>Best For</strong>: Building custom integrations, generating website templates, and managing code repositories.</li>
  <li>Learn more in <a href="/docs/agents/run-local-cli-agents">Run Local CLI Agents</a>.</li>
</ul>

<h2>Built-in Terminal Mode</h2>

<p>Terminal mode embeds a complete interactive pseudo-terminal (PTY) into the desktop app powered by <code>portable-pty</code> and rendered with <code>xterm.js</code>.</p>

<ul>
  <li><strong>Strengths</strong>: Full terminal control with color themes, arrow key navigation, keyboard interrupts, and direct access to profile <code>output/</code> folders.</li>
  <li><strong>Best For</strong>: Running git operations, compiling scripts, monitoring build logs, and inspecting local files.</li>
  <li>Learn more in <a href="/docs/agents/work-in-built-in-terminal">Work in the Built-in Terminal</a>.</li>
</ul>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I run local CLI agents on iOS or Android devices?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Local CLI agents and interactive PTY terminals require desktop operating systems with native subprocess execution. Mobile devices use hosted API mode.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Which mode is best for simple operational questions and inventory checks?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Hosted mode provides the fastest turnaround for quick business inquiries, draft generation, and database tool execution without local prerequisites.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Do local CLI agents require their own API keys or subscriptions?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. CLI binaries such as Claude Code or Antigravity rely on your existing local CLI environment authentication and developer credentials.</p>
    </div>
  </div>
</div>
```

---
title: "Open Agent Hub"
subtitle: "Navigate the Workspace Agent Hub Interface"
seo_title: "Agents: Launching and Navigating the Agent Hub Workspace"
slug: open-agent-hub
description: "Learn how to open the Agent Hub in BusinessKit, select execution modes, navigate conversation histories, and start automated tasks for your business profile."
app: agents
collection: "Get Started"
type: recipe
order: 2
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src/components/agents/
  - src-tauri/src/commands/agents/mod.rs
related:
  - agents/what-are-agents
  - agents/hosted-cli-terminal-modes-compared
  - agents/use-slash-commands
  - settings-account/switch-profiles-organizations
faq:
  - q: "Where do I find the Agent Hub in the BusinessKit dashboard?"
  - a: "Click the Agents icon in the left navigation sidebar or press the Command or Control plus K shortcut to open the agent command palette."
  - q: "Are chat conversations saved if I switch to another dashboard app?"
  - a: "Yes. Active chat threads persist in your profile database, allowing you to switch between Shop, Accounting, and Agents without losing context."
  - q: "Can I open multiple agent chat tabs simultaneously?"
  - a: "Yes. You can create multiple concurrent conversation threads to handle separate workflows such as inventory restocking and blog drafting."
---

**You can open the Agent Hub from the left navigation sidebar or using quick keyboard shortcuts across any workspace.** The Agent Hub serves as your central control room for interacting with hosted AI models, launching local CLI subprocesses, managing terminal sessions, and running slash commands against your business database.

## Accessing the Agent Hub

To launch the Agent Hub interface:

1. Locate the left navigation bar in the BusinessKit desktop or mobile app.
2. Click **Agents** (represented by the terminal brain icon) to navigate to `/dashboard/agents`.
3. Alternatively, press `Cmd + K` (macOS) or `Ctrl + K` (Windows/Linux) from any screen to summon the quick agent command palette.

```text
Dashboard Navigation Sidebar
  ├── Shop & POS
  ├── Products & Inventory
  ├── Accounts & Taxes
  ├── CRM & Social
  └── Agents  <─── [Click here or press Cmd+K]
        ├── New Chat Thread
        ├── Mode Switcher (Hosted / CLI / Terminal)
        ├── Saved Sessions & History
        └── Agent Tools & Analytics
```

## Agent Hub Interface Layout

When the Agent Hub opens, the workspace is arranged into four primary zones:

| Interface Region | Purpose | Available Actions |
| --- | --- | --- |
| **Header Toolbar** | Session management and mode selection | Switch between Hosted, CLI, and Terminal; change model |
| **Chat Stream View** | Real-time conversation stream | View token streaming, tool call execution, and diff blocks |
| **Prompt Input Box** | Command entry and tool triggers | Type prompts, execute `/slash` commands, or upload files |
| **Sidebar Drawer** | Conversation history and session settings | Pin threads, review token usage, and adjust brand voice |

## Starting Your First Agent Session

1. Open the Agent Hub.
2. Select your desired execution mode in the top selector:
   - **Hosted**: Quick conversational queries and tool assistance.
   - **CLI**: Advanced file modifications using local coding tools.
   - **Terminal**: Interactive shell commands.
3. In the prompt box, type a request such as `Check low stock inventory` or use a fast-path command like `/inventory`.
4. Press `Enter` to start execution.

Learn more about commands in [Use Slash Commands](/docs/agents/use-slash-commands).

## Related Documentation

- [What Are Agents](/docs/agents/what-are-agents): Architecture and security model of BusinessKit agents.
- [Hosted, CLI and Terminal Modes Compared](/docs/agents/hosted-cli-terminal-modes-compared): Understanding each mode's capabilities.
- [Use Slash Commands](/docs/agents/use-slash-commands): Fast-path shortcuts for frequent tasks.
- [Switch Profiles and Organizations](/docs/settings-account/switch-profiles-organizations): Managing profile boundaries for agent tasks.

## Content / CMS HTML Export

```html
<p><strong>You can open the Agent Hub from the left navigation sidebar or using quick keyboard shortcuts across any workspace.</strong> The Agent Hub serves as your central control room for interacting with hosted AI models, launching local CLI subprocesses, managing terminal sessions, and running slash commands against your business database.</p>

<h2>Accessing the Agent Hub</h2>

<p>To launch the Agent Hub interface:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Locate the left navigation bar</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Locate the left navigation bar in the BusinessKit desktop or mobile app.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click Agents to navigate to /dashboard/agents</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Agents</strong> (represented by the terminal brain icon) to navigate to <code>/dashboard/agents</code>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Alternatively</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Alternatively, press <kbd class="tech-kbd">Cmd</kbd> + <kbd class="tech-kbd">K</kbd> (macOS) or <kbd class="tech-kbd">Ctrl</kbd> + <kbd class="tech-kbd">K</kbd> (Windows/Linux) from any screen to summon the quick agent command palette.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Dashboard Navigation Sidebar
  ├── Shop &amp; POS
  ├── Products &amp; Inventory
  ├── Accounts &amp; Taxes
  ├── CRM &amp; Social
  └── Agents  &lt;─── [Click here or press Cmd+K]
        ├── New Chat Thread
        ├── Mode Switcher (Hosted / CLI / Terminal)
        ├── Saved Sessions &amp; History
        └── Agent Tools &amp; Analytics</code></pre>

<h2>Agent Hub Interface Layout</h2>

<p>When the Agent Hub opens, the workspace is arranged into four primary zones:</p>

<table>
  <thead>
    <tr>
      <th>Interface Region</th>
      <th>Purpose</th>
      <th>Available Actions</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Header Toolbar</strong></td>
      <td>Session management and mode selection</td>
      <td>Switch between Hosted, CLI, and Terminal; change model</td>
    </tr>
    <tr>
      <td><strong>Chat Stream View</strong></td>
      <td>Real-time conversation stream</td>
      <td>View token streaming, tool call execution, and diff blocks</td>
    </tr>
    <tr>
      <td><strong>Prompt Input Box</strong></td>
      <td>Command entry and tool triggers</td>
      <td>Type prompts, execute <code>/slash</code> commands, or upload files</td>
    </tr>
    <tr>
      <td><strong>Sidebar Drawer</strong></td>
      <td>Conversation history and session settings</td>
      <td>Pin threads, review token usage, and adjust brand voice</td>
    </tr>
  </tbody>
</table>

<h2>Starting Your First Agent Session</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the Agent Hub</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the Agent Hub.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Select your desired execution mode</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select your desired execution mode in the top selector:</p>
      <ul>
        <li><strong>Hosted</strong>: Quick conversational queries and tool assistance.</li>
        <li><strong>CLI</strong>: Advanced file modifications using local coding tools.</li>
        <li><strong>Terminal</strong>: Interactive shell commands.</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the prompt box</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the prompt box, type a request such as <code>Check low stock inventory</code> or use a fast-path command like <code>/inventory</code>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Press Enter to start execution</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Press <kbd class="tech-kbd">Enter</kbd> to start execution.</p>
    </div>
  </div>
</div>

<p>Learn more about commands in <a href="/docs/agents/use-slash-commands">Use Slash Commands</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Where do I find the Agent Hub in the BusinessKit dashboard?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Click the Agents icon in the left navigation sidebar or press the Command or Control plus K shortcut to open the agent command palette.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Are chat conversations saved if I switch to another dashboard app?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Active chat threads persist in your profile database, allowing you to switch between Shop, Accounting, and Agents without losing context.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I open multiple agent chat tabs simultaneously?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. You can create multiple concurrent conversation threads to handle separate workflows such as inventory restocking and blog drafting.</p>
    </div>
  </div>
</div>
```

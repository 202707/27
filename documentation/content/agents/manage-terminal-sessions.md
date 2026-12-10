---
title: "Manage Terminals"
subtitle: "Spawn, Switch, and Terminate Desktop Terminals"
seo_title: "Agents: Managing Multi-Tab PTY Terminal Sessions"
slug: manage-terminal-sessions
description: "Learn how to spawn concurrent terminal sessions, switch tabs, resize canvases, and terminate background shells in the BusinessKit desktop Agent Hub interface."
app: agents
collection: "Built-in Terminal"
type: recipe
order: 11
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/commands/agents/pty.rs
related:
  - agents/work-in-built-in-terminal
  - agents/hosted-cli-terminal-modes-compared
  - agents/where-agent-files-go
  - settings-account/switch-profiles-organizations
faq:
  - q: "Can I run multiple terminal sessions simultaneously?"
  - a: "Yes. BusinessKit maintains a PtySessionManager that supports multiple concurrent terminal tabs, each running an isolated shell process."
  - q: "What happens to running terminal sessions when I switch profiles?"
  - a: "Terminal sessions remain linked to their originating profile; switching profiles pauses background terminal display until you return to that profile."
  - q: "How do I cleanly terminate a hanging terminal session?"
  - a: "Click the Close button (x) on the terminal tab, which triggers pty_kill to send a kill signal to the child process and free system memory."
---

**BusinessKit allows you to manage multiple concurrent terminal sessions with dedicated tabs, dynamic resizing, and process termination.** Through the `PtySessionManager` in the Rust backend, each session runs independently inside your profile's workspace directory, providing parallel shell environments for builds, servers, and git commands.

## Session Lifecycle Management

The terminal manager coordinates processes between the Tauri frontend and OS pseudo-terminals:

```text
[User Clicks "+ New Tab"]
          │
          ▼
┌────────────────────────────────────────────────────────┐
│ Rust Backend: `pty_spawn`                              │
│ - Allocates unique `session_id`                        │
│ - Spawns PTY master & child shell process              │
│ - Creates output history buffer                        │
│ - Registers in `PtySessionManager` hashmap             │
└─────────────────────────┬──────────────────────────────┘
                          │ Emits: `pty-output` stream
                          ▼
┌────────────────────────────────────────────────────────┐
│ Frontend: xterm.js Tab View                            │
│ - Connects keyboard input via `pty_write`              │
│ - Syncs viewport dimensions via `pty_resize`           │
│ - Closes session cleanly via `pty_kill`                │
└────────────────────────────────────────────────────────┘
```

## Managing Terminal Sessions

### 1. Spawning Concurrent Terminal Tabs

1. In the Agent Hub terminal view, click the **+ (New Tab)** button on the terminal tab bar.
2. BusinessKit spawns an independent shell instance with its own working environment.
3. You can run a long-running dev server in one tab while executing git commands or file operations in another.

### 2. Switching Between Active Tabs

- Click any tab in the header bar to switch focus.
- The terminal canvas immediately restores the session's active screen state and output history.
- Running processes in background tabs continue executing without interruption.

### 3. Dynamic Terminal Resizing

When you resize the BusinessKit application window or drag the terminal drawer split:

1. The frontend calculates current column and row metrics.
2. It invokes `pty_resize(session_id, cols, rows)`.
3. The underlying operating system PTY updates its terminal window size, preventing text wrapping anomalies during command output.

### 4. Terminating Sessions

To terminate a session and release operating system resources:

- Type `exit` and press `Enter` in the terminal prompt.
- Alternatively, click the **x** button on the target terminal tab.
- BusinessKit invokes `pty_kill`, signals the process killer, and unregisters the session from memory.

Review [Work in the Built-in Terminal](/docs/agents/work-in-built-in-terminal) for everyday terminal usage.

## Related Documentation

- [Work in the Built-in Terminal](/docs/agents/work-in-built-in-terminal): Guide to interactive command execution.
- [Hosted, CLI and Terminal Modes Compared](/docs/agents/hosted-cli-terminal-modes-compared): Choosing the right execution mode.
- [Where Agent Files Go](/docs/agents/where-agent-files-go): Workspace directory structure and outputs.
- [Switch Profiles and Organizations](/docs/settings-account/switch-profiles-organizations): How workspaces transition across profiles.

## Content / CMS HTML Export

```html
<p><strong>BusinessKit allows you to manage multiple concurrent terminal sessions with dedicated tabs, dynamic resizing, and process termination.</strong> Through the <code>PtySessionManager</code> in the Rust backend, each session runs independently inside your profile's workspace directory, providing parallel shell environments for builds, servers, and git commands.</p>

<h2>Session Lifecycle Management</h2>

<p>The terminal manager coordinates processes between the Tauri frontend and OS pseudo-terminals:</p>

<pre><code class="language-plaintext">[User Clicks &quot;+ New Tab&quot;]
          │
          ▼
┌────────────────────────────────────────────────────────┐
│ Rust Backend: `pty_spawn`                              │
│ - Allocates unique `session_id`                        │
│ - Spawns PTY master &amp; child shell process              │
│ - Creates output history buffer                        │
│ - Registers in `PtySessionManager` hashmap             │
└─────────────────────────┬──────────────────────────────┘
                          │ Emits: `pty-output` stream
                          ▼
┌────────────────────────────────────────────────────────┐
│ Frontend: xterm.js Tab View                            │
│ - Connects keyboard input via `pty_write`              │
│ - Syncs viewport dimensions via `pty_resize`           │
│ - Closes session cleanly via `pty_kill`                │
└────────────────────────────────────────────────────────┘</code></pre>

<h2>Managing Terminal Sessions</h2>

<h3>1. Spawning Concurrent Terminal Tabs</h3>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. In the Agent Hub terminal view</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the Agent Hub terminal view, click the <strong>+ (New Tab)</strong> button on the terminal tab bar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. BusinessKit spawns an independent shell instance</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit spawns an independent shell instance with its own working environment.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. You can run a long-running dev</div>
    <div data-type="step-content" class="tech-step__content">
      <p>You can run a long-running dev server in one tab while executing git commands or file operations in another.</p>
    </div>
  </div>
</div>

<h3>2. Switching Between Active Tabs</h3>

<ul>
  <li>Click any tab in the header bar to switch focus.</li>
  <li>The terminal canvas immediately restores the session's active screen state and output history.</li>
  <li>Running processes in background tabs continue executing without interruption.</li>
</ul>

<h3>3. Dynamic Terminal Resizing</h3>

<p>When you resize the BusinessKit application window or drag the terminal drawer split:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. The frontend calculates current column</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The frontend calculates current column and row metrics.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. It invokes pty_resize</div>
    <div data-type="step-content" class="tech-step__content">
      <p>It invokes <code>pty_resize(session_id, cols, rows)</code>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. The underlying operating system PTY updates</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The underlying operating system PTY updates its terminal window size, preventing text wrapping anomalies during command output.</p>
    </div>
  </div>
</div>

<h3>4. Terminating Sessions</h3>

<p>To terminate a session and release operating system resources:</p>

<ul>
  <li>Type <code>exit</code> and press <kbd class="tech-kbd">Enter</kbd> in the terminal prompt.</li>
  <li>Alternatively, click the <strong>x</strong> button on the target terminal tab.</li>
  <li>BusinessKit invokes <code>pty_kill</code>, signals the process killer, and unregisters the session from memory.</li>
</ul>

<p>Review <a href="/docs/agents/work-in-built-in-terminal">Work in the Built-in Terminal</a> for everyday terminal usage.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I run multiple terminal sessions simultaneously?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. BusinessKit maintains a PtySessionManager that supports multiple concurrent terminal tabs, each running an isolated shell process.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens to running terminal sessions when I switch profiles?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Terminal sessions remain linked to their originating profile; switching profiles pauses background terminal display until you return to that profile.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How do I cleanly terminate a hanging terminal session?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Click the Close button (x) on the terminal tab, which triggers pty_kill to send a kill signal to the child process and free system memory.</p>
    </div>
  </div>
</div>
```

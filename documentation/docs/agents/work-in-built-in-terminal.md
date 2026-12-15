---
title: "Built-in Terminal"
subtitle: "Run Interactive Commands in Desktop Shell"
seo_title: "Agents: Executing Shell Commands in the Built-in Terminal"
slug: work-in-built-in-terminal
description: "Use the embedded desktop pseudo-terminal in BusinessKit to execute shell scripts, run git commands, and manage workspace files with full ANSI color support."
app: agents
collection: "Built-in Terminal"
type: recipe
order: 10
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/commands/agents/pty.rs
related:
  - agents/hosted-cli-terminal-modes-compared
  - agents/manage-terminal-sessions
  - agents/where-agent-files-go
  - agents/fix-missing-terminal-on-mobile
faq:
  - q: "Is the built-in terminal available on mobile devices?"
  - a: "No. The built-in pseudo-terminal requires native desktop system calls and is supported exclusively on macOS and Windows."
  - q: "What shell does the built-in terminal launch by default?"
  - a: "The terminal launches your operating system's default interactive shell, such as zsh or bash on macOS and PowerShell on Windows."
  - q: "Where does the terminal start its working directory?"
  - a: "The terminal session opens directly inside your profile workspace directory at ~/.businesskit/profiles/{profile_id}/workspace/."
---

**The built-in terminal provides a full interactive desktop shell embedded directly within BusinessKit.** Powered by `portable-pty` and rendered with `xterm.js`, it allows developers and store operators to run arbitrary shell commands, manage git repositories, run compilation scripts, and inspect local profile files without switching windows.

## Built-in Terminal Features

The embedded terminal offers the capabilities of a dedicated terminal emulator:

| Capability | Technical Details |
| --- | --- |
| **Terminal Engine** | Native pseudo-terminal (PTY) using `portable-pty` |
| **Frontend Renderer** | High-performance `xterm.js` canvas renderer |
| **Color Support** | Full 24-bit true color and standard ANSI escape sequences |
| **Keyboard Controls** | Arrow keys, tab completion, history scrolling, and `Ctrl + C` interrupts |
| **Window Resizing** | Dynamic PTY dimension synchronization (`pty_resize`) |
| **Workspace Scoping** | Initial working directory set to active profile workspace |

```text
BusinessKit Desktop Window
┌─────────────────────────────────────────────────────────────┐
│ Agent Hub Header: [Hosted] [CLI] [Terminal]                 │
├─────────────────────────────────────────────────────────────┤
│ xterm.js Terminal Canvas:                                   │
│                                                             │
│ ➜  workspace git:(main) git status                          │
│ On branch main                                              │
│ Changes to be committed:                                    │
│   modified:   themes/custom-store.css                       │
│                                                             │
│ ➜  workspace ls -la output/                                 │
│ total 16                                                    │
│ -rw-r--r--  1 staff  2048 Oct 23 18:20 quarterly-report.csv │
│                                                             │
│ ➜  workspace █                                              │
└─────────────────────────────────────────────────────────────┘
```

## Opening and Using the Terminal

### 1. Launch the Terminal

1. Open the [Agent Hub](/docs/agents/open-agent-hub) (`Cmd + K` or select **Agents** from the sidebar).
2. In the top toolbar mode switcher, click **Terminal**.
3. BusinessKit calls `pty_spawn` to launch your system's default shell inside `~/.businesskit/profiles/{profile_id}/workspace/`.

### 2. Run Interactive Shell Commands

You can run standard developer commands directly:

- **Version Control**: Run `git status`, `git commit`, and `git push` against your local repositories.
- **Node.js / Python Scripts**: Execute build tools, run automated test suites, or trigger local data formatters.
- **File Management**: Inspect generated artifacts in the `output/` directory using `ls -la output/`. See [Where Agent Files Go](/docs/agents/where-agent-files-go).

### 3. Keyboard Shortcuts and Control Signals

- Press `Ctrl + C` to terminate a running command.
- Press `Tab` for command and path autocomplete.
- Use `Up` and `Down` arrow keys to cycle through your shell history.

To manage concurrent terminal tabs, review [Manage Terminal Sessions](/docs/agents/manage-terminal-sessions).

## Related Documentation

- [Hosted, CLI and Terminal Modes Compared](/docs/agents/hosted-cli-terminal-modes-compared): Understanding the three agent modes.
- [Manage Terminal Sessions](/docs/agents/manage-terminal-sessions): Spawning, switching, and terminating terminal sessions.
- [Where Agent Files Go](/docs/agents/where-agent-files-go): Locating workspace and output directories.
- [Fix a Missing Terminal on Mobile](/docs/agents/fix-missing-terminal-on-mobile): Platform restrictions and mobile boundaries.

## Content / CMS HTML Export

```html
<p><strong>The built-in terminal provides a full interactive desktop shell embedded directly within BusinessKit.</strong> Powered by <code>portable-pty</code> and rendered with <code>xterm.js</code>, it allows developers and store operators to run arbitrary shell commands, manage git repositories, run compilation scripts, and inspect local profile files without switching windows.</p>

<h2>Built-in Terminal Features</h2>

<p>The embedded terminal offers the capabilities of a dedicated terminal emulator:</p>

<table>
  <thead>
    <tr>
      <th>Capability</th>
      <th>Technical Details</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Terminal Engine</strong></td>
      <td>Native pseudo-terminal (PTY) using <code>portable-pty</code></td>
    </tr>
    <tr>
      <td><strong>Frontend Renderer</strong></td>
      <td>High-performance <code>xterm.js</code> canvas renderer</td>
    </tr>
    <tr>
      <td><strong>Color Support</strong></td>
      <td>Full 24-bit true color and standard ANSI escape sequences</td>
    </tr>
    <tr>
      <td><strong>Keyboard Controls</strong></td>
      <td>Arrow keys, tab completion, history scrolling, and <kbd class="tech-kbd">Ctrl</kbd> + <kbd class="tech-kbd">C</kbd> interrupts</td>
    </tr>
    <tr>
      <td><strong>Window Resizing</strong></td>
      <td>Dynamic PTY dimension synchronization (<code>pty_resize</code>)</td>
    </tr>
    <tr>
      <td><strong>Workspace Scoping</strong></td>
      <td>Initial working directory set to active profile workspace</td>
    </tr>
  </tbody>
</table>

<pre><code class="language-plaintext">BusinessKit Desktop Window
┌─────────────────────────────────────────────────────────────┐
│ Agent Hub Header: [Hosted] [CLI] [Terminal]                 │
├─────────────────────────────────────────────────────────────┤
│ xterm.js Terminal Canvas:                                   │
│                                                             │
│ ➜  workspace git:(main) git status                          │
│ On branch main                                              │
│ Changes to be committed:                                    │
│   modified:   themes/custom-store.css                       │
│                                                             │
│ ➜  workspace ls -la output/                                 │
│ total 16                                                    │
│ -rw-r--r--  1 staff  2048 Oct 23 18:20 quarterly-report.csv │
│                                                             │
│ ➜  workspace █                                              │
└─────────────────────────────────────────────────────────────┘</code></pre>

<h2>Opening and Using the Terminal</h2>

<h3>1. Launch the Terminal</h3>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the Agent Hub</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the <a href="/docs/agents/open-agent-hub">Agent Hub</a> (<kbd class="tech-kbd">Cmd</kbd> + <kbd class="tech-kbd">K</kbd> or select <strong>Agents</strong> from the sidebar).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. In the top toolbar mode switcher</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the top toolbar mode switcher, click <strong>Terminal</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. BusinessKit calls pty_spawn to launch your</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit calls <code>pty_spawn</code> to launch your system's default shell inside <code>~/.businesskit/profiles/{profile_id}/workspace/</code>.</p>
    </div>
  </div>
</div>

<h3>2. Run Interactive Shell Commands</h3>

<p>You can run standard developer commands directly:</p>

<ul>
  <li><strong>Version Control</strong>: Run <code>git status</code>, <code>git commit</code>, and <code>git push</code> against your local repositories.</li>
  <li><strong>Node.js / Python Scripts</strong>: Execute build tools, run automated test suites, or trigger local data formatters.</li>
  <li><strong>File Management</strong>: Inspect generated artifacts in the <code>output/</code> directory using <code>ls -la output/</code>. See <a href="/docs/agents/where-agent-files-go">Where Agent Files Go</a>.</li>
</ul>

<h3>3. Keyboard Shortcuts and Control Signals</h3>

<ul>
  <li>Press <kbd class="tech-kbd">Ctrl</kbd> + <kbd class="tech-kbd">C</kbd> to terminate a running command.</li>
  <li>Press <code>Tab</code> for command and path autocomplete.</li>
  <li>Use <code>Up</code> and <code>Down</code> arrow keys to cycle through your shell history.</li>
</ul>

<p>To manage concurrent terminal tabs, review <a href="/docs/agents/manage-terminal-sessions">Manage Terminal Sessions</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Is the built-in terminal available on mobile devices?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. The built-in pseudo-terminal requires native desktop system calls and is supported exclusively on macOS and Windows.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What shell does the built-in terminal launch by default?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The terminal launches your operating system's default interactive shell, such as zsh or bash on macOS and PowerShell on Windows.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Where does the terminal start its working directory?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>The terminal session opens directly inside your profile workspace directory at ~/.businesskit/profiles/{profile_id}/workspace/.</p>
    </div>
  </div>
</div>
```

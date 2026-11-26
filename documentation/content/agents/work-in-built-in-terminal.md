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

```html
<p class="lead">Run standard zsh/bash scripts, execute git operations, and launch local development servers directly from the built-in PTY terminal pane.</p>
```

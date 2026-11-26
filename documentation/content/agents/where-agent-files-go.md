---
title: "Agent Files"
subtitle: "Storage Locations for Agent Workspace Files"
seo_title: "Agents: File Storage Locations and Working Sandboxes"
slug: where-agent-files-go
description: "Learn where BusinessKit stores agent code, output artifacts, and temporary workspace caches on your local machine. Keep your profile files organized safely."
app: agents
collection: "Local CLI Agents"
type: recipe
order: 8
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/commands/agents/cli.rs
  - src-tauri/src/commands/agents/pty.rs
related:
  - agents/run-local-cli-agents
  - agents/work-in-built-in-terminal
  - agents/why-agents-dont-ask-folder-trust
  - settings-account/how-data-is-stored
faq:
  - q: "Where are agent files stored on my computer?"
  - a: "Agent files reside in ~/.businesskit/profiles/{profile_id}/workspace/ and inside the profile-specific output/ folder on your desktop machine."
  - q: "Is the agent workspace directory backed up to the cloud database?"
  - a: "No. The workspace folder acts as a disposable local cache for code compilation and temporary file editing; database records remain in the cloud."
  - q: "Can I safely delete the agent workspace directory to free up disk space?"
  - a: "Yes. Deleting the cache directory does not alter your invoices or catalog data; BusinessKit recreates the folder automatically when an agent runs."
---

**BusinessKit organizes agent files into dedicated local directories under your user home folder.** Each profile gets an isolated workspace path and an output folder for generated code, website templates, and scripts, ensuring that code changes made in one business profile never mix with another.

## Directory Structure Overview

When you launch local CLI agents or terminal sessions, BusinessKit manages two primary on-disk paths:

| Directory Path | Role and Purpose | Lifecycle |
| --- | --- | --- |
| `~/.businesskit/profiles/{profile_id}/workspace/` | Primary working directory for CLI agent subprocesses | Disposable local cache; created on demand |
| `~/.businesskit/profiles/{profile_id}/output/` | Destination folder for artifacts, exports, and build outputs | Persistent across sessions |

```text
~/.businesskit/
  └── profiles/
        ├── prof_retail_01/
        │     ├── workspace/    <─── CLI agent runs here (git, tests, edits)
        │     └── output/       <─── Generated reports, build assets, and exports
        └── prof_consulting_02/
              ├── workspace/    <─── Completely isolated workspace for consulting
              └── output/       <─── Client deliverables and generated invoices
```

## How Agents Use the Workspace Folder

When Claude Code or Antigravity executes in CLI mode:

1. BusinessKit verifies that the target directory exists for the open profile. If missing, it creates the folder automatically.
2. The agent sets its current working directory (`cwd`) to `~/.businesskit/profiles/{profile_id}/workspace/`.
3. Any files written, edited, or compiled by the agent stay inside this profile boundary.
4. If the agent generates deliverables (such as website themes or CSV exports), it places them in the `output/` directory for easy access.

## Accessing Generated Files

To view files produced by your agents:

1. Open your desktop terminal or file explorer.
2. Navigate to your user home directory:
   - **macOS/Linux**: `cd ~/.businesskit/profiles/{profile_id}/output/`
   - **Windows**: `cd %USERPROFILE%\.businesskit\profiles\{profile_id}\output\`
3. You can inspect, copy, or move generated assets into your own repositories.

## Cache Hygiene and Cleanup

Because the workspace folder is designed as a disposable developer scratchpad:

- You can delete the `workspace/` folder at any time to reclaim disk space.
- BusinessKit will scaffold a clean directory upon the next agent invocation.
- Your operational business records (sales, inventory, and accounts) remain completely unaffected because they live in your dedicated cloud database. See [How Your Data Is Stored](/docs/settings-account/how-data-is-stored).

## Related Documentation

- [Run Local CLI Agents](/docs/agents/run-local-cli-agents): Launching command-line agents.
- [Work in the Built-in Terminal](/docs/agents/work-in-built-in-terminal): Executing shell commands.
- [Why Agents Don't Ask for Folder Trust](/docs/agents/why-agents-dont-ask-folder-trust): Automatic security and workspace pre-trusting.
- [How Your Data Is Stored](/docs/settings-account/how-data-is-stored): Understanding cloud data isolation.

```html
<p class="lead">Inspect where agent scratch scripts, conversation logs, and generated artifacts reside on your local machine.</p>
```

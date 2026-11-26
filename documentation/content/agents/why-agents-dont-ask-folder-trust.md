---
title: "Folder Trust"
subtitle: "Automated Workspace Trust and Sandboxed Security"
seo_title: "Agents: Sandboxed File Access and Execution Security Model"
slug: why-agents-dont-ask-folder-trust
description: "Learn how BusinessKit pre-trusts profile workspace folders for Antigravity and Claude agents, eliminating interactive security confirmation blocks completely."
app: agents
collection: "Local CLI Agents"
type: concept
order: 9
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/commands/agents/pty.rs
  - src-tauri/src/commands/agents/cli.rs
related:
  - agents/run-local-cli-agents
  - agents/where-agent-files-go
  - agents/work-in-built-in-terminal
  - agents/keep-agents-away-from-account-credentials
faq:
  - q: "Why do external CLI tools usually prompt 'Do you trust this project?'"
  - a: "CLI coding tools prompt for trust to protect developers from running untrusted scripts in cloned third-party repositories on their machine."
  - q: "Why doesn't BusinessKit show that prompt when launching agents?"
  - a: "BusinessKit automatically registers the profile workspace directory in trustedWorkspaces before spawning the agent subprocess."
  - q: "Does pre-trusting the workspace expose my personal documents or files?"
  - a: "No. The agent is strictly constrained to the profile workspace folder (~/.businesskit/profiles/{profile_id}/workspace/) and cannot access personal user files."
---

**BusinessKit pre-configures workspace trust in your local CLI settings before launching agent subprocesses.** Tools like Antigravity (`agy`) typically halt execution to ask `Do you trust the contents of this project?`. BusinessKit automatically adds your profile's isolated directory to the agent's trusted workspaces list, preventing headless execution deadlocks.

## The Folder Trust Challenge in Headless Environments

When running coding agents like Google Antigravity or Claude Code inside an automated application:

1. Standard CLI tools assume an interactive terminal user is present to answer prompts.
2. If the tool detects a new or unverified folder, it pauses execution and waits for user confirmation on `stdin`.
3. In headless background runners, an unhandled confirmation prompt causes the process to hang indefinitely with a spinning loader.

```text
Without Pre-Trust:
  [Launch Subprocess] ──> [CLI Prompts: "Trust this folder? (y/n)"] ──> [Hangs on Stdin]

With BusinessKit Automated Trust:
  [Profile Open]
        │
        ▼
  [ensure_agy_workspace_trusted()]
        │
        ├── Reads ~/.gemini/antigravity-cli/projects.json
        ├── Adds ~/.businesskit/profiles/{profile_id}/workspace/ to `trustedWorkspaces`
        └── Saves configuration atomically
        │
        ▼
  [Launch Subprocess] ──> [CLI Starts Execution Immediately Without Blocking]
```

## How BusinessKit Implements Automated Trust

Before launching any CLI process or PTY terminal session, the Rust backend invokes `ensure_agy_workspace_trusted`:

1. **Locates CLI Settings**: The engine checks for Antigravity and Claude settings files in your user home directory (such as `~/.gemini/antigravity-cli/projects.json`).
2. **Inspects Trusted Workspaces**: It parses the `trustedWorkspaces` array within the JSON configuration.
3. **Appends Workspace Path**: If the active profile's `workspace/` directory is not already listed, BusinessKit appends the absolute path.
4. **Clean Execution**: The agent spawns directly into its work loop without presenting blocking prompts.

## Sandboxed Security Boundaries

Pre-trusting the workspace does not compromise device security:

- **Strict Path Scoping**: Only the sandboxed profile folder (`~/.businesskit/profiles/{profile_id}/workspace/`) is granted trusted status.
- **Isolation from Home Directory**: Your desktop, downloads, personal documents, and operating system binaries remain completely unlisted.
- **Database Tool Limits**: The agent can only execute tools mapped to the active profile's database. See [Keep Agents Away from Account Credentials](/docs/agents/keep-agents-away-from-account-credentials).

## Related Documentation

- [Where Agent Files Go](/docs/agents/where-agent-files-go): Detailed layout of profile workspace paths.
- [Run Local CLI Agents](/docs/agents/run-local-cli-agents): Launching headless developer agents.
- [Work in the Built-in Terminal](/docs/agents/work-in-built-in-terminal): Interactive shell terminal commands.
- [Keep Agents Away from Account Credentials](/docs/agents/keep-agents-away-from-account-credentials): Security controls and isolation.

```html
<p class="lead">Understanding BusinessKit's scoped workspace boundary: agents work strictly within your designated workspace directory without demanding system-wide root permissions.</p>
```

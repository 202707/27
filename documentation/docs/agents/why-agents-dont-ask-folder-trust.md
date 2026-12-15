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

## Content / CMS HTML Export

```html
<p><strong>BusinessKit pre-configures workspace trust in your local CLI settings before launching agent subprocesses.</strong> Tools like Antigravity (<code>agy</code>) typically halt execution to ask <code>Do you trust the contents of this project?</code>. BusinessKit automatically adds your profile's isolated directory to the agent's trusted workspaces list, preventing headless execution deadlocks.</p>

<h2>The Folder Trust Challenge in Headless Environments</h2>

<p>When running coding agents like Google Antigravity or Claude Code inside an automated application:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Standard CLI tools assume an interactive</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Standard CLI tools assume an interactive terminal user is present to answer prompts.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. If the tool detects a new</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If the tool detects a new or unverified folder, it pauses execution and waits for user confirmation on <code>stdin</code>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In headless background runners</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In headless background runners, an unhandled confirmation prompt causes the process to hang indefinitely with a spinning loader.</p>
    </div>
  </div>
</div>

<pre><code class="language-plaintext">Without Pre-Trust:
  [Launch Subprocess] ──&gt; [CLI Prompts: &quot;Trust this folder? (y/n)&quot;] ──&gt; [Hangs on Stdin]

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
  [Launch Subprocess] ──&gt; [CLI Starts Execution Immediately Without Blocking]</code></pre>

<h2>How BusinessKit Implements Automated Trust</h2>

<p>Before launching any CLI process or PTY terminal session, the Rust backend invokes <code>ensure_agy_workspace_trusted</code>:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Locates CLI Settings</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Locates CLI Settings</strong>: The engine checks for Antigravity and Claude settings files in your user home directory (such as <code>~/.gemini/antigravity-cli/projects.json</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Inspects Trusted Workspaces</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Inspects Trusted Workspaces</strong>: It parses the <code>trustedWorkspaces</code> array within the JSON configuration.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Appends Workspace Path</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Appends Workspace Path</strong>: If the active profile's <code>workspace/</code> directory is not already listed, BusinessKit appends the absolute path.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Clean Execution</div>
    <div data-type="step-content" class="tech-step__content">
      <p><strong>Clean Execution</strong>: The agent spawns directly into its work loop without presenting blocking prompts.</p>
    </div>
  </div>
</div>

<h2>Sandboxed Security Boundaries</h2>

<p>Pre-trusting the workspace does not compromise device security:</p>

<ul>
  <li><strong>Strict Path Scoping</strong>: Only the sandboxed profile folder (<code>~/.businesskit/profiles/{profile_id}/workspace/</code>) is granted trusted status.</li>
  <li><strong>Isolation from Home Directory</strong>: Your desktop, downloads, personal documents, and operating system binaries remain completely unlisted.</li>
  <li><strong>Database Tool Limits</strong>: The agent can only execute tools mapped to the active profile's database. See <a href="/docs/agents/keep-agents-away-from-account-credentials">Keep Agents Away from Account Credentials</a>.</li>
</ul>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Why do external CLI tools usually prompt 'Do you trust this project?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>CLI coding tools prompt for trust to protect developers from running untrusted scripts in cloned third-party repositories on their machine.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Why doesn't BusinessKit show that prompt when launching agents?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit automatically registers the profile workspace directory in trustedWorkspaces before spawning the agent subprocess.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does pre-trusting the workspace expose my personal documents or files?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. The agent is strictly constrained to the profile workspace folder (~/.businesskit/profiles/{profile_id}/workspace/) and cannot access personal user files.</p>
    </div>
  </div>
</div>
```

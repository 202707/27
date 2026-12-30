---
title: "MCP Tool Access"
subtitle: "Connect external coding agents with strict profile locking"
seo_title: "Agents: BusinessKit MCP Server and Per-Profile Isolation"
slug: use-businesskit-tools-from-another-coding-agent
description: "Expose BusinessKit's 140 tools across 12 domains via the built-in stdio MCP server or standalone @businesskit/agent with strict per-profile locking."
app: agents
collection: "Connect External Agents"
type: how-to
order: 12
created: 2026-10-23
updated: 2026-12-30
status: published
verified_from:
  - src-tauri/src/commands/agents/mcp_server.rs
  - src-tauri/src/commands/agents/tools/mod.rs
  - businesskit-agent/src/server.ts
  - businesskit-agent/tools.json
related:
  - agents/what-are-agents
  - ag-cli/where-agent-files-go
  - sa-storage/how-data-is-stored
faq:
  - q: "What protocol does BusinessKit use to connect external coding agents?"
    a: "BusinessKit uses the Model Context Protocol (MCP) over stdio (JSON-RPC 2.0) in the desktop binary (--mcp --profile <id>) and standalone @businesskit/agent, plus authenticated HTTP /mcp on your profile's Cloudflare Worker."
  - q: "Can an external MCP session switch to another client's business profile?"
    a: "No. Launching the built-in server with --profile <id> locks the session to that single profile, hides profile_switch and per-tool profile_id overrides, and rejects mismatched profile arguments."
  - q: "How should I connect standalone @businesskit/agent for multiple businesses?"
    a: "Use one separate @businesskit/agent workspace clone per business profile. Multi-profile --all setups and profile_switch are disabled in standalone agent clones to prevent cross-client writes."
---

BusinessKit provides an embedded Model Context Protocol (MCP) server inside the desktop binary plus a standalone `@businesskit/agent` stdio server so external coding agents like Claude Code, Cursor, Codex, or Antigravity can run business operations safely inside one target profile.

## Profile Locking and Tool Parity

- **Built-in Desktop MCP (`--mcp --profile <id>`)**: Exposes `138` operational tools across `12` domains (Shop, CRM, Content, Pages, Forms, Domains, Inbox, Social, Automation, Artifacts, Agents, System). Passing `--profile <id>` locks the process to that single profile, removes `profile_switch` and `profile_id` overrides from `tools/list`, and rejects mismatched profile calls.
- **Standalone `@businesskit/agent` (`140` tools)**: Designed as **one workspace clone per client** (`PROFILE_ID` validated against the database at startup, refusing unexpanded placeholders or `--all`).
- **Cloudflare Worker `/mcp` (`131` tools)**: Exposes curated Worker-safe tools and routes destructive actions (`content_delete`, `collection_delete`, publishing `content_update`, live `page_publish`) into `worker_mcp_approval` for human sign-off in the app.

## Configure External Coding Agents

Add BusinessKit with an explicit `--profile` ID to your agent's MCP config (or open a per-profile workspace from the Agent Hub where BusinessKit merges configs without overwriting unrelated servers):

```json
{
  "mcpServers": {
    "businesskit": {
      "command": "/Applications/BusinessKit.app/Contents/MacOS/businesskit",
      "args": [
        "--mcp",
        "--profile",
        "YOUR_PROFILE_ID"
      ]
    }
  }
}
```

## Safe Workspace Updates and Security Guardrails

- **Context preservation**: When reopening an existing `@businesskit/agent` workspace folder, BusinessKit snapshots your `context/` directory and uses fast-forward updates (`merge --ff-only`), skipping updates with a visible chat/terminal warning if tracked files were edited.
- **External IDE limit for Antigravity (`agy`)**: App-launched Antigravity chats and PTY tabs are guarded per profile automatically; external IDE windows share the global MCP config saved most recently.
- **Human-only approvals**: No MCP tool accepts an `approved` self-approval argument for inbox sends, deletes, or live publishes.

## Next

- [What Are Agents](/docs/ag-get-started/what-are-agents): Compare Hosted, CLI, and terminal agent modes.
- [Agent Files](/docs/ag-cli/where-agent-files-go): See where profile workspaces and configs live.
- [Data Storage](/docs/sa-storage/how-data-is-stored): Review central vs. profile Turso database isolation.

## Content / CMS HTML Export

```html
<p>BusinessKit provides an embedded Model Context Protocol (MCP) server inside the desktop binary plus a standalone <code>@businesskit/agent</code> stdio server so external coding agents like Claude Code, Cursor, Codex, or Antigravity can run business operations safely inside one target profile.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Strict Per-Profile Isolation:</strong> Launching the built-in MCP server with <code>--profile &lt;id&gt;</code> locks that process to one profile, hides <code>profile_switch</code> and <code>profile_id</code> arguments, and rejects any cross-profile call.</p>
  </div>
</div>

<h2>MCP Surfaces &amp; Tool Parity</h2>
<table>
  <thead>
    <tr>
      <th>Surface</th>
      <th>Tool Count</th>
      <th>Profile Scope &amp; Guardrails</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Built-in Desktop MCP</strong> (<code>--mcp --profile</code>)</td>
      <td><code>138</code> tools across <code>12</code> domains</td>
      <td>Locked to the specified <code>--profile</code> ID; no access to central passwords or tokens</td>
    </tr>
    <tr>
      <td><strong>Standalone <code>@businesskit/agent</code></strong></td>
      <td><code>140</code> tools across <code>12</code> domains</td>
      <td>One clone per client; validates <code>PROFILE_ID</code> exists; <code>--all</code> and <code>profile_switch</code> disabled</td>
    </tr>
    <tr>
      <td><strong>Cloudflare Worker <code>/mcp</code></strong></td>
      <td><code>131</code> allowlisted tools</td>
      <td>Requires <code>profileId</code>; queues deletes and live publishes into <code>worker_mcp_approval</code></td>
    </tr>
  </tbody>
</table>

<h2>Configure External Agents</h2>
<p>Add BusinessKit with an explicit <code>--profile</code> flag in your MCP configuration:</p>
<pre data-filename="mcp_config.json"><code class="language-json">{
  "mcpServers": {
    "businesskit": {
      "command": "/Applications/BusinessKit.app/Contents/MacOS/businesskit",
      "args": [
        "--mcp",
        "--profile",
        "YOUR_PROFILE_ID"
      ]
    }
  }
}</code></pre>

<h2>Workspace Updates &amp; Approval Safety</h2>
<ul>
  <li><strong>Safe Fast-Forward Updates:</strong> Reopening a workspace preserves your local <code>context/</code> files and skips automatic updates with a visible warning if tracked files were modified.</li>
  <li><strong>No Self-Approval Flags:</strong> No MCP tool accepts an <code>approved</code> override; outbound inbox sends, deletes, and publishing updates must be approved by a human inside the app.</li>
</ul>

<p>Compare modes in <a href="/docs/ag-get-started/what-are-agents">What Are Agents</a> or check storage boundaries in <a href="/docs/sa-storage/how-data-is-stored">Data Storage</a>.</p>
```
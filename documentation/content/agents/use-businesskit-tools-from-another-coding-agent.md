---
title: "MCP Tool Access"
subtitle: "Bridge External Coding Agents via Model Context Protocol"
seo_title: "Agents: Using BusinessKit MCP Tools from External Agents"
slug: use-businesskit-tools-from-another-coding-agent
description: "Expose BusinessKit database tools to external agents like Claude Code or Cursor using the built-in stdio Model Context Protocol server. Connect tools safely."
app: agents
collection: "Connect External Agents"
type: recipe
order: 12
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/commands/agents/mcp_server.rs
  - src-tauri/src/commands/agents/tools/mod.rs
related:
  - agents/what-agent-tools-can-do
  - agents/see-which-tools-are-available
  - agents/keep-agents-away-from-account-credentials
  - settings-account/how-data-is-stored
faq:
  - q: "What protocol does BusinessKit use to connect external coding agents?"
  - a: "BusinessKit uses the open Model Context Protocol (MCP) over standard input and output (stdio) using JSON-RPC 2.0 messages."
  - q: "Can external agents access central database passwords or organization settings?"
  - a: "No. The MCP server connects strictly to the active profile's UserDB via TursoConn, with zero access to the central database or credentials."
  - q: "How do I configure Claude Code or Cursor to use BusinessKit tools?"
  - a: "Add an entry to your external agent's mcpServers config that runs the BusinessKit binary with the --mcp and --profile flags."
---

**BusinessKit includes an embedded Model Context Protocol (MCP) server that exposes your profile's operational tools to external coding agents.** By launching the desktop binary in MCP mode, external AI assistants like Claude Code, Cursor, or Windsurf can inspect your catalog, draft invoices, receive supplier shipments, and query stock levels over standard JSON-RPC 2.0.

## How the MCP Server Operates

The MCP server connects external developer tools directly to your profile database while enforcing strict security boundaries:

```text
External Coding Agent (Claude Code / Cursor / Windsurf)
                          │
                          │ Stdio JSON-RPC 2.0
                          ▼
┌─────────────────────────────────────────────────────────┐
│ BusinessKit MCP Stdio Server (mcp_server.rs)            │
│ Executed via: `./businesskit --mcp --profile <id>`      │
│                                                         │
│ - Reads JSON-RPC requests on stdin                      │
│ - Writes responses exclusively to stdout                │
│ - Sends debug logs strictly to stderr                   │
│ - Connects only to active profile UserDB via TursoConn  │
└─────────────────────────┬───────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────┐
│ Profile Toolbelt Registry (tools/mod.rs)                │
│ - `inventory_receive_purchase_invoice`                  │
│ - `product_update_pricing`                              │
│ - `invoice_create` & `invoice_send`                     │
│ - `contact_create` & `blog_post_create`                 │
└─────────────────────────────────────────────────────────┘
```

## Configuring External Agents

To connect an external assistant, add BusinessKit to your agent's MCP configuration file (such as `~/.claude/claude_desktop_config.json` or `.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "businesskit": {
      "command": "/Applications/BusinessKit.app/Contents/MacOS/businesskit",
      "args": [
        "--mcp",
        "--profile",
        "prof_retail_01"
      ]
    }
  }
}
```

Alternatively, you can export the environment variable `BK_PROFILE_ID=prof_retail_01` to define the target profile context.

## Available Toolbelt Capabilities

Once connected, the external agent can invoke both bare and namespaced tool commands:

| Tool Identifier | What the External Agent Can Do |
| --- | --- |
| `inventory_receive_purchase_invoice` | Ingest supplier invoices and increase inventory counts |
| `product_update_pricing` | Update retail selling prices and wholesale price lists |
| `inventory_add_stock` | Record verified warehouse physical stock counts |
| `invoice_create` | Draft customer invoices and sales orders |
| `contact_create` | Insert new leads and accounts into the CRM |
| `system_get_capabilities` | Discover available profile tools dynamically |

For a complete breakdown of tool operations, review [What Agent Tools Can Do](/docs/agents/what-agent-tools-can-do).

## Strict Security Isolation

The MCP server adheres to strict architectural guardrails:

- **UserDB Only**: The runtime carries credentials exclusively for the specified profile database.
- **Zero Central DB Access**: External agents have no query path to user tables, password hashes, or organization licenses.
- **Standard Protocol Compliance**: All stderr logging is isolated, ensuring zero corruption of JSON-RPC standard output channels.

Review [Keep Agents Away from Account Credentials](/docs/agents/keep-agents-away-from-account-credentials) for full security details.

## Related Documentation

- [What Agent Tools Can Do](/docs/agents/what-agent-tools-can-do): Technical capabilities of the agent toolbelt.
- [See Which Tools Are Available](/docs/agents/see-which-tools-are-available): Viewing active tools in your profile.
- [Keep Agents Away from Account Credentials](/docs/agents/keep-agents-away-from-account-credentials): Security controls and credential protection.
- [How Your Data Is Stored](/docs/settings-account/how-data-is-stored): Understanding the database architecture.

```html
<p class="lead">Connect external coding agents (Cursor, Claude Desktop, Antigravity) to BusinessKit's Model Context Protocol (MCP) server to query inventory, bills, and CRM data.</p>
<div class="info-card" data-variant="tip">
  <div class="info-card-title">Standard Model Context Protocol</div>
  <p>External LLMs can create invoices, update product pricing, check inventory balances, and publish blog posts using standard JSON-RPC tool calls.</p>
</div>
```

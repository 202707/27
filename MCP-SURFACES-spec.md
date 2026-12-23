# MCP Surfaces — App, Repo, Worker (Instruction File for Claude Code)

Status: planning. Follow CONTEXT.md, DESIGN_PRINCIPLES.md, CODEBASE.md rules #6 and #8.
Related: AUTOMATION-spec.md (the Worker), AGENT-REPO-spec.md (the repo).
Verify every "check in code" / "verify" item before building on it.

## 1. What it is

One BusinessKit toolbelt, three ways for an agent to reach it. Same tool names, same input schemas, same approval rules everywhere. Only the transport and the credential differ.

| Surface | Runs where | Transport | Credential | For |
| --- | --- | --- | --- | --- |
| **App MCP** | User's computer, desktop binary | stdio (`./businesskit --mcp --profile <id>`) | None pasted. Uses the app's vault + active session. | Users who have the desktop app and use Antigravity / Claude Code / Cursor on the same machine |
| **Repo MCP** | User's computer, `businesskit-agent` | stdio (`.mcp.json`, Claude plugin, `npx tsx cli.ts`) | `TURSO_URL` + `TURSO_TOKEN` from Settings → Credentials | Users without the desktop app, CI, servers, any terminal |
| **Worker MCP** | User's Cloudflare account, `businesskit-web` Worker `/mcp` | Remote HTTP (MCP Streamable HTTP) | Scoped, revocable connector token. Turso token never leaves the Worker. | Cloud agents: type.com, Claude.ai / Cowork connectors, ChatGPT, phone, any remote MCP client |

Principle: **BYODB on every surface.** Data stays in the user's Turso, cloud compute stays in the user's Cloudflare. BusinessKit never hosts a shared MCP server and never holds tenant DB tokens.

Not doing: a BusinessKit-hosted MCP, raw SQL tools on any surface, pooled multi-tenant Workers.

## 2. One tool contract

Three implementations drift unless one file defines them.

- **Canonical registry:** `tools.json` in `businesskit-agent`, generated from the TS tool definitions (Zod → JSON Schema). Fields per tool: `name`, `description`, `domain`, `input_schema`, `risk` (`read` | `draft` | `write` | `send`), `surfaces` (which of app/repo/worker expose it).
- **Implementations:**
  - Repo MCP and Worker MCP import the **same TS module** (`businesskit-agent/lib/tools`). One codebase, two transports.
  - App MCP is the Rust toolbelt (`commands/agents/tools/`). It stays Rust.
- **Parity check:**
  - `npm run tools:json` regenerates `tools.json`; CI fails if it changed without being committed.
  - A `cargo test` in the app reads the vendored `tools.json` and diffs names + input schemas against the Rust registry (`list_agent_tools`). Mismatch = failing test.
  - Today's gap: README says 17 agents / 20+ tools, desktop has 57 tools. Close it in P1, before any new surface ships.
- Naming: `domain_verb_noun` (`crm_create_task`, `inbox_draft_reply`). Existing Rust names win when they differ.
- **Automation tools** (defined in AUTOMATION-spec §7b) are part of the same contract on all three surfaces:

| Tool | Risk | Notes |
| --- | --- | --- |
| `automation_list`, `automation_get`, `automation_runs` | read | |
| `automation_create` | write | Always `is_active=0`. Description tells the agent to use it for recurring work instead of scheduling itself. |
| `automation_update` | write | Draft/inactive only. Editing an active one flips it to inactive. |
| `automation_run_now` | write | `manual-<uuid>`; send-class steps still stop at approval; rate-capped. |

  No tool activates an automation or touches webhook tokens. Activation is app-only.

## 3. Shared behaviour (all three surfaces)

- **Profile-scoped.** Every call runs against one profile's UserDB. No Central DB access from any surface (CODEBASE rule #6).
- **Risk gates, enforced server-side, never by the prompt:**
  - `read`, `draft`: execute.
  - `write`: execute unless the profile's approval settings say ask.
  - `send` (email, social post, payment chase, publish, journal-affecting action): never executes directly. Creates an `agent_tasks` row with `status='awaiting_approval'` and returns `{ pending_approval: <task_id> }`. The human approves in the app (NotificationBell, CRM Today) or via the signed approve endpoint. Same rule as Inbox `send_auto` and Automation `approval_gate`.
- **Unattended callers are normal.** Antigravity `/automation`, Claude Code scheduled tasks, Cursor and Factory can call these tools on their own cron. So: every `write` tool accepts an optional `idempotency_key` and is safe to repeat; `send` always returns `pending_approval` (works with no human present); nothing relies on the agent asking the user first.
- **Actor recorded.** Every write/approval row stores who called as `mcp:app`, `mcp:repo` or `mcp:worker:<client_name>`. `agent_tasks.task_type` stays descriptive (`mcp_approval` for send requests; `automation` / `automation_approval` for runs, which already exist alongside `crm_approval`), so put the actor in `source_id`. Check in code how existing rows use `source_id` before relying on it; if it is already a record reference, store the actor inside `input` JSON instead. No new column.
- **Untrusted content.** Tool results that contain mail bodies, form submissions, reviews or web content are returned as data, wrapped and labelled, never as instructions.
- **Errors** as MCP tool errors with a short human message. No stack traces, no credentials in messages.
- **Logging:** stderr only on stdio surfaces (`eprintln!` / `console.error`). stdout is JSON-RPC only.

## 4. App MCP (exists)

- `./businesskit --mcp --profile <id>` (`mcp_server.rs`). Keep as is; bring it under the parity test.
- Credential comes from the app's in-memory/AES `.dat` cache. If the user is signed out or the profile isn't authorized (`verify_profile_access`), fail with a clear message, never fall back to anything.
- Desktop only. Not available on iOS/Android.
- Add to docs: copy-paste config snippets for Antigravity, Claude Code, Cursor, Codex. The app shows a "Use from your agent" panel that generates the exact snippet with the binary path and profile id.

## 5. Repo MCP (exists, needs tightening)

- Keep stdio, `.mcp.json`, Claude plugin, CLI.
- **Credential warning:** the pasted Turso token is full read/write on the whole profile DB. README and setup must say so plainly and say where to revoke it (rotate in BusinessKit → Settings → Credentials). Verify whether Turso supports narrower tokens (read-only, per-table); if yes, offer a read-only mode.
- Same risk gates as §3. A user can edit local code to bypass them; that's their own data and their choice. Gates exist to stop the agent, not the owner.
- README fixes:
  - Add **Antigravity** to "Works with", first row, with its own setup line.
  - Update positioning beyond solo creators: shop, restaurant, stays, accounts, GST, CRM, Inbox.
  - Tool count from `tools.json`, not hand-written.
- Package the tool module so the Worker can import it: no Node-only APIs in `lib/tools` (no `fs`, `child_process`, native TLS). Turso over `fetch` to `/v2/pipeline`. Check in code.

## 6. Worker MCP (new)

Lives in the `businesskit-web` Worker, the same single Worker that runs automation (AUTOMATION-spec §2). Add `/mcp` as new routes in new files; don't disturb site routes. One Worker per profile (check in code that deploy is per profile; if one Worker serves several profiles, the connector token must pin a profile).

### Transport

- Route `POST /mcp` (+ `GET` if the transport needs it), MCP Streamable HTTP. Stateless: no Durable Objects, no session affinity. Verify the current MCP spec revision and whether Cloudflare's `createMcpHandler` (Agents SDK) works stateless without a DO; if it needs a DO, write the handler directly.

### Auth — two modes

1. **Bearer token** (type.com, Antigravity remote, scripts, any client with custom headers):
   - Generated in the desktop app ("Connect a cloud agent" → name it → choose scopes → copy token once).
   - Stored hashed (SHA-256) in Workers KV in the user's account: `{ client_name, scopes, created_at, last_used_at, revoked }`.
2. **OAuth 2.1** (Claude.ai / Cowork custom connectors, ChatGPT, clients that require the MCP authorization flow):
   - Worker acts as authorization server (verify Cloudflare `workers-oauth-provider` fits).
   - Consent page has no user accounts. It asks for a **pairing code** shown in the desktop app (6–8 chars, 10-minute expiry, single use). Code proves the person owns this BusinessKit profile. Then the user picks scopes and approves.
   - Tokens stored in the same KV namespace. Refresh tokens rotate.
   - **Claude connectors:** support Client ID Metadata Documents (CIMD) so the user can pick "Use Claude's published identity" and enter nothing but the URL. Also support S256 PKCE, `/.well-known/oauth-protected-resource`, and return HTTP 401 with `WWW-Authenticate: Bearer resource_metadata=...` (not a tool error) when unauthenticated. Allowlist Claude's callback URLs (`claude.ai` and `claude.com` `/api/mcp/auth_callback`). Read claude.com/docs/connectors/building/authentication before building.
   - Claude's request-header option only accepts approved header names; don't rely on it as the main Claude path. Free Claude plan allows one custom connector.

- Desktop lists connected clients and revokes them via signed calls to `/mcp/clients` (same HMAC scheme as AUTOMATION-spec §2). No new Turso table.

### Scopes

- `read`, `draft`, `write`, `send_request` (may create approval requests; never sends).
- Optional per-domain allowlist (`crm`, `inbox`, `shop`, `content`, `pages`, `domains`). Default for a new client: `read` + `draft`, all domains.
- `automation_create`, `automation_update` and `automation_run_now` need the `write` scope. A default `read` + `draft` client can list and read automations but not create them; the connect screen should say so.
- No scope ever lets a remote client execute a `send` tool directly.

### Limits & safety

- Per-token rate limit (Workers rate limiting binding or KV counter). Verify binding availability on Free.
- Max request/response size; truncate large result sets with a cursor.
- Workers Free: 10 ms CPU per invocation and 50 external subrequests. Test the heaviest read tools (CRM search, stock position) on a free account.
- The Turso token and the HMAC secret are `secret_text` bindings; LLM keys live only in the `connections` table. Never returned by any tool, never in KV.

## 7. Which surface to recommend

| User | Recommend |
| --- | --- |
| Has desktop app, uses Antigravity / Claude Code locally | App MCP (no token to paste) |
| No desktop app, or on Linux server / CI | Repo MCP |
| Wants a cloud agent (type.com, Claude.ai, ChatGPT, phone) | Worker MCP |
| Wants scheduled/background runs | Automation (AUTOMATION-spec). Any agent can draft one via `automation_create`; the user activates it in the app. Don't schedule recurring BusinessKit work inside the agent tool. |

UI copy for the settings panel: one line per surface, the snippet, and who it's for. No jargon about transports.

## 8. Phases

- **P1:** `tools.json` + parity tests (TS CI + cargo test), close the 57-tool gap, Repo README fixes (Antigravity, positioning, token warning), App "Use from your agent" snippet panel.
- **P2:** Worker MCP with bearer tokens, `read` / `draft` / `send_request` scopes, connected-clients list + revoke in desktop. Test with type.com and Antigravity remote.
- **P3:** OAuth 2.1 + pairing code for Claude.ai / ChatGPT connectors, per-domain allowlists, rate limits.

## 9. Check in code / verify before starting

1. Rust tool registry (`tools/mod.rs`) vs repo `lib/tools`: list the diff in names and schemas.
2. Whether `lib/tools` runs in a Worker (no Node-only deps, fetch-based Turso).
3. Deploy model: the Worker is the user's `businesskit-web` Worker (AUTOMATION-spec §2, one Worker for site, store, email, automation). Confirm whether it is deployed per profile or shared across a user's profiles; if shared, the connector token must pin a profile.
4. `agent_tasks.source_id` can carry the actor string (see §3); `task_type` values don't clash.
5. Turso token scoping options (read-only, fine-grained).
6. Current MCP spec revision: Streamable HTTP details, authorization spec, what Claude.ai / ChatGPT connectors require today.
7. `createMcpHandler` stateless vs Durable Object requirement.
8. `workers-oauth-provider` fit for a no-account, pairing-code consent flow.
9. Workers KV + rate-limiting binding availability and limits on Workers Free.
10. type.com: how it adds a remote MCP (custom headers? OAuth only?). Read its docs before promising the integration. Do not put type.com in marketing copy until confirmed.
11. Idempotency: which existing `write` tools are not safe to repeat, and the `idempotency_key` strategy for each (unique key column vs natural key).
12. Which `automation_*` fields the app's editor validates, so MCP-created automations go through the same schema validation as "Describe it".

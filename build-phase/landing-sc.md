/**

* @file landing.tsx
* @description The main public-facing marketing/landing page for SuperConsole.
* It showcases the app's capabilities (terminal abstraction, project isolation, scheduled cron tasks)
* using an interactive, tabbed "use cases" component and a simulated CLI section.
* Designed as a responsive, polished UI for a 1M+ DAU production environment.
 */
import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Lock, Clock, Terminal, Inbox, Brain, BarChart3 } from "lucide-react";
import appIcon from "../assets/app-icon.svg";
import "../landing.css";

export const Route = createFileRoute("/landing")({
  component: LandingPage,
});

const TABS = [
  {
    id: "Project Isolation",
    title: "Project Isolation",
    Icon: Lock,
    eyebrow: "Project Isolation",
    subtitle: "Every project's credentials, memory, and tools stay walled off",
    content: {
      headline: "One workspace. Zero credential bleed.",
      body: "Every project gets its own GitHub, Supabase, Stripe, and Slack connectors — encrypted separately and resolved project → org → account at runtime. An agent running in Project A physically cannot reach Project B's tools. Not a permission table you configured. The executor enforces it before a single API call goes out.",
      code: [
        "› Agent \"release-bot\" starting in project: client-acme (ws_3f2a)",
        "› Resolving connectors: project → org → account...",
        "› Loaded: github (project), stripe (project), slack (org fallback)",
        "› Blocked: supabase (belongs to project: client-nova) — not in scope",
        "› Session token scoped to ws_3f2a, TTL 30d",
        "› 0 credentials shared across projects"
      ]
    }
  },
  {
    id: "Scheduled Runs",
    title: "Scheduled Runs",
    Icon: Clock,
    eyebrow: "Scheduled Runs",
    subtitle: "Cron, manual, API, or GitHub push — one funnel, every time",
    content: {
      headline: "Set a schedule. Walk away.",
      body: "A 30-second tick loop checks every job against its cron expression — laptop asleep for the trigger? It fires on the next wake. Manual runs, API calls, and GitHub webhooks all funnel through the same executor as cron, so results always land in the same place: the Inbox, with the same audit trail.",
      code: [
        "› Tick loop: checking 14 jobs against schedule (30s interval)",
        "› Job \"nightly-qa\" (cron: 0 2 ** *) — due, launching",
        "› Mode: cli · claude -p · workspace: superconsole-web",
        "› Job \"weekly-digest\" — trigger: github push → main, launching",
        "› Job \"invoice-sync\" — missed during sleep (11:40pm), running now",
        "› 3 runs completed → Inbox, awaiting approval"
      ]
    }
  },
  {
    id: "Any CLI, Any Model",
    title: "Any CLI, Any Model",
    Icon: Terminal,
    eyebrow: "Any CLI, Any Model",
    subtitle: "Claude Code, Droid, Codex, Antigravity, or native chat",
    content: {
      headline: "Your team already picked its tools. Keep them.",
      body: "Claude Code, Factory Droid, OpenAI Codex, Antigravity, or plain shell — SuperConsole wraps whatever CLI your team already runs, plus native chat against Anthropic, OpenAI, Gemini, or OpenRouter directly. Same scheduler, same inbox, same project isolation, whichever one you pick per job.",
      code: [
        "› Task \"fix-flaky-tests\" → harness: droid exec",
        "› Task \"update-changelog\" → harness: claude -p",
        "› Task \"triage-issues\" → harness: chat (claude-sonnet-4-6)",
        "› Task \"nightly-scan\" → harness: codex exec",
        "› 4 harnesses, 1 inbox, 1 audit trail"
      ]
    }
  },
  {
    id: "Approval Inbox",
    title: "Approval Inbox",
    Icon: Inbox,
    eyebrow: "Approval Inbox",
    subtitle: "Review from the app or from Telegram, inline",
    content: {
      headline: "The agent worked. You just say yes.",
      body: "Every run lands in the Inbox before it's final. Approve, reject, or set auto-publish for jobs you trust. Telegram gets the same inline ✅ / ❌ keyboard, routed to the right project topic — so you can clear the queue from your phone without opening the app.",
      code: [
        "› New inbox item: \"release-bot\" — 3 files changed, 1 PR opened",
        "› Routed to Telegram: #client-acme-topic",
        "› [✅ Approve] [❌ Reject] sent, awaiting response",
        "› Approved via Telegram by @founder — 00:14 later",
        "› PR merged, job marked complete"
      ]
    }
  },
  {
    id: "Self-Learning Memory",
    title: "Self-Learning Memory",
    Icon: Brain,
    eyebrow: "Self-Learning Memory",
    subtitle: "Every session updates what the next agent already knows",
    content: {
      headline: "The tenth run knows more than the first.",
      body: "After every session, the project writes back to its own memory — what worked, what failed, how this codebase likes to be approached. The router agent reads that memory before picking an approach on the next run, so the same mistake doesn't get made twice. Nothing is inlined by default; agents fetch it on demand.",
      code: [
        "› Router reading .superconsole/memory/patterns.md before dispatch",
        "› Match found: \"tests fail when run before migration\" (3 hits)",
        "› Adjusting plan: run migration first, then test suite",
        "› Session complete — writing pattern update to memory/patterns.md",
        "› Next run in this project starts with this context pre-loaded"
      ]
    }
  },
  {
    id: "Usage Monitoring",
    title: "Usage Monitoring",
    Icon: BarChart3,
    eyebrow: "Usage Monitoring",
    subtitle: "Know what every run cost, per member, per project, per org",
    content: {
      headline: "No more $400 surprises.",
      body: "Every chat turn and CLI run records tokens, model, and estimated cost the moment it finishes. Raw events stay local and are never wiped; rollups sync project → org → account so a team lead sees exactly who ran what, on which model, for how much — before the invoice does.",
      code: [
        "› Recording usage: session cli:droid, workspace: client-acme",
        "› tokens_prompt: 12,400 · tokens_completion: 3,180 · $0.41",
        "› Rolling up: project client-acme → org bad-boy-business",
        "› This week — org total: $186.20 across 9 projects",
        "› Top spender: \"nightly-qa\" ($54.10, 42 runs)"
      ]
    }
  }
];

const WORKSPACE_TABS = [
  {
    id: "isolation",
    title: "Project Isolation",
    subtitle: "Credentials scoped per project, encrypted individually, and resolved at runtime.\nThe executor enforces strict isolation before any API calls.",
    breadcrumb: "workspace — connectors",
    code: [
      { type: "muted", text: "Agent \"release-bot\" starting in project: client-acme\n" },
      { type: "text", text: "Resolving connectors: project → org → account..." },
      { type: "field", key: "  github", typeStr: "●  project scope", req: "loaded" },
      { type: "field", key: "  stripe", typeStr: "●  project scope", req: "loaded" },
      { type: "field", key: "  slack", typeStr: "●  org fallback", req: "loaded" },
      { type: "field", key: "  supabase", typeStr: "✕  project: client-nova", req: "blocked", reqColor: "text-red-500", keyColor: "text-gray-400" },
      { type: "text", text: "\nSession token scoped to client-acme · TTL 30d" },
      { type: "text", text: "0 credentials shared across projects" }
    ]
  },
  {
    id: "scheduled",
    title: "Scheduled Runs",
    subtitle: "Cron, manual, API, or GitHub push — all four funnel through one executor.\nMissed a run during sleep? It fires on the next wake.",
    breadcrumb: "workspace — scheduler",
    code: [
      { type: "muted", text: "Tick loop: 30s interval · 14 jobs checked\n" },
      { type: "field", key: "  nightly-qa", typeStr: "cron 0 2 ** *", req: "due → launching" },
      { type: "field", key: "  weekly-digest", typeStr: "github push/main", req: "triggered → launching" },
      { type: "field", key: "  invoice-sync", typeStr: "cron 0 9* * 1", req: "missed during sleep → running" },
      { type: "text", text: "\n3 runs completed → Inbox · awaiting approval" }
    ]
  },
  {
    id: "cli",
    title: "Any CLI, Any Model",
    subtitle: "Claude Code, Droid, Codex, Antigravity, or native chat against any provider.\nOne unified scheduler and inbox, your choice of harness.",
    breadcrumb: "workspace — tasks",
    code: [
      { type: "muted", text: "Task runner — 4 active jobs\n" },
      { type: "field", key: "  fix-flaky-tests", typeStr: "harness: droid exec", req: "running" },
      { type: "field", key: "  update-changelog", typeStr: "harness: claude -p", req: "queued" },
      { type: "field", key: "  triage-issues", typeStr: "harness: chat/sonnet-4-6", req: "running" },
      { type: "field", key: "  nightly-scan", typeStr: "harness: codex exec", req: "scheduled" },
      { type: "text", text: "\n1 scheduler · 1 inbox · 4 harnesses" }
    ]
  },
  {
    id: "approve",
    title: "Approval Inbox",
    subtitle: "Every run lands in the Inbox first. Approve, reject, or auto-publish.\nUse the same approve / reject keyboard directly from Telegram.",
    breadcrumb: "workspace — inbox",
    code: [
      { type: "text", text: "New item: release-bot · 3 files changed · 1 PR opened" },
      { type: "muted", text: "Routed → Telegram: #client-acme-topic\n" },
      { type: "text", text: "  [✅ Approve]  [❌ Reject]   sent · awaiting response\n" },
      { type: "text", text: "  Approved via Telegram by @founder · 00:14 response time" },
      { type: "text", text: "  PR merged · job marked complete" }
    ]
  },
  {
    id: "memory",
    title: "Self-Learning Memory",
    subtitle: "Every session writes back to memory/patterns.md automatically on exit.\nThe router reads it before the next run. Mistakes never repeat.",
    breadcrumb: "workspace — memory",
    code: [
      { type: "muted", text: "Router reading memory/patterns.md before dispatch...\n" },
      { type: "field", key: "  Match:", typeStr: "\"tests fail when run before migration\"", req: "(3 hits)" },
      { type: "field", key: "  Match:", typeStr: "\"always lint before PR open\"", req: "(1 hit)" },
      { type: "text", text: "\nAdjusted plan: migration → lint → tests → PR" },
      { type: "muted", text: "Session complete → writing update to memory/patterns.md" },
      { type: "muted", text: "Next run in client-acme starts with this context loaded" }
    ]
  },
  {
    id: "usage",
    title: "Usage Monitoring",
    subtitle: "Every run records exact tokens, selected model, and actual cost.\nRollups go from project to org to account. No more surprise bills.",
    breadcrumb: "workspace — usage",
    code: [
      { type: "text", text: "Session recorded: cli:droid · project: client-acme\n" },
      { type: "field", key: "  tokens_prompt", typeStr: "12,400", req: "" },
      { type: "field", key: "  tokens_completion", typeStr: "3,180", req: "" },
      { type: "field", key: "  cost_usd", typeStr: "$0.41", req: "(OpenRouter live pricing)" },
      { type: "text", text: "\nRolling up: client-acme → org → account" },
      { type: "muted", text: "Week total: $186.20 · 9 projects · top: nightly-qa ($54.10)" }
    ]
  }
];

const CLI_TABS = [
  {
    id: "find",
    title: "Find any connected tool in seconds",
    subtitle: "Search across the entire ecosystem instantly.\nInstantly locate any connected tool across your organization.",
    code: [
      { type: "cmd", text: "tools search crm" },
      { type: "text", text: "Found 12 integrations:" },
      { type: "text", text: "- hubspot (installed)" },
      { type: "text", text: "- salesforce" },
      { type: "text", text: "- pipedrive" }
    ]
  },
  {
    id: "see",
    title: "See what every tool can do",
    subtitle: "List actions, triggers, and data models without opening docs.\nExplore capabilities directly from the command line.",
    code: [
      { type: "cmd", text: "tools list github" },
      { type: "text", text: "github.create_pull_request" },
      { type: "text", text: "github.get_issue" },
      { type: "text", text: "github.list_commits" }
    ]
  },
  {
    id: "know",
    title: "Know exactly what to send",
    subtitle: "Get the full picture before you call it.\nYour agent reads the exact schema, required fields, and auth state first.",
    code: [
      { type: "cmd", text: "tools search github pull request" },
      { type: "header", left: "github.create_pull_request", right: "POST" },
      { type: "muted", text: "Auth: OAuth (connected — project scope)" },
      { type: "divider" },
      { type: "muted", text: "Required fields:" },
      { type: "field", key: "title", typeStr: "string", req: "required" },
      { type: "field", key: "head", typeStr: "string", req: "required" },
      { type: "field", key: "base", typeStr: "string", req: "required" },
      { type: "field", key: "body", typeStr: "string", req: "optional" }
    ]
  },
  {
    id: "do",
    title: "Call it from any CLI, or from chat",
    subtitle: "Execute actions uniformly across all integrations.\nTrigger any connected service using a standardized CLI command.",
    code: [
      { type: "cmd", text: "tools call github.create_pull_request \\" },
      { type: "cmd_cont", text: "  --repo superconsole --title 'Fix login'" },
      { type: "text", text: "Success: PR #43 created." }
    ]
  },
  {
    id: "chain",
    title: "Chain tools into one session",
    subtitle: "Build complex agents that interact across multiple APIs.\nCombine tools seamlessly into a single automated session.",
    code: [
      { type: "text", text: "import { call } from '@superconsole/mcp';" },
      { type: "text", text: "const pr = await call('github.create_pull_request');" },
      { type: "text", text: "await call('slack.send_message', { text: `New PR: ${pr.url}` });" }
    ]
  }
];

const AGENTS_TABS = [
  {
    id: "harness",
    title: "Claude, Droid, Codex, Antigravity, or native chat",
    subtitle: "Run agents using any supported AI model or framework.\nEffortlessly switch between Claude, Droid, Codex, or native chat.",
    code: [
      { type: "cmd", text: "superconsole run release-bot --harness droid" },
      { type: "muted", text: "[droid] Starting release-bot in workspace client-acme" },
      { type: "text", text: "[droid] Analyzing pending changes..." },
      { type: "text", text: "[droid] Generating changelog... Done." }
    ]
  },
  {
    id: "telegram",
    title: "Approve or trigger from Telegram",
    subtitle: "Approve or trigger agent runs directly from Telegram.\nGet inline keyboards and notifications sent to your project topics.",
    code: [
      { type: "cmd", text: "tail -f .superconsole/logs/telegram.log" },
      { type: "text", text: "[INFO] Received /task release-bot from @founder" },
      { type: "text", text: "[INFO] Dispatching task to executor (workspace: client-acme)" },
      { type: "muted", text: "..." },
      { type: "text", text: "[INFO] Task complete. Sending ✅/❌ inline keyboard to Telegram" }
    ]
  },
  {
    id: "cron",
    title: "Cron, manual, API, or GitHub push",
    subtitle: "Schedule runs via cron, manual trigger, API, or GitHub push.\nAll triggers funnel through a single, secure executor.",
    code: [
      { type: "cmd", text: "superconsole jobs list" },
      { type: "header", left: "JOB NAME", right: "TRIGGER" },
      { type: "divider" },
      { type: "field", key: "nightly-qa", typeStr: "cron: 0 2 ** *", req: "active" },
      { type: "field", key: "db-backup", typeStr: "webhook: github-push", req: "active" },
      { type: "field", key: "sync-crm", typeStr: "api: post /run", req: "active" }
    ]
  },
  {
    id: "router",
    title: "Router mode reads project memory and picks the approach",
    subtitle: "Router mode reads project memory and picks the best approach.\nAutomatically selects the right specialized agent for the task.",
    code: [
      { type: "cmd", text: "superconsole run triage-issue --mode auto" },
      { type: "muted", text: "› Router reading project memory..." },
      { type: "text", text: "› Found pattern: 'Always check rate limits first'" },
      { type: "text", text: "› Selecting harness: claude-3-5-sonnet (best for reasoning)" },
      { type: "text", text: "› Dispatching task with pre-loaded context..." }
    ]
  },
  {
    id: "import",
    title: "Import any GitHub repo as a new agent",
    subtitle: "Import any GitHub repo as a new agent instantly.\nParse manifests and register skills and connectors automatically.",
    code: [
      { type: "cmd", text: "superconsole agent import github.com/acme/sales-agent" },
      { type: "muted", text: "Cloning repository..." },
      { type: "text", text: "Parsing superconsole.json manifest..." },
      { type: "text", text: "Imported 4 skills, 2 connectors." },
      { type: "text", text: "✅ Successfully registered agent: sales-agent" }
    ]
  },
  {
    id: "fleet",
    title: "One agent or a fleet",
    subtitle: "Start with a single router agent, then build out a fleet.\nEach specialized agent gets its own skills, memory, and connectors.",
    code: [
      { type: "header", left: "Fleet Overview", right: "3 agents" },
      { type: "divider" },
      { type: "fleet_item", name: "● router", mode: "auto", desc: "reads memory · picks approach · client-acme" },
      { type: "fleet_item", name: "● release-bot", mode: "chat", desc: "3 skills · github, slack · client-acme" },
      { type: "fleet_item", name: "● nightly-qa", mode: "cli", desc: "2 skills · cron 0 2* ** · client-nova" }
    ]
  }
];

const HOOD_TABS = [
  {
    id: "encryption",
    title: "AES-256-GCM encrypted credentials per project",
    subtitle: "Every connector credential is an encrypted JSON blob.\nProject keys never touch org scope. Blank update keeps existing.",
    code: [
      { type: "cmd", text: "cat .superconsole/credentials/github.json" },
      { type: "text", text: "{" },
      { type: "text", text: "  \"encrypted\": \"U2FsdGVkX1+Q8Z3...a9BcX=\"," },
      { type: "text", text: "  \"iv\": \"83b9c7a2...\"," },
      { type: "text", text: "  \"tag\": \"f931d8e4...\"," },
      { type: "text", text: "  \"cipher\": \"aes-256-gcm\"," },
      { type: "text", text: "  \"scope\": \"project: client-acme\"" },
      { type: "text", text: "}" },
      { type: "muted", text: "$ # Decrypts in memory only when injected into PTY" }
    ]
  },
  {
    id: "hierarchy",
    title: "Three-level key hierarchy: project → org → account",
    subtitle: "LLM keys and connectors resolve at runtime, most specific wins.\nSet once at org level, override per project when needed.",
    code: [
      { type: "cmd", text: "superconsole auth resolve OPENAI_API_KEY" },
      { type: "muted", text: "[Resolution order]" },
      { type: "text", text: "1. project (.superconsole/env)    -> NOT SET" },
      { type: "text", text: "2. org (acme-corp)                -> FOUND (●●●●sk-7a91)" },
      { type: "text", text: "3. account (local-user)           -> IGNORED\n" },
      { type: "text", text: "✓ Injected OPENAI_API_KEY from Org into process" }
    ]
  },
  {
    id: "hooks",
    title: "Hooks audit every run before it executes",
    subtitle: "before-prompt, before-mcp, before-shell fire on every action.\nFull local audit trail. Exportable and never wiped.",
    code: [
      { type: "cmd", text: "tail -f ~/.superconsole/logs/audit.log" },
      { type: "text", text: "[2026-07-02T14:30:00Z] [HOOK: before-mcp] github.push_branch" },
      { type: "text", text: "[2026-07-02T14:30:00Z] [ACTION] User approved action" },
      { type: "text", text: "[2026-07-02T14:30:02Z] [HOOK: before-shell] pnpm build" },
      { type: "text", text: "[2026-07-02T14:30:15Z] [ACTION] Command exited with 0" },
      { type: "text", text: "[2026-07-02T14:30:16Z] [HOOK: session-end] updating patterns.md" }
    ]
  },
  {
    id: "workos",
    title: "WorkOS identity, WorkOS security model",
    subtitle: "Auth via WorkOS loopback OAuth. Session stored in macOS keychain.\nOrg membership gates every cloud write before it happens.",
    code: [
      { type: "cmd", text: "superconsole login" },
      { type: "muted", text: "Starting WorkOS loopback auth..." },
      { type: "text", text: "✓ Authenticated as alex@acme.com" },
      { type: "text", text: "✓ Org: acme-corp (role: admin)" },
      { type: "text", text: "✓ Session secured in macOS Keychain\n" },
      { type: "muted", text: "$ # All cloud sync operations now gated by WorkOS RBAC" }
    ]
  },
  {
    id: "endtoend",
    title: "Encrypted end-to-end, both surfaces.",
    subtitle: "Desktop app and web portal share one encryption key derived from WorkOS.\nSame key, same format, zero plaintext on either side.",
    code: [
      { type: "header", left: "github — OAuth (project scope)", right: "" },
      { type: "divider" },
      { type: "field", key: "Credential", typeStr: "●●●●●●●●e91a", req: "[encrypted]" },
      { type: "field", key: "Scope", typeStr: "project: client-acme", req: "" },
      { type: "field", key: "Resolution", typeStr: "project → org → account", req: "" },
      { type: "field", key: "Injected into", typeStr: "PTY session + MCP tool calls", req: "" },
      { type: "field", key: "Encryption", typeStr: "AES-256-GCM · HKDF-SHA256", req: "" },
      { type: "divider" },
      { type: "muted", text: "● Connector active · 0 other projects can read this" }
    ]
  }
];

const SKILLS_TABS = [
  {
    id: "skills",
    title: "Skills",
    subtitle: "Reusable SKILL.md instruction files per project.\nEasily standardize and share procedures across your team.",
    code: [
      { type: "cmd", text: "cat .superconsole/skills/release-flow.md" },
      { type: "text", text: "name: release-flow" },
      { type: "text", text: "description: Standard procedure for tagging and deploying\n" },
      { type: "text", text: "# Instructions" },
      { type: "text", text: "1. Check CI status via github.get-check-runs" },
      { type: "text", text: "2. Generate changelog from recent commits" },
      { type: "text", text: "3. Send to #engineering in Slack for approval" }
    ]
  },
  {
    id: "rules",
    title: "Rules",
    subtitle: "Always-on constraints in .mdc files. Agents can't skip them.\nEnsure safety by preventing accidental data deletion or drops.",
    code: [
      { type: "cmd", text: "cat .superconsole/rules/no-destructive-ops.mdc" },
      { type: "muted", text: "---" },
      { type: "muted", text: "description: Prevents accidental data deletion" },
      { type: "muted", text: "glob: *" },
      { type: "muted", text: "---" },
      { type: "text", text: "\n# Rules" },
      { type: "text", text: "You are running in a production-connected environment." },
      { type: "text", text: "NEVER execute `DROP TABLE`, `DELETE`, or `rm -rf` without" },
      { type: "text", text: "explicit human confirmation via the Telegram webhook." }
    ]
  },
  {
    id: "hooks",
    title: "Hooks",
    subtitle: "Shell scripts that fire before every prompt, shell, or MCP call.\nBlock destructive actions before they execute.",
    code: [
      { type: "cmd", text: "cat .superconsole/hooks/before-mcp.sh" },
      { type: "muted", text: "#!/bin/bash" },
      { type: "muted", text: "# Fires before any MCP tool call is executed\n" },
      { type: "text", text: "TOOL_NAME=$1" },
      { type: "text", text: "echo \"[hook] Agent attempting to call $TOOL_NAME\"" },
      { type: "text", text: "if [ \"$TOOL_NAME\" == \"github.delete_repo\" ]; then" },
      { type: "text", text: "  echo \"Blocked by hook: destructive action\"" },
      { type: "text", text: "  exit 1" },
      { type: "text", text: "fi" }
    ]
  },
  {
    id: "memory",
    title: "Memory",
    subtitle: "patterns.md is updated after every session automatically.\nKeep a running record of tech stack details and repo preferences.",
    code: [
      { type: "cmd", text: "tail -n 4 .superconsole/memory/patterns.md" },
      { type: "text", text: "- [2026-07-01] Team prefers `pnpm` over `npm` for this repo." },
      { type: "text", text: "- [2026-07-02] The `db` service requires `PORT=5432` in local dev." },
      { type: "text", text: "- [2026-07-02] `main` branch is protected. Push to `staging` first." }
    ]
  },
  {
    id: "router",
    title: "Router",
    subtitle: "Reads memory and available agents, then picks the right approach.\nSelects specialized agents based on past successful patterns.",
    code: [
      { type: "cmd", text: "superconsole run fix-bug --mode auto" },
      { type: "muted", text: "[router] Analyzing request: \"fix-bug\"" },
      { type: "muted", text: "[router] Reading .superconsole/memory/patterns.md..." },
      { type: "text", text: "[router] Matching skills: github-issue-triage, code-edit" },
      { type: "text", text: "[router] Selecting specialized agent: frontend-fixer" }
    ]
  },
  {
    id: "format",
    title: "A format agents can actually read",
    subtitle: "Every skill, rule, and hook is a plain markdown or shell file.\nAgents read them as context. Edit them natively in your code editor.",
    code: [
      { type: "cmd", text: "scaffold .superconsole/\n" },
      { type: "text", text: "✓ agents/router/agent.md        — router + memory loop" },
      { type: "text", text: "✓ memory/patterns.md            — learning pattern store" },
      { type: "text", text: "✓ memory/stack.md               — tech stack record" },
      { type: "text", text: "✓ rules/minimal-code.mdc        — always-on, 7-rung rule" },
      { type: "text", text: "✓ rules/no-destructive-ops.mdc  — always-on guard" },
      { type: "text", text: "✓ hooks/session-end.sh          — memory update on exit" },
      { type: "text", text: "✓ hooks/before-prompt.sh        — date / branch / heartbeat" },
      { type: "text", text: "✓ HEARTBEAT.md                  — project health file" },
      { type: "cmd", text: "# 12 files. 0 config. Every agent in this project gets all of it." }
    ]
  }
];

function LandingPage() {
  const [activeTab, setActiveTab] = useState(0);
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState(0);
  const [activeCliTab, setActiveCliTab] = useState(2); // "Know exactly what to send"
  const [activeAgentTab, setActiveAgentTab] = useState(5); // "One agent or a fleet"
  const [activeSkillTab, setActiveSkillTab] = useState(5);
  const [activeHoodTab, setActiveHoodTab] = useState(0);

  useEffect(() => {
    document.body.classList.add("landing-page");
    return () => {
      document.body.classList.remove("landing-page");
    };
  }, []);

  return (
    <div className="ld-page">
      {/*SECTION: HERO*/}
      <section className="relative flex flex-col min-h-[90vh] overflow-hidden border-b border-white/10 bg-[#141413] text-center">

        {/* Navbar */}
        <header className="relative z-20 w-full border-b border-white/10">
          <div className="flex items-center justify-between px-6 md:px-12 py-6 max-w-[1400px] mx-auto">
            <a href="/" className="flex items-center gap-3">
              <div className="w-8 h-8 flex items-center justify-center">
                <img src={appIcon} alt="SuperConsole Logo" className="w-full h-full object-contain" />
              </div>
              <span className="font-['Kansas'] font-bold text-xl text-white tracking-wide">SuperConsole</span>
            </a>
            <div className="flex items-center gap-6">
              <a href="/login" className="text-sm font-medium text-[#B0AEA5] hover:text-[#FAF9F5] transition-colors">Login</a>
              <a href="#" className="text-sm font-medium border border-white/10 hover:border-white/20 text-[#B0AEA5] hover:text-[#FAF9F5] px-4 py-2 rounded-md transition-colors">Download</a>
            </div>
          </div>
        </header>

        <div className="relative z-10 px-20 flex-1 flex flex-col items-center justify-center pb-20">
          <h1 className="mb-6 font-['Kansas'] text-[4.5rem] font-medium leading-[1.05] tracking-tight text-white">
            Where builders<br />
            run agents at scale.
          </h1>
          <p className="mx-auto mb-10 max-w-2xl text-[1.5rem] leading-relaxed text-zinc-400">
            Project-isolated credentials. Built-in scheduler. Any CLI.<br />
            One workspace where every agent knows exactly what it can touch — and nothing else.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <a href="#" className="inline-flex h-12 items-center justify-center rounded-md bg-[#FAFAFA] px-8 text-[1rem] font-semibold tracking-wider text-[#141413]">
              Download for Mac
            </a>
            <a href="/contact" className="inline-flex h-12 items-center justify-center rounded-md border border-white/10 bg-transparent px-8 text-[1rem] font-semibold tracking-wider text-zinc-200 transition-all hover:border-zinc-500 hover:bg-white/5">
              Book a demo →
            </a>
          </div>
          <p className="mt-8 font-mono text-sm text-zinc-500">
            Individual and team plans. Enterprise from $9/user/mo.
          </p>
        </div>
      </section>

      {/* SECTION 3: USE CASES TABS */}
      <section className="ld-section bg-[#141413]">
        <div className="w-full px-6 md:px-12 mx-auto">
          {/* Header */}
          <div className="mb-16">
            <div className="flex items-center gap-2 text-xs font-mono tracking-widest text-zinc-500 mb-6 uppercase">
              <div className="w-2 h-2 rounded-full bg-[#D97757]"></div>
              USE CASES
            </div>
            <h2 className="font-['Kansas'] text-4xl md:text-5xl mb-6 text-white tracking-tight">Your software Factory can run 24/7</h2>
            <p className="font-['Cinetype'] text-[1.2rem] text-zinc-400 max-w-2xl mb-8 leading-relaxed">
              Droids handle the engineering work that slows your team down. Every use case below runs autonomously.
            </p>
            <div className="inline-flex items-center gap-3 border border-white/10 rounded-full px-4 py-2 text-xs text-zinc-400 font-mono tracking-wide bg-white/5">
              <span className="text-[#D97757]">⚡</span> Model agnostic — route each step to the right model for speed, cost, and reliability
            </div>
          </div>

          {/* Tabs Container */}
          <div className="flex flex-col md:flex-row border border-white/10 rounded-xl overflow-hidden shadow-2xl">
            {/* Tab List */}
            <div className="w-full md:w-[35%] flex flex-col border-r border-white/10 bg-[#141413]">
              {TABS.map((tab, idx) => {
                const isActive = activeTab === idx;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(idx)}
                    className={`flex flex-col text-left p-6 border-l-[3px] border-b border-b-white/10 transition-colors ${isActive ? "border-l-[#D97757] bg-white/[0.04]" : "border-l-transparent hover:bg-white/[0.02]"
                      }`}
                  >
                    <div className="flex items-center gap-3 mb-2">
                      <span className={isActive ? "text-[#D97757]" : "text-zinc-600"}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></svg>
                      </span>
                      <span className={`font-mono text-[13px] font-semibold tracking-wider ${isActive ? "text-white" : "text-zinc-400"}`}>
                        {tab.title}
                      </span>
                    </div>
                    <span className={`font-['Cinetype'] pl-7 text-[13px] leading-snug ${isActive ? "text-zinc-400" : "text-zinc-600"}`}>
                      {tab.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Tab Content */}
            <div className="w-full md:w-[65%] p-10 md:p-14 bg-[#141413]">
              <div className="font-mono text-xs font-semibold tracking-wider text-zinc-500 mb-8 uppercase">
                {TABS[activeTab].title}
              </div>
              <h3 className="font-['Cinetype'] text-3xl md:text-4xl text-white mb-6 leading-snug">
                {TABS[activeTab].content.headline}
              </h3>
              <p className="font-['Cinetype'] text-[1.1rem] text-zinc-400 leading-relaxed mb-12">
                {TABS[activeTab].content.body}
              </p>

              <div className="bg-black/80 border border-white/10 rounded-lg p-6 font-mono text-sm leading-loose">
                {TABS[activeTab].content.code.map((line, i) => (
                  <div key={i} className={i === 0 ? "text-zinc-300" : "text-zinc-500"}>
                    {line}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: WORKSPACE (USE CASES) */}
      <section className="ld-section bg-[#141413] border-b border-white/10">
        <div className="ld-container">

          {/* Top Block: H1 (left) + Stat Row (right) */}
          <div className="flex flex-col lg:flex-row gap-12 mb-16 lg:items-end justify-between">
            <div className="lg:w-1/2">
              <div className="flex items-center gap-2 text-[0.75rem] font-mono tracking-widest text-zinc-500 mb-6 uppercase">
                <div className="w-2 h-2 rounded-full bg-[#3B82F6]"></div>
                WORKSPACE
              </div>
              <h2 className="font-['Kansas'] text-[2.75rem] md:text-[3.25rem] leading-[1.05] text-[#FAFAF7] tracking-tight mb-6">
                Your agents run 24/7.<br />
              </h2>
              <p className="font-['Cinetype'] text-[1rem] text-[#8C8C8C] leading-relaxed max-w-lg">
                Every project gets its own credentials, memory, and schedule.<br />
                Every use case below runs isolated, unattended, and logged.
              </p>
            </div>
          </div>

          {/* Container (Accordion left, Terminal right) */}
          <div className="flex flex-col md:flex-row bg-[#1c1c1c] rounded-[2rem] overflow-hidden border border-white/5">
            {/* Left Menu (Accordion) */}
            <div className="w-full md:w-[40%] flex flex-col p-8 md:p-[2.5rem] border-b md:border-b-0 md:border-r border-white/5">

              {/* Heading Item (Not a tab) */}
              <div className="mb-6">
                <div className="flex items-center gap-3 text-[#FAFAF7] mb-2">
                  <svg className="w-5 h-5 text-[#9C9A92]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                    <path d="M22 6l-10 7L2 6" />
                  </svg>
                  <span className="font-['Cinetype'] text-[15px] font-bold">One workspace</span>
                </div>
                <p className="font-['Cinetype'] text-[14px] text-[#8C8C8C] leading-relaxed">
                  Credentials, schedule, inbox, memory — all scoped per project.<br />
                  Every agent runs inside the project it was given. Nothing more.
                </p>
              </div>

              <div className="h-[1px] bg-white/5 w-full mb-2"></div>

              {WORKSPACE_TABS.map((tab, idx) => {
                const isActive = activeWorkspaceTab === idx;
                const isLast = idx === WORKSPACE_TABS.length - 1;
                return (
                  <div key={tab.id} className={isLast ? "" : "mb-1"}>
                    <button
                      onClick={() => setActiveWorkspaceTab(idx)}
                      className={`w-full text-left py-4 transition-colors flex items-center gap-3 ${isActive ? "text-[#FAFAF7]" : "text-[#8C8C8C] hover:text-[#FAFAF7]"
                        }`}
                    >
                      <span className={`font-['Cinetype'] text-[15px] ${isActive ? "font-bold" : "font-medium"}`}>
                        {tab.title}
                      </span>
                    </button>

                    {/* Expandable Content */}
                    <div className={`grid transition-all duration-300 ease-in-out ${isActive ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                      <div className="overflow-hidden min-h-0">
                        <div className={isLast ? '' : 'pb-4'}>
                          {tab.subtitle && (
                            <p className="font-['Cinetype'] text-[14px] text-[#8C8C8C] leading-relaxed mb-3 whitespace-pre-wrap">
                              {tab.subtitle}
                            </p>
                          )}

                          {/* Active indicator line */}
                          <div className="h-[2px] bg-white/10 w-full rounded-full overflow-hidden">
                            <div className="h-full bg-white/40 w-1/3 rounded-full"></div>
                          </div>
                        </div>
                      </div>
                    </div>
                    {/* Separator for non-active items */}
                    {!isActive && !isLast && (
                      <div className="h-[1px] bg-white/5 w-full"></div>
                    )}
                  </div>
                );
              })}
            </div>

                        {/* Right Content (Terminal Visual) */}
            <div className="w-full md:w-[60%] relative bg-gradient-to-br from-[#1b2a3a] to-zinc-950 p-[2rem] flex items-center justify-center">
              {/* Decorative background image overlay */}
              <div className="absolute inset-0 bg-[url('https://cdn.prod.website-files.com/5b964cdb39ac8923aa9f2207/6a47c2bc0041eeacce96c56d_superconsole-1.avif')] bg-cover bg-center"></div>

              {/* Terminal Window */}
              <div className="relative z-10 w-full max-w-xl bg-[#0F0F0F] border border-white/5 rounded-xl overflow-hidden shadow-2xl">
                {/* Terminal Header */}
                <div className="flex items-center gap-2 px-4 py-3 bg-[#0F0F0F] border-b border-white/10">
                  <div className="flex gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#303030]"></div>
                    <div className="w-2.5 h-2.5 rounded-full bg-[#303030]"></div>
                    <div className="w-2.5 h-2.5 rounded-full bg-[#303030]"></div>
                  </div>
                  <div className="ml-2 font-mono text-[0.75rem] text-[#4F4F4F] tracking-wider">{WORKSPACE_TABS[activeWorkspaceTab].breadcrumb || "workspace — tasks"}</div>
                </div>
                {/* Terminal Content */}
                <div className="p-6 pt-4 font-mono text-[0.825rem] leading-relaxed text-[#C5C5C5]">
                  {WORKSPACE_TABS[activeWorkspaceTab].code.map((line, i) => {
                    if (line.type === "cmd") {
                      return (
                        <div key={i} className="mb-4">
                          <span className="text-[#6b6b6b] mr-2">$</span>
                          <span className="text-[#EAEAEA] whitespace-pre-wrap">{line.text}</span>
                        </div>
                      );
                    }
                    if (line.type === "field") {
                      return (
                        <div key={i} className="mb-1 text-[14px]">
                          <span className="text-[#6b6b6b]">{line.key}</span>
                          <span className="text-[#8C8C8C] ml-2">{line.typeStr}</span>
                          <span className="text-[#EAEAEA] ml-2">{line.req}</span>
                        </div>
                      );
                    }
                    if (line.type === "muted") {
                      return (
                        <div key={i} className="mb-1 text-[#6b6b6b]">
                          {line.text}
                        </div>
                      );
                    }
                    return (
                      <div key={i} className="mb-1 text-[#C5C5C5] whitespace-pre-wrap">
                        {line.text}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: CLI INTERFACE */}
      <section className="ld-section bg-[#141413]">
        <div className="ld-container">
          {/* Header */}
          <div className="mb-12">
            <div className="flex items-center gap-2 text-[0.75rem] font-mono tracking-widest text-zinc-500 mb-6 uppercase">
              <div className="w-2 h-2 rounded-full bg-[#EAB308]"></div>
              MCP
            </div>
            <h2 className="font-['Kansas'] text-[2.25rem] mb-6 text-[#FAFAF7] tracking-tight">One tool layer. Every connector. Scoped to the project.</h2>
            <p className="font-['Cinetype'] text-[1rem] text-[#8C8C8C] max-w-2xl leading-relaxed">
              Every agent — CLI or chat — calls through the same tool layer.<br />
              No per-service wiring, no duplicated auth, no tool it isn't allowed to see.
            </p>
          </div>

          {/* Container */}
          <div className="flex flex-col md:flex-row bg-[#1c1c1c] rounded-[2rem] overflow-hidden border border-white/5">
            {/* Left Menu */}
            <div className="w-full md:w-[40%] flex flex-col p-8 md:p-[2.5rem] border-b md:border-b-0 md:border-r border-white/5">

              {/* Heading Item (Not a tab) */}
              <div className="mb-6">
                <div className="flex items-center gap-3 text-[#FAFAF7] mb-2">
                  <svg className="w-5 h-5 text-[#9C9A92]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 17l6-6-6-6M12 19h8" />
                  </svg>
                  <span className="font-['Cinetype'] text-[15px] font-bold">One tool layer</span>
                </div>
                <p className="font-['Cinetype'] text-[14px] text-[#8C8C8C] leading-relaxed">
                  One layer to discover, connect, and call any connector.<br />
                  Every agent's interface to your project's tools — nothing more.
                </p>
              </div>

              <div className="h-[1px] bg-white/5 w-full mb-2"></div>

              {CLI_TABS.map((tab, idx) => {
                const isActive = activeCliTab === idx;
                const isLast = idx === CLI_TABS.length - 1;
                return (
                  <div key={tab.id} className={isLast ? "" : "mb-1"}>
                    <button
                      onClick={() => setActiveCliTab(idx)}
                      className={`w-full text-left py-4 transition-colors flex items-center gap-3 ${isActive ? "text-[#FAFAF7]" : "text-[#8C8C8C] hover:text-[#FAFAF7]"
                        }`}
                    >
                      <span className={`font-['Cinetype'] text-[15px] ${isActive ? "font-bold" : "font-medium"}`}>
                        {tab.title}
                      </span>
                    </button>

                    {/* Expandable Content */}
                    <div className={`grid transition-all duration-300 ease-in-out ${isActive ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                      <div className="overflow-hidden min-h-0">
                        <div className={isLast ? '' : 'pb-4'}>
                          <p className="font-['Cinetype'] text-[14px] text-[#8C8C8C] leading-relaxed mb-4 whitespace-pre-wrap">
                            {tab.subtitle}
                          </p>
                          {/* Active indicator line (Progress bar mock) */}
                          <div className="h-[2px] bg-white/10 w-full rounded-full overflow-hidden">
                            <div className="h-full bg-white/40 w-1/3 rounded-full"></div>
                          </div>
                        </div>
                      </div>
                    </div>
                    {/* Separator for non-active items */}
                    {!isActive && !isLast && (
                      <div className="h-[1px] bg-white/5 w-full"></div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Right Content */}
            <div className="w-full md:w-[60%] relative bg-gradient-to-br from-zinc-800 to-zinc-950 p-[2rem] flex items-center justify-center">
              {/* Decorative background image overlay */}
              <div className="absolute inset-0 bg-[url('https://cdn.prod.website-files.com/5b964cdb39ac8923aa9f2207/6a48f57841e5e917a8a40675_superconsole-5.avif')] bg-cover bg-center"></div>

              {/* Terminal Window */}
              <div className="relative z-10 w-full max-w-xl bg-[#0F0F0F] border border-white/5 rounded-xl overflow-hidden">
                {/* Terminal Header */}
                <div className="flex items-center gap-2 px-4 py-3 bg-[#0F0F0F] border-b border-white/10">
                  <div className="flex gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#303030]"></div>
                    <div className="w-2.5 h-2.5 rounded-full bg-[#303030]"></div>
                    <div className="w-2.5 h-2.5 rounded-full bg-[#303030]"></div>
                  </div>
                  <div className="ml-2 font-mono text-[0.75rem] text-[#4F4F4F] tracking-wider">superconsole — tools</div>
                </div>
                {/* Terminal Content */}
                <div className="p-6 pt-4 font-mono text-[15px]">
                  {CLI_TABS[activeCliTab].code.map((line, i) => {
                    if (line.type === "cmd") {
                      return (
                        <div key={i} className="mb-4">
                          <span className="text-[#6b6b6b] mr-2">$</span>
                          <span className="text-[#EAEAEA]">{line.text}</span>
                        </div>
                      );
                    }
                    if (line.type === "cmd_cont") {
                      return (
                        <div key={i} className="mb-4 -mt-3">
                          <span className="text-[#EAEAEA]">{line.text}</span>
                        </div>
                      );
                    }
                    if (line.type === "header") {
                      return (
                        <div key={i} className="flex justify-between mb-2">
                          <span className="text-[#C5C5C5]">{line.left}</span>
                          <span className="text-[#6b6b6b]">{line.right}</span>
                        </div>
                      );
                    }
                    if (line.type === "muted") {
                      return (
                        <div key={i} className="mb-2 text-[#6b6b6b]">
                          {line.text}
                        </div>
                      );
                    }
                    if (line.type === "divider") {
                      return (
                        <div key={i} className="h-[1px] w-full bg-[#2a2a2a] my-4"></div>
                      );
                    }
                    if (line.type === "field") {
                      return (
                        <div key={i} className="mb-1.5 flex gap-2">
                          <span className="w-20 text-[#EAB308]">{line.key}</span>
                          <span className="flex-1 text-[#6b6b6b]">{line.typeStr}</span>
                          <span className={`text-right ${line.req === 'required' ? 'text-[#EF4444]' : 'text-[#6b6b6b]'}`}>
                            {line.req}
                          </span>
                        </div>
                      );
                    }
                    return (
                      <div key={i} className="mb-1.5 text-[#C5C5C5]">
                        {line.text}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: AGENTS */}
      <section className="ld-section bg-[#141413]">
        <div className="ld-container">
          {/* Header */}
          <div className="mb-12">
            <div className="flex items-center gap-2 text-[0.75rem] font-mono tracking-widest text-zinc-500 mb-6 uppercase">
              <div className="w-2 h-2 rounded-full bg-[#10B981]"></div>
              AGENTS
            </div>
            <h2 className="font-['Kansas'] text-[2.25rem] mb-6 text-[#FAFAF7] tracking-tight">Define an agent once.<br />Run it anywhere it's needed.</h2>
            <p className="font-['Cinetype'] text-[1rem] text-[#8C8C8C] max-w-2xl leading-relaxed">
              An agent is a file — instructions, skills, connectors, memory.<br />
              No harness or schedule baked in. Run it as a CLI, as chat, or let the router decide, in any project that grants it access.
            </p>
          </div>

          {/* Container */}
          <div className="flex flex-col md:flex-row-reverse bg-[#1c1c1c] rounded-[2rem] overflow-hidden border border-white/5">
            {/* Right Menu (Accordion) */}
            <div className="w-full md:w-[40%] flex flex-col p-8 md:p-[2.5rem] border-b md:border-b-0 md:border-l border-white/5">

              {/* Heading Item (Not a tab) */}
              <div className="mb-6">
                <div className="flex items-center gap-3 text-[#FAFAF7] mb-2">
                  <svg className="w-5 h-5 text-[#9C9A92]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                  <span className="font-['Cinetype'] text-[15px] font-bold">One definition, any harness</span>
                </div>
                <p className="font-['Cinetype'] text-[14px] text-[#8C8C8C] leading-relaxed">
                  An agent.md file: instructions, skills, connectors, context.<br />
                  No model or schedule locked in — pick those at run time.
                </p>
              </div>

              <div className="h-[1px] bg-white/5 w-full mb-2"></div>

              {AGENTS_TABS.map((tab, idx) => {
                const isActive = activeAgentTab === idx;
                const isLast = idx === AGENTS_TABS.length - 1;
                return (
                  <div key={tab.id} className={isLast ? "" : "mb-1"}>
                    <button
                      onClick={() => setActiveAgentTab(idx)}
                      className={`w-full text-left py-4 transition-colors flex items-center gap-3 ${isActive ? "text-[#FAFAF7]" : "text-[#8C8C8C] hover:text-[#FAFAF7]"
                        }`}
                    >
                      <span className={`font-['Cinetype'] text-[15px] ${isActive ? "font-bold" : "font-medium"}`}>
                        {tab.title}
                      </span>
                    </button>

                    {/* Expandable Content */}
                    <div className={`grid transition-all duration-300 ease-in-out ${isActive ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                      <div className="overflow-hidden min-h-0">
                        <div className={isLast ? '' : 'pb-4'}>
                          {tab.subtitle && (
                            <p className="font-['Cinetype'] text-[14px] text-[#8C8C8C] leading-relaxed mb-4 whitespace-pre-wrap">
                              {tab.subtitle}
                            </p>
                          )}
                          {/* Active indicator line */}
                          <div className="h-[2px] bg-white/10 w-full rounded-full overflow-hidden">
                            <div className="h-full bg-white/40 w-1/3 rounded-full"></div>
                          </div>
                        </div>
                      </div>
                    </div>
                    {/* Separator for non-active items */}
                    {!isActive && !isLast && (
                      <div className="h-[1px] bg-white/5 w-full"></div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Left Content (Terminal Visual) */}
            <div className="w-full md:w-[60%] relative bg-gradient-to-br from-[#2a1b1b] to-zinc-950 p-[2rem] flex items-center justify-center">
              {/* Decorative background image overlay */}
              <div className="absolute inset-0 bg-[url('https://cdn.prod.website-files.com/5b964cdb39ac8923aa9f2207/6a48f57865c0cac5cfbb1d71_superconsole-4.avif')] bg-cover bg-center"></div>

              {/* Terminal Window */}
              <div className="relative z-10 w-full max-w-xl bg-[#0F0F0F] border border-white/5 rounded-xl overflow-hidden shadow-2xl">
                {/* Terminal Header */}
                <div className="flex items-center gap-2 px-4 py-3 bg-[#0F0F0F] border-b border-white/10">
                  <div className="flex gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#303030]"></div>
                    <div className="w-2.5 h-2.5 rounded-full bg-[#303030]"></div>
                    <div className="w-2.5 h-2.5 rounded-full bg-[#303030]"></div>
                  </div>
                  <div className="ml-2 font-mono text-[0.75rem] text-[#4F4F4F] tracking-wider">workspace — agents</div>
                </div>
                {/* Terminal Content */}
                <div className="p-6 pt-4 font-mono text-[0.825rem] leading-relaxed text-[#C5C5C5]">
                  {AGENTS_TABS[activeAgentTab].code.map((line, i) => {
                    if (line.type === "cmd") {
                      return (
                        <div key={i} className="mb-4">
                          <span className="text-[#6b6b6b] mr-2">$</span>
                          <span className="text-[#EAEAEA]">{line.text}</span>
                        </div>
                      );
                    }
                    if (line.type === "header") {
                      return (
                        <div key={i} className="flex justify-between text-[#8C8C8C] mb-2">
                          <span>{line.left}</span>
                          <span>{line.right}</span>
                        </div>
                      );
                    }
                    if (line.type === "divider") {
                      return (
                        <div key={i} className="text-[#4F4F4F] mb-4">─────────────────────────────────────────────────────────────</div>
                      );
                    }
                    if (line.type === "muted") {
                      return (
                        <div key={i} className="mb-2 text-[#6b6b6b]">
                          {line.text}
                        </div>
                      );
                    }
                    if (line.type === "field") {
                      return (
                        <div key={i} className="mb-1.5 flex gap-2">
                          <span className="w-28 text-[#EAB308]">{line.key}</span>
                          <span className="flex-1 text-[#C5C5C5]">{line.typeStr}</span>
                          <span className={`text-right ${line.req === 'active' ? 'text-[#10B981]' : 'text-[#6b6b6b]'}`}>
                            {line.req}
                          </span>
                        </div>
                      );
                    }
                    if (line.type === "fleet_item") {
                      return (
                        <div key={i} className="mb-4">
                          <div className="flex justify-between">
                            <span className="text-[#FAFAF7]">{line.name}</span>
                            <span className="text-[#6b6b6b]">{line.mode}</span>
                          </div>
                          <div className="text-[#8C8C8C] ml-3">{line.desc}</div>
                        </div>
                      );
                    }
                    return (
                      <div key={i} className="mb-1.5 text-[#C5C5C5]">
                        {line.text}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 6: SKILLS & HOOKS */}
      <section className="ld-section bg-[#141413]">
        <div className="ld-container">

          {/* Top Block: H1 (left) + Stat Row (right) */}
          <div className="flex flex-col lg:flex-row gap-12 mb-16 lg:items-end justify-between">
            <div className="lg:w-1/2">
              <div className="flex items-center gap-2 text-[0.75rem] font-mono tracking-widest text-zinc-500 mb-6 uppercase">
                <div className="w-2 h-2 rounded-full bg-[#3B82F6]"></div>
                SKILLS
              </div>
              <h2 className="font-['Kansas'] text-[2.75rem] md:text-[3.25rem] leading-[1.05] text-[#FAFAF7] tracking-tight">
                Defined once.<br />
                Every agent gets it.<br />
              </h2>
            </div>

            <div className="lg:w-1/2 grid grid-cols-3 gap-6 lg:gap-8 pb-2 text-left">
              <div>
                <div className="font-['Kansas'] text-3xl text-white mb-2">12</div>
                <div className="font-['Cinetype'] text-[0.85rem] font-bold text-[#EAEAEA] mb-1">Auto-scaffolded</div>
                <div className="font-['Cinetype'] text-[0.85rem] text-[#8C8C8C] leading-snug">files per project<br />on create:<br />memory, rules,<br />hooks, router<br />agent, heartbeat</div>
              </div>
              <div>
                <div className="font-['Kansas'] text-3xl text-white mb-2">.sh</div>
                <div className="font-['Cinetype'] text-[0.85rem] font-bold text-[#EAEAEA] mb-1">Lifecycle hooks</div>
                <div className="font-['Cinetype'] text-[0.85rem] text-[#8C8C8C] leading-snug">session-start,<br />session-end,<br />before-prompt,<br />before-mcp,<br />before-shell</div>
              </div>
              <div>
                <div className="font-['Kansas'] text-3xl text-white mb-2">.mdc</div>
                <div className="font-['Cinetype'] text-[0.85rem] font-bold text-[#EAEAEA] mb-1">Rules</div>
                <div className="font-['Cinetype'] text-[0.85rem] text-[#8C8C8C] leading-snug">always-on,<br />per-project,<br />.mdc format<br />agents can't<br />override</div>
              </div>
            </div>
          </div>

          {/* Container (Accordion left, Terminal right) */}
          <div className="flex flex-col md:flex-row bg-[#1c1c1c] rounded-[2rem] overflow-hidden border border-white/5">
            {/* Left Menu (Accordion) */}
            <div className="w-full md:w-[40%] flex flex-col p-8 md:p-[2.5rem] border-b md:border-b-0 md:border-r border-white/5">

              {/* Heading Item (Not a tab) */}
              <div className="mb-6">
                <div className="flex items-center gap-3 text-[#FAFAF7] mb-2">
                  <svg className="w-5 h-5 text-[#9C9A92]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                  </svg>
                  <span className="font-['Cinetype'] text-[15px] font-bold">One harness</span>
                </div>
                <p className="font-['Cinetype'] text-[14px] text-[#8C8C8C] leading-relaxed">
                  Skills, rules, hooks, and memory — defined once in files.<br />
                  Every agent that runs here inherits the whole harness.
                </p>
              </div>

              <div className="h-[1px] bg-white/5 w-full mb-2"></div>

              {SKILLS_TABS.map((tab, idx) => {
                const isActive = activeSkillTab === idx;
                const isLast = idx === SKILLS_TABS.length - 1;
                return (
                  <div key={tab.id} className={isLast ? "" : "mb-1"}>
                    <button
                      onClick={() => setActiveSkillTab(idx)}
                      className={`w-full text-left py-4 transition-colors flex items-center gap-3 ${isActive ? "text-[#FAFAF7]" : "text-[#8C8C8C] hover:text-[#FAFAF7]"
                        }`}
                    >
                      <span className={`font-['Cinetype'] text-[15px] ${isActive ? "font-bold" : "font-medium"}`}>
                        {tab.title}
                      </span>
                    </button>

                    {/* Expandable Content */}
                    <div className={`grid transition-all duration-300 ease-in-out ${isActive ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                      <div className="overflow-hidden min-h-0">
                        <div className={isLast ? '' : 'pb-4'}>
                          {tab.subtitle && (
                            <p className="font-['Cinetype'] text-[14px] text-[#8C8C8C] leading-relaxed mb-4 whitespace-pre-wrap">
                              {tab.subtitle}
                            </p>
                          )}
                          {/* Active indicator line */}
                          <div className="h-[2px] bg-white/10 w-full rounded-full overflow-hidden">
                            <div className="h-full bg-white/40 w-1/3 rounded-full"></div>
                          </div>
                        </div>
                      </div>
                    </div>
                    {/* Separator for non-active items */}
                    {!isActive && !isLast && (
                      <div className="h-[1px] bg-white/5 w-full"></div>
                    )}
                  </div>
                );
              })}
            </div>

                        {/* Right Content (Terminal Visual) */}
            <div className="w-full md:w-[60%] relative bg-gradient-to-br from-[#1b2a3a] to-zinc-950 p-[2rem] flex items-center justify-center">
              {/* Decorative background image overlay */}
              <div className="absolute inset-0 bg-[url('https://cdn.prod.website-files.com/5b964cdb39ac8923aa9f2207/6a47c2bc96f96fdc8b6bfd40_superconsole-2.avif')] bg-cover bg-center"></div>

              {/* Terminal Window */}
              <div className="relative z-10 w-full max-w-xl bg-[#0F0F0F] border border-white/5 rounded-xl overflow-hidden shadow-2xl">
                {/* Terminal Header */}
                <div className="flex items-center gap-2 px-4 py-3 bg-[#0F0F0F] border-b border-white/10">
                  <div className="flex gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#303030]"></div>
                    <div className="w-2.5 h-2.5 rounded-full bg-[#303030]"></div>
                    <div className="w-2.5 h-2.5 rounded-full bg-[#303030]"></div>
                  </div>
                  <div className="ml-2 font-mono text-[0.75rem] text-[#4F4F4F] tracking-wider">{SKILLS_TABS[activeSkillTab].title}</div>
                </div>
                {/* Terminal Content */}
                <div className="p-6 pt-4 font-mono text-[0.825rem] leading-relaxed text-[#C5C5C5]">
                  {SKILLS_TABS[activeSkillTab].code.map((line, i) => {
                    if (line.type === "cmd") {
                      return (
                        <div key={i} className="mb-4">
                          <span className="text-[#6b6b6b] mr-2">$</span>
                          <span className="text-[#EAEAEA] whitespace-pre-wrap">{line.text}</span>
                        </div>
                      );
                    }
                    if (line.type === "muted") {
                      return (
                        <div key={i} className="mb-1 text-[#6b6b6b]">
                          {line.text}
                        </div>
                      );
                    }
                    return (
                      <div key={i} className="mb-1 text-[#C5C5C5] whitespace-pre-wrap">
                        {line.text}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="ld-section bg-[#141413]">
        <div className="ld-container">

          {/* Top Block: H1 (left) + Stat Row (right) */}
          <div className="flex flex-col lg:flex-row gap-12 mb-16 lg:items-end justify-between">
            <div className="lg:flex-1 shrink-0 lg:max-w-[55%]">
              <div className="flex items-center gap-2 text-[0.75rem] font-mono tracking-widest text-zinc-500 mb-6 uppercase">
                <div className="w-2 h-2 rounded-full bg-[#3B82F6]"></div>
                UNDER THE HOOD
              </div>
              <h2 className="font-['Kansas'] text-[2.75rem] md:text-[3.25rem] leading-[1.05] text-[#FAFAF7] tracking-tight">
                Built for teams<br />
                running agents in parallel.<br />
              </h2>
            </div>

            <div className="w-full lg:w-auto flex justify-end text-right gap-6 lg:gap-12 pb-2">
              <div>
                <div className="font-['Kansas'] text-3xl text-white mb-2">&lt;30MB</div>
                <div className="font-['Cinetype'] text-[0.85rem] font-bold text-[#EAEAEA] mb-1">Native app</div>
                <div className="font-['Cinetype'] text-[0.85rem] text-[#8C8C8C] leading-snug">Not Electron.<br />Not a browser tab.<br />Rust + Tauri.<br />Ships fast,<br />stays fast.</div>
              </div>
              <div>
                <div className="font-['Kansas'] text-3xl text-white mb-2 text-[1.2rem]">AES-256-GCM</div>
                <div className="font-['Cinetype'] text-[0.85rem] font-bold text-[#EAEAEA] mb-1">Encrypted at rest</div>
                <div className="font-['Cinetype'] text-[0.85rem] text-[#8C8C8C] leading-snug">Every credential,<br />every LLM key,<br />project-scoped<br />and encrypted<br />individually.</div>
              </div>

            </div>
          </div>

          {/* Container (Accordion left, Terminal right) */}
          <div className="flex flex-col md:flex-row bg-[#1c1c1c] rounded-[2rem] overflow-hidden border border-white/5">
            {/* Left Menu (Accordion) */}
            <div className="w-full md:w-[40%] flex flex-col p-8 md:p-[2.5rem] border-b md:border-b-0 md:border-r border-white/5">

              {/* Heading Item (Not a tab) */}
              <div className="mb-6">
                <div className="flex items-center gap-3 text-[#FAFAF7] mb-2">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                  <span className="font-['Cinetype'] text-[15px] font-bold">One secure layer</span>
                </div>
                <p className="font-['Cinetype'] text-[14px] text-[#8C8C8C] leading-relaxed">
                  Credentials encrypted, scoped, and injected at runtime.<br />
                  Nothing shared by accident. Nothing stored in plaintext.
                </p>
              </div>

              <div className="h-[1px] bg-white/5 w-full mb-2"></div>

              {HOOD_TABS.map((tab, idx) => {
                const isActive = activeHoodTab === idx;
                const isLast = idx === HOOD_TABS.length - 1;
                return (
                  <div key={tab.id} className={isLast ? "" : "mb-1"}>
                    <button
                      onClick={() => setActiveHoodTab(idx)}
                      className={`w-full text-left py-4 transition-colors flex items-center gap-3 ${isActive ? "text-[#FAFAF7]" : "text-[#8C8C8C] hover:text-[#FAFAF7]"
                        }`}
                    >
                      <span className={`font-['Cinetype'] text-[15px] ${isActive ? "font-bold" : "font-medium"}`}>
                        {tab.title}
                      </span>
                    </button>

                    {/* Expandable Content */}
                    <div className={`grid transition-all duration-300 ease-in-out ${isActive ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                      <div className="overflow-hidden min-h-0">
                        <div className={isLast ? '' : 'pb-4'}>
                          {tab.subtitle && (
                            <p className="font-['Cinetype'] text-[14px] text-[#8C8C8C] leading-relaxed mb-4 whitespace-pre-wrap">
                              {tab.subtitle}
                            </p>
                          )}
                          {/* Active indicator line */}
                          <div className="h-[2px] bg-white/10 w-full rounded-full overflow-hidden">
                            <div className="h-full bg-white/40 w-1/3 rounded-full"></div>
                          </div>
                        </div>
                      </div>
                    </div>
                    {/* Separator for non-active items */}
                    {!isActive && !isLast && (
                      <div className="h-[1px] bg-white/5 w-full"></div>
                    )}
                  </div>
                );
              })}
            </div>

                        {/* Right Content (Terminal Visual) */}
            <div className="w-full md:w-[60%] relative bg-gradient-to-br from-[#1b2a3a] to-zinc-950 p-[2rem] flex items-center justify-center">
              {/* Decorative background image overlay */}
              <div className="absolute inset-0 bg-[url('https://cdn.prod.website-files.com/5b964cdb39ac8923aa9f2207/6a47c2bd96f96fdc8b6bfd74_superconsole-3.avif')] bg-cover bg-center"></div>

              {/* Terminal Window */}
              <div className="relative z-10 w-full max-w-xl bg-[#0F0F0F] border border-white/5 rounded-xl overflow-hidden shadow-2xl">
                {/* Terminal Header */}
                <div className="flex items-center gap-2 px-4 py-3 bg-[#0F0F0F] border-b border-white/10">
                  <div className="flex gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-[#303030]"></div>
                    <div className="w-2.5 h-2.5 rounded-full bg-[#303030]"></div>
                    <div className="w-2.5 h-2.5 rounded-full bg-[#303030]"></div>
                  </div>
                  <div className="ml-2 font-mono text-[0.75rem] text-[#4F4F4F] tracking-wider">{HOOD_TABS[activeHoodTab].title}</div>
                </div>
                {/* Terminal Content */}
                <div className="p-6 pt-4 font-mono text-[0.825rem] leading-relaxed text-[#C5C5C5]">
                  {HOOD_TABS[activeHoodTab].code.map((line, i) => {
                    if (line.type === "cmd") {
                      return (
                        <div key={i} className="mb-4">
                          <span className="text-[#6b6b6b] mr-2">$</span>
                          <span className="text-[#EAEAEA] whitespace-pre-wrap">{line.text}</span>
                        </div>
                      );
                    }
                    if (line.type === "muted") {
                      return (
                        <div key={i} className="mb-1 text-[#6b6b6b]">
                          {line.text}
                        </div>
                      );
                    }
                    return (
                      <div key={i} className="mb-1 text-[#C5C5C5] whitespace-pre-wrap">
                        {line.text}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>



      {/* SECTION 6: FINAL CTA */}
      <section className="ld-footer-cta">
        <div className="ld-bg-glow" style={{ opacity: 0.5 }} />
        <div className="ld-container" style={{ position: "relative", zIndex: 2 }}>
          <h2 className="ld-display">The workspace your agents have been waiting for.</h2>
          <p className="ld-body" style={{ marginBottom: 40, maxWidth: 600, margin: "0 auto 40px" }}>
            Project isolation. Scheduler. Inbox. Any CLI.<br />
            Self-learning memory. Plugins. Hooks. Telegram.<br />
            Built on Rust. 30MB. Local-first.
          </p>
          <div className="ld-btn-group" style={{ justifyContent: "center", marginBottom: 24 }}>
            <a href="#" className="ld-btn ld-btn-primary">Download for Mac — Free</a>
            <a href="/contact" className="ld-btn ld-btn-secondary">Book a demo →</a>
          </div>
          <p className="ld-hero-pricing">
            Mac-first. Windows coming soon.<br />
            No account required for the free plan.
          </p>
        </div>
      </section>
    </div>
  );
}

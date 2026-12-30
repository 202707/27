---
title: "What Are Bots"
subtitle: "Specialized AI teammates with memory and tools"
seo_title: "Agents: What Are BusinessKit Bots and Starter Roles"
slug: what-are-bots
description: "Bots are specialized AI teammates inside BusinessKit Agents with dedicated tools, private 4,000-character memory, inline approvals, and optional routines."
app: agents
collection: "Bots"
type: concept
order: 39
created: 2026-12-07
updated: 2026-12-07
status: draft
verified_from:
  - src/routes/dashboard/agents/bots/index.tsx
  - src/components/agents/BotEditorSlideOver.tsx
  - src-tauri/src/commands/agents/bots.rs
related:
  - agents/what-are-agents
  - agents/create-configure-bots
  - agents/bot-memory-and-approvals
  - agents/bot-routines-and-tools
faq:
  - q: "How are Bots different from general Agent Hub chats?"
    a: "Bots are saved teammates with a @handle, domain scope, curated tool allowlist, approval mode, and private 4,000-character markdown memory that persists across chat sessions."
  - q: "Are Bot chats and memories shared with other bots or profiles?"
    a: "No. Each bot has its own private memory and session history inside your active profile database, and private memory is not sent to Cloud Workers."
  - q: "Which starter bots can I add right away?"
    a: "Starter templates include Inbox Triage, Stock Manager, Bookkeeper, CRM Coordinator, Content & Pages, and Artifacts Designer."
---

Bots are specialized AI teammates at `/dashboard/agents/bots/` that hold a dedicated role, `@slug` handle, scoped toolset, persistent memory, and optional scheduled routine inside your active profile. Unlike general sessions in [What Are Agents](/docs/agents/what-are-agents), each bot keeps its own instructions and isolated conversation history.

When you open **Bots** with an empty roster, you can seed the built-in starter bots or click **Create Custom Bot** (`+`) to configure your own.

## Built-in Starter Bots

| Bot | Handle | Domain & Focus |
| --- | --- | --- |
| **Inbox Triage** | `@inbox-triage` | Summarizes unread mail, extracts OTPs, labels threads, and queues reply approvals |
| **Stock Manager** | `@stock-manager` | Checks low-stock SKUs, receives supplier invoices, and updates pricing |
| **Bookkeeper** | `@bookkeeper` | Prepares customer invoices, checks client billing, and stages payment reminders |
| **CRM Coordinator** | `@crm-followup` | Surfaces stale deals, logs call notes, creates tasks, and drafts outreach |
| **Content & Pages** | `@content-editor` | Drafts CMS posts, inspects section schemas, and holds live page publishes for approval |
| **Artifacts Designer** | `@artifacts-studio` | Builds and edits reports, 1920x1080 decks, carousels, and HyperFrames videos |

## Workspace Layout

The **Bots** screen uses a two-column layout:

- **Left Rail**: Search bots by name, `@slug`, or role; filter by **Domain** (`inbox`, `crm`, `shop`, `content`, `pages`, `social`, `domains`, `system`), **Apps**, or paused state; and switch active bots.
- **Right Chat Panel**: Resumes the newest session for the selected bot, switches between past sessions, supports Hosted, CLI, and desktop terminal modes, and renders inline memory updates and approval cards.

> **Note:** Bots run interactively inside the app and store chat sessions in your profile database linked to that bot's ID. See [Hosted, CLI and Terminal Modes Compared](/docs/agents/hosted-cli-terminal-modes-compared) for execution mode details.

## Next

- [Create Custom Bots](/docs/agents/create-configure-bots): Set name, handle, avatar, domain, and model.
- [Bot Memory](/docs/agents/bot-memory-and-approvals): Manage 4,000-character memory and inline approval cards.
- [Bot Routines](/docs/agents/bot-routines-and-tools): Restrict tools and schedule local or cloud runs.

## Content / CMS HTML Export

```html
<p>Bots are specialized AI teammates at <code>/dashboard/agents/bots/</code> that hold a dedicated role, <code>@slug</code> handle, scoped toolset, persistent memory, and optional scheduled routine inside your active profile. Unlike general sessions in <a href="/docs/agents/what-are-agents">What Are Agents</a>, each bot keeps its own instructions and isolated conversation history.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Private Memory:</strong> Each bot maintains up to <code>4,000</code> characters of markdown memory inside your active profile database. One bot's memory is not shared with other bots or sent to Cloud Workers.</p>
  </div>
</div>

<h2>Starter Bots Roster</h2>
<table>
  <thead>
    <tr>
      <th>Bot</th>
      <th>Domain</th>
      <th>Primary Responsibilities</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Inbox Triage</strong></td>
      <td><code>inbox</code></td>
      <td>Thread summaries, OTP extraction, labels, and draft/send approvals</td>
    </tr>
    <tr>
      <td><strong>Stock Manager</strong></td>
      <td><code>shop</code></td>
      <td>Low-stock checks, purchase invoice receiving, and pricing updates</td>
    </tr>
    <tr>
      <td><strong>Bookkeeper</strong></td>
      <td><code>shop</code></td>
      <td>Customer invoices, client billing checks, and payment reminders</td>
    </tr>
    <tr>
      <td><strong>CRM Coordinator</strong></td>
      <td><code>crm</code></td>
      <td>Stale deal tracking, activity notes, tasks, and follow-ups</td>
    </tr>
    <tr>
      <td><strong>Content &amp; Pages</strong></td>
      <td><code>content</code></td>
      <td>CMS posts, page section updates, and approval-gated publishing</td>
    </tr>
    <tr>
      <td><strong>Artifacts Designer</strong></td>
      <td><code>artifacts</code></td>
      <td>Interactive HTML reports, slide decks, carousels, and HyperFrames videos</td>
    </tr>
  </tbody>
</table>

<h2>Next Steps</h2>
<p>Compare execution modes in <a href="/docs/agents/hosted-cli-terminal-modes-compared">Hosted, CLI and Terminal Modes Compared</a>, configure your first teammate in <a href="/docs/agents/create-configure-bots">Create Custom Bots</a>, or manage saved notes and scheduled runs in <a href="/docs/agents/bot-memory-and-approvals">Bot Memory</a> and <a href="/docs/agents/bot-routines-and-tools">Bot Routines</a>.</p>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How are Bots different from general Agent Hub chats?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Bots are saved teammates with a @handle, domain scope, curated tool allowlist, approval mode, and private 4,000-character markdown memory that persists across chat sessions.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Are Bot chats and memories shared with other bots or profiles?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Each bot has its own private memory and session history inside your active profile database, and private memory is not sent to Cloud Workers.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Which starter bots can I add right away?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Starter templates include Inbox Triage, Stock Manager, Bookkeeper, CRM Coordinator, Content &amp; Pages, and Artifacts Designer.</p>
    </div>
  </div>
</div>
```

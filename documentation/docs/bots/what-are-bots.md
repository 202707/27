---
title: "What Are Bots"
subtitle: "Specialized AI teammates, groups, memory, and routines"
seo_title: "Bots: What Are BusinessKit Bots, Starter Roles, and Groups"
slug: what-are-bots
description: "Bots are specialized AI teammates in BusinessKit with a @handle, domain scope, 4,000-character memory, session summaries, group chat, and local or cloud routines."
app: bots
collection: "Get Started & Config"
type: concept
order: 1
created: 2026-12-07
updated: 2026-12-30
status: published
verified_from:
  - src/routes/dashboard/agents/bots/index.tsx
  - src/components/agents/BotEditorSlideOver.tsx
  - src/components/agents/BotGroupEditorSlideOver.tsx
  - src-tauri/src/commands/agents/bots.rs
related:
  - ag-bots/create-configure-bots
  - ag-bots/bot-memory-and-approvals
  - ag-bots/bot-routines-and-tools
  - bot-collaboration/bot-groups-and-mentions
  - bot-collaboration/bot-delegation-and-sessions
faq:
  - q: "How are Bots different from general Agent Hub chats?"
    a: "Bots are saved teammates with a @handle, domain tool scope, approval mode, persistent 4,000-character markdown memory, automatic session summaries, and optional cron routines."
  - q: "Can bots collaborate with each other or work in shared rooms?"
    a: "Yes. You can create Bot Groups for multi-bot @mention and @all threads, or let one bot delegate work to another bot using bot_send_message."
  - q: "Which starter bots can I add right away?"
    a: "Starter templates include Inbox Triage, Stock Manager, Bookkeeper, CRM Coordinator, Content & Pages, and Artifacts Designer."
---

Bots are specialized AI teammates at `/dashboard/agents/bots/` that hold a dedicated role, `@slug` handle, domain tool scope, persistent memory, session summaries, and optional scheduled routines inside your active profile. Unlike general sessions in [What Are Agents](/docs/ag-get-started/what-are-agents), each bot maintains its own instructions, conversation history, and can collaborate inside [Bot Groups](/docs/bot-collaboration/bot-groups-and-mentions).

When you open **Bots** with an empty roster, you can add the built-in starter bots or click `+` (**New Bot**) to configure your own.

## Built-in Starter Bots

| Bot | Handle | Domain & Focus |
| --- | --- | --- |
| **Inbox Triage** | `@inbox-triage` | Summarizes unread mail, extracts OTPs, labels threads, and queues reply approvals |
| **Stock Manager** | `@stock-manager` | Checks low-stock SKUs, receives supplier invoices, and updates pricing |
| **Bookkeeper** | `@bookkeeper` | Prepares customer invoices, checks client billing, and stages payment reminders |
| **CRM Coordinator** | `@crm-followup` | Surfaces stale deals, logs call notes, creates tasks, and drafts outreach |
| **Content & Pages** | `@content-editor` | Drafts CMS posts, inspects section schemas, and holds live page publishes for approval |
| **Artifacts Designer** | `@artifacts-studio` | Builds and edits reports, 1920x1080 decks, carousels, and videos |

## Workspace Layout

The **Bots** workspace uses a two-column layout:

- **Left Rail**: Filter across **All**, **Bots**, and **Groups**; search by name, `@slug`, or role; filter by **Domain** (`inbox`, `crm`, `shop`, `content`, `pages`, `social`, `domains`, `forms`, `system`) or **Apps**; and click **New Group** to combine up to 8 bots in one shared chat room.
- **Right Chat Panel**: Loads the bot's latest session (or group thread), lets you click the header bot identity or **New Session** (which summarizes the previous session), switch execution modes (Hosted, CLI, or desktop terminal), and approve or reject inline action cards.

> **Note:** Each bot displays live status tags in the roster—such as `(Inactive)` when paused manually, `(Routine paused)` after a safety pause, or `(Cloud run overdue)` if a published cloud schedule misses its window.

## Next

- [Create Custom Bots](/docs/ag-bots/create-configure-bots): Set handle, avatar, domain tools, spend caps, and approval mode.
- [Bot Groups](/docs/bot-collaboration/bot-groups-and-mentions): Create shared rooms using `@mention` and `@all`.
- [Bot Delegation](/docs/bot-collaboration/bot-delegation-and-sessions): Chain tasks across bots and use automatic session summaries.
- [Bot Routines](/docs/ag-bots/bot-routines-and-tools): Schedule local app-background or 24/7 Cloudflare Worker routines.

## Content / CMS HTML Export

```html
<p>Bots are specialized AI teammates at <code>/dashboard/agents/bots/</code> that hold a dedicated role, <code>@slug</code> handle, domain tool scope, persistent memory, session summaries, and optional scheduled routines inside your active profile. Unlike general sessions in <a href="/docs/ag-get-started/what-are-agents">What Are Agents</a>, each bot maintains its own instructions, conversation history, and can collaborate inside <a href="/docs/bot-collaboration/bot-groups-and-mentions">Bot Groups</a>.</p>

<div data-type="info-card" class="tech-callout tech-callout--info" role="note">
  <div class="tech-callout__content">
    <p><strong>Isolated Context &amp; Groups:</strong> Each bot keeps its own <code>4,000</code>-character markdown memory and past session summaries in your active profile database. Member bots can chat in shared <strong>Groups</strong> or delegate subtasks across threads.</p>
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
      <td>Interactive HTML reports, slide decks, carousels, and videos</td>
    </tr>
  </tbody>
</table>

<h2>Two-Column Workspace</h2>
<ul>
  <li><strong>Left Rail:</strong> Switch between <strong>All</strong>, <strong>Bots</strong>, and <strong>Groups</strong>, filter by <strong>Domain</strong> (including <code>forms</code>) or <strong>Apps</strong>, spot unread routine dots, and click <strong>New Group</strong> to create multi-bot rooms.</li>
  <li><strong>Right Chat Panel:</strong> Opens your newest bot or group session, lets you click the bot's header identity to configure settings, start a <strong>New Session</strong> (auto-summarizing the closed session), and approve or reject gated actions inline.</li>
</ul>

<h2>Next Steps</h2>
<p>Configure a custom teammate in <a href="/docs/ag-bots/create-configure-bots">Create Custom Bots</a>, build team chats in <a href="/docs/bot-collaboration/bot-groups-and-mentions">Bot Groups</a>, chain tasks in <a href="/docs/bot-collaboration/bot-delegation-and-sessions">Bot Delegation</a>, or schedule local and cloud runs in <a href="/docs/ag-bots/bot-routines-and-tools">Bot Routines</a>.</p>

<h2>Frequently Asked Questions</h2>
<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How are Bots different from general Agent Hub chats?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Bots are saved teammates with a @handle, domain tool scope, approval mode, persistent 4,000-character markdown memory, automatic session summaries, and optional cron routines.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can bots collaborate with each other or work in shared rooms?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. You can create Bot Groups for multi-bot @mention and @all threads, or let one bot delegate work to another bot using bot_send_message.</p>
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
---
title: "Chat Hosted Models"
subtitle: "Stream Native In-App Intelligence and Tool Operations"
seo_title: "Agents: Chatting with Hosted Cloud AI Models and Providers"
slug: chat-with-hosted-ai-models
description: "Stream real-time answers from Anthropic Claude, OpenAI, Gemini, and DeepSeek in BusinessKit. Automate business tasks using native tool execution loops."
app: agents
collection: "Hosted Models"
type: recipe
order: 13
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/commands/agents/chat.rs
  - src-tauri/src/commands/agents/tools/mod.rs
related:
  - agents/open-agent-hub
  - agents/stop-running-reply
  - agents/pin-save-rename-delete-chats
  - agents/use-slash-commands
faq:
  - q: "Do I need to install local programming languages or CLI tools for hosted chat?"
  - a: "No. Hosted chat connects directly via streaming HTTPS Server-Sent Events, running out of the box without local binaries or terminal configurations."
  - q: "How many autonomous tool actions can an agent take in a single turn?"
  - a: "BusinessKit's native chat engine supports an autonomous multi-turn loop of up to 8 tool iterations per user prompt before completing its reply."
  - q: "Does the hosted chat agent know my business brand voice?"
  - a: "Yes. BusinessKit automatically injects your profile's brand foundation, target audience, and business goals into the system prompt for every message."
---

**BusinessKit provides a native, in-app streaming chat engine that connects directly to leading commercial AI models.** With zero CLI installation required, you can converse with Anthropic Claude, OpenAI, Google Gemini, DeepSeek, or local Ollama endpoints to analyze business records, automate invoices, and execute operations across your profile database.

## Native Chat Architecture

The native chat loop in `chat.rs` coordinates streaming responses and database tool executions:

```text
User Message in Agent Hub
           │
           ▼
┌────────────────────────────────────────────────────────┐
│ BusinessKit Native Chat Engine (chat.rs)               │
│ - Injects system prompt with `brand_foundation`        │
│ - Connects via SSE streaming (Anthropic / OpenRouter)  │
│ - Emits real-time `chat-token` events to the UI        │
└─────────────────────────┬──────────────────────────────┘
                          │ Model requests tool call
                          ▼
┌────────────────────────────────────────────────────────┐
│ Autonomous Tool Execution Loop (up to 8 iterations)    │
│ - Emits `chat-tool-call` event                         │
│ - Dispatches to `super::tools::execute(&ctx)`          │
│ - Executes SQL query strictly on profile UserDB        │
│ - Feeds tool result back to model for final reply      │
└─────────────────────────┬──────────────────────────────┘
                          │ Emits: `chat-done`
                          ▼
┌────────────────────────────────────────────────────────┐
│ Profile Database Persistence                           │
│ - Saves turn to `agent_chat_messages`                  │
│ - Aggregates token usage and costs in `agent_analytics`│
└────────────────────────────────────────────────────────┘
```

## How to Chat with Hosted Models

### 1. Select Hosted Mode

1. Open the [Agent Hub](/docs/agents/open-agent-hub) (`Cmd + K` or select **Agents** from the sidebar).
2. Verify that **Hosted** is selected in the top execution mode selector.
3. Select your desired model (such as Claude 3.5 Sonnet, Gemini 2.5 Flash, or DeepSeek R1).

### 2. Enter Prompts or Operational Commands

You can ask high-level business questions or provide operational commands:

- **Sales Analysis**: `Show our top 5 revenue-generating items this week.`
- **Direct Billing**: `/bill Sarah Jenkins for 2 bags of dark roast coffee.`
- **Stock Receiving**: `Receive 100 units of organic tea from Mountain Herbalists at 12 dollars each.`
- **Content Creation**: `Draft a blog announcement about our seasonal holiday discounts.`

Learn about command shortcuts in [Use Slash Commands](/docs/agents/use-slash-commands).

### 3. Monitoring Tool Execution

When the model invokes a database tool:

- An interactive tool card appears in the chat stream showing the tool name (such as `invoice_create`).
- An animated spinner indicates active execution against your profile database.
- Once completed, the card expands to show the created invoice number, updated stock balance, or confirmed CRM contact.

## Controlling Your Conversation

- **Stop Streaming**: If you notice an incorrect instruction, halt execution instantly with [Stop a Running Reply](/docs/agents/stop-running-reply).
- **Save Threads**: Organize important operational conversations following [Pin, Save, Rename and Delete Chats](/docs/agents/pin-save-rename-delete-chats).
- **Monitor Usage**: Check token counts and financial costs in [Track Agent Usage and Cost](/docs/agents/track-agent-usage-cost).

## Related Documentation

- [Open the Agent Hub](/docs/agents/open-agent-hub): Interface overview and navigation.
- [Stop a Running Reply](/docs/agents/stop-running-reply): Canceling active token generation.
- [Pin, Save, Rename and Delete Chats](/docs/agents/pin-save-rename-delete-chats): Session history management.
- [Use Slash Commands](/docs/agents/use-slash-commands): Fast-path shortcuts for database actions.

## Content / CMS HTML Export

```html
<p><strong>BusinessKit provides a native, in-app streaming chat engine that connects directly to leading commercial AI models.</strong> With zero CLI installation required, you can converse with Anthropic Claude, OpenAI, Google Gemini, DeepSeek, or local Ollama endpoints to analyze business records, automate invoices, and execute operations across your profile database.</p>

<h2>Native Chat Architecture</h2>

<p>The native chat loop in <code>chat.rs</code> coordinates streaming responses and database tool executions:</p>

<pre><code class="language-plaintext">User Message in Agent Hub
           │
           ▼
┌────────────────────────────────────────────────────────┐
│ BusinessKit Native Chat Engine (chat.rs)               │
│ - Injects system prompt with `brand_foundation`        │
│ - Connects via SSE streaming (Anthropic / OpenRouter)  │
│ - Emits real-time `chat-token` events to the UI        │
└─────────────────────────┬──────────────────────────────┘
                          │ Model requests tool call
                          ▼
┌────────────────────────────────────────────────────────┐
│ Autonomous Tool Execution Loop (up to 8 iterations)    │
│ - Emits `chat-tool-call` event                         │
│ - Dispatches to `super::tools::execute(&amp;ctx)`          │
│ - Executes SQL query strictly on profile UserDB        │
│ - Feeds tool result back to model for final reply      │
└─────────────────────────┬──────────────────────────────┘
                          │ Emits: `chat-done`
                          ▼
┌────────────────────────────────────────────────────────┐
│ Profile Database Persistence                           │
│ - Saves turn to `agent_chat_messages`                  │
│ - Aggregates token usage and costs in `agent_analytics`│
└────────────────────────────────────────────────────────┘</code></pre>

<h2>How to Chat with Hosted Models</h2>

<h3>1. Select Hosted Mode</h3>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the Agent Hub</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the <a href="/docs/agents/open-agent-hub">Agent Hub</a> (<kbd class="tech-kbd">Cmd</kbd> + <kbd class="tech-kbd">K</kbd> or select <strong>Agents</strong> from the sidebar).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Verify that Hosted is selected</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Verify that <strong>Hosted</strong> is selected in the top execution mode selector.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Select your desired model</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Select your desired model (such as Claude 3.5 Sonnet, Gemini 2.5 Flash, or DeepSeek R1).</p>
    </div>
  </div>
</div>

<h3>2. Enter Prompts or Operational Commands</h3>

<p>You can ask high-level business questions or provide operational commands:</p>

<ul>
  <li><strong>Sales Analysis</strong>: <code>Show our top 5 revenue-generating items this week.</code></li>
  <li><strong>Direct Billing</strong>: <code>/bill Sarah Jenkins for 2 bags of dark roast coffee.</code></li>
  <li><strong>Stock Receiving</strong>: <code>Receive 100 units of organic tea from Mountain Herbalists at 12 dollars each.</code></li>
  <li><strong>Content Creation</strong>: <code>Draft a blog announcement about our seasonal holiday discounts.</code></li>
</ul>

<p>Learn about command shortcuts in <a href="/docs/agents/use-slash-commands">Use Slash Commands</a>.</p>

<h3>3. Monitoring Tool Execution</h3>

<p>When the model invokes a database tool:</p>

<ul>
  <li>An interactive tool card appears in the chat stream showing the tool name (such as <code>invoice_create</code>).</li>
  <li>An animated spinner indicates active execution against your profile database.</li>
  <li>Once completed, the card expands to show the created invoice number, updated stock balance, or confirmed CRM contact.</li>
</ul>

<h2>Controlling Your Conversation</h2>

<ul>
  <li><strong>Stop Streaming</strong>: If you notice an incorrect instruction, halt execution instantly with <a href="/docs/agents/stop-running-reply">Stop a Running Reply</a>.</li>
  <li><strong>Save Threads</strong>: Organize important operational conversations following <a href="/docs/agents/pin-save-rename-delete-chats">Pin, Save, Rename and Delete Chats</a>.</li>
  <li><strong>Monitor Usage</strong>: Check token counts and financial costs in <a href="/docs/agents/track-agent-usage-cost">Track Agent Usage and Cost</a>.</li>
</ul>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Do I need to install local programming languages or CLI tools for hosted chat?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Hosted chat connects directly via streaming HTTPS Server-Sent Events, running out of the box without local binaries or terminal configurations.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">How many autonomous tool actions can an agent take in a single turn?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>BusinessKit's native chat engine supports an autonomous multi-turn loop of up to 8 tool iterations per user prompt before completing its reply.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does the hosted chat agent know my business brand voice?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. BusinessKit automatically injects your profile's brand foundation, target audience, and business goals into the system prompt for every message.</p>
    </div>
  </div>
</div>
```

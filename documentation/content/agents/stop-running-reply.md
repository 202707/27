---
title: "Stop Streaming"
subtitle: "Halt Active Agent Responses and Tool Loops"
seo_title: "Agents: Aborting and Stopping Live AI Streaming Replies"
slug: stop-running-reply
description: "Halt active agent token generation and cancel running tool loops instantly in BusinessKit. Learn how cooperative cancellation preserves clean database states."
app: agents
collection: "Hosted Models"
type: recipe
order: 14
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/commands/agents/chat.rs
related:
  - agents/chat-with-hosted-ai-models
  - agents/open-agent-hub
  - agents/pin-save-rename-delete-chats
  - agents/track-agent-usage-cost
faq:
  - q: "What happens to the tokens generated before I click Stop?"
  - a: "Tokens generated prior to cancellation are preserved in the chat message log and recorded in your usage analytics so costs remain accurate."
  - q: "Will stopping a reply corrupt database transactions that are mid-flight?"
  - a: "No. Individual tool operations run inside transactional database queries; halting a reply stops subsequent tool steps without leaving partial rows."
  - q: "Can I stop both hosted cloud models and local CLI agents?"
  - a: "Yes. In hosted mode, the stop button triggers cooperative cancellation; in CLI mode, it issues a termination signal to the background subprocess."
---

**You can halt an in-flight agent response at any moment by clicking the Stop button or pressing the Escape key.** BusinessKit's native chat architecture uses an atomic cooperative cancellation state (`ChatCancelState`), terminating streaming HTTP connections and preventing subsequent tool loop iterations immediately without corrupting your profile database.

## How Cooperative Cancellation Works

When an agent is actively streaming text or executing sequential tools:

```text
User Clicks [Stop] (or presses Esc)
              │
              ▼
┌────────────────────────────────────────────────────────┐
│ Frontend invokes `cancel_chat_reply(request_id)`       │
└─────────────────────┬──────────────────────────────────┘
                      │
                      ▼
┌────────────────────────────────────────────────────────┐
│ Rust Backend: ChatCancelState Manager                  │
│ - Sets AtomicBool flag to `true`                       │
│ - Terminates SSE HTTP connection to provider           │
│ - Aborts subsequent tool loop iterations               │
│ - Emits `chat-done` event with cancellation reason     │
└─────────────────────┬──────────────────────────────────┘
                      │
                      ▼
┌────────────────────────────────────────────────────────┐
│ Profile Database Persistence                           │
│ - Saves partial text with a "[Stopped]" tag            │
│ - Records tokens consumed up to the cancellation point │
└────────────────────────────────────────────────────────┘
```

## Stopping a Running Reply Step-by-Step

1. While the model is generating text or executing a tool, observe the input area at the bottom of the screen.
2. The blue **Send** arrow transforms into a red **Stop (Square)** icon.
3. Click the **Stop** button, or press the `Esc` key on your keyboard.
4. Token streaming stops immediately.
5. The chat bubble freezes at the last received character, displaying an indicator that generation was canceled.
6. The message input box unlocks immediately, allowing you to refine your prompt and try again.

## Impact on Database Operations

If the model was running a multi-step sequence (for example, generating 5 invoices in a batch):

- Any invoice whose database transaction already completed remains safely committed to your profile database.
- The cancellation flag prevents the agent from initiating the remaining tool iterations.
- No partial or corrupt database records are left behind.

Review [Chat with Hosted AI Models](/docs/agents/chat-with-hosted-ai-models) for standard conversational workflows.

## Related Documentation

- [Chat with Hosted AI Models](/docs/agents/chat-with-hosted-ai-models): Core conversational and tool execution workflows.
- [Open the Agent Hub](/docs/agents/open-agent-hub): Interface overview and controls.
- [Pin, Save, Rename and Delete Chats](/docs/agents/pin-save-rename-delete-chats): Managing saved conversation threads.
- [Track Agent Usage and Cost](/docs/agents/track-agent-usage-cost): Auditing token usage across sessions.

## Content / CMS HTML Export

```html
<p><strong>You can halt an in-flight agent response at any moment by clicking the Stop button or pressing the Escape key.</strong> BusinessKit's native chat architecture uses an atomic cooperative cancellation state (<code>ChatCancelState</code>), terminating streaming HTTP connections and preventing subsequent tool loop iterations immediately without corrupting your profile database.</p>

<h2>How Cooperative Cancellation Works</h2>

<p>When an agent is actively streaming text or executing sequential tools:</p>

<pre><code class="language-plaintext">User Clicks [Stop] (or presses Esc)
              │
              ▼
┌────────────────────────────────────────────────────────┐
│ Frontend invokes `cancel_chat_reply(request_id)`       │
└─────────────────────┬──────────────────────────────────┘
                      │
                      ▼
┌────────────────────────────────────────────────────────┐
│ Rust Backend: ChatCancelState Manager                  │
│ - Sets AtomicBool flag to `true`                       │
│ - Terminates SSE HTTP connection to provider           │
│ - Aborts subsequent tool loop iterations               │
│ - Emits `chat-done` event with cancellation reason     │
└─────────────────────┬──────────────────────────────────┘
                      │
                      ▼
┌────────────────────────────────────────────────────────┐
│ Profile Database Persistence                           │
│ - Saves partial text with a &quot;[Stopped]&quot; tag            │
│ - Records tokens consumed up to the cancellation point │
└────────────────────────────────────────────────────────┘</code></pre>

<h2>Stopping a Running Reply Step-by-Step</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. While the model is generating text</div>
    <div data-type="step-content" class="tech-step__content">
      <p>While the model is generating text or executing a tool, observe the input area at the bottom of the screen.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. The blue Send arrow transforms</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The blue <strong>Send</strong> arrow transforms into a red <strong>Stop (Square)</strong> icon.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Click the Stop button</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click the <strong>Stop</strong> button, or press the <kbd class="tech-kbd">Esc</kbd> key on your keyboard.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Token streaming stops immediately</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Token streaming stops immediately.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. The chat bubble freezes</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The chat bubble freezes at the last received character, displaying an indicator that generation was canceled.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. The message input box unlocks immediately</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The message input box unlocks immediately, allowing you to refine your prompt and try again.</p>
    </div>
  </div>
</div>

<h2>Impact on Database Operations</h2>

<p>If the model was running a multi-step sequence (for example, generating 5 invoices in a batch):</p>

<ul>
  <li>Any invoice whose database transaction already completed remains safely committed to your profile database.</li>
  <li>The cancellation flag prevents the agent from initiating the remaining tool iterations.</li>
  <li>No partial or corrupt database records are left behind.</li>
</ul>

<p>Review <a href="/docs/agents/chat-with-hosted-ai-models">Chat with Hosted AI Models</a> for standard conversational workflows.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens to the tokens generated before I click Stop?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Tokens generated prior to cancellation are preserved in the chat message log and recorded in your usage analytics so costs remain accurate.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Will stopping a reply corrupt database transactions that are mid-flight?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>No. Individual tool operations run inside transactional database queries; halting a reply stops subsequent tool steps without leaving partial rows.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I stop both hosted cloud models and local CLI agents?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. In hosted mode, the stop button triggers cooperative cancellation; in CLI mode, it issues a termination signal to the background subprocess.</p>
    </div>
  </div>
</div>
```

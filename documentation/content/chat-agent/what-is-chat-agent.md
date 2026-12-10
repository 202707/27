---
title: "What Is Chat"
subtitle: "Automated Customer Messaging and Voice Call Support"
seo_title: "Chat: Omnichannel Live Chat and AI Support Widget"
slug: what-is-chat-agent
description: "Discover BusinessKit Chat Agent for automated visitor messaging and AI voice call management. Provide real-time support and capture customer booking leads."
app: chat-agent
collection: "Get Started"
type: concept
order: 1
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/db/schema/chat-agent.rs
  - src/routes/dashboard/index.tsx
  - src/routes/apps/index.tsx
related:
  - chat-agent/install-chat-agent
  - apps/browse-apps
  - crm/what-is-crm
  - settings-account/how-data-is-stored
faq:
  - q: "Can human staff take over conversations from the AI Chat Agent?"
  - a: "Yes. Chat sessions support both automated AI handling and manual human assignment, letting team members take over conversations when needed."
  - q: "Does Chat Agent record voice calls and store transcripts?"
  - a: "Yes. Incoming voice calls log call duration, audio recordings, structured text transcripts, and caller contact information in your profile database."
  - q: "Can conversations automatically create customer leads in the CRM?"
  - a: "Yes. Visitor contact details and phone numbers captured during chat or voice interactions sync directly into your CRM contact directory."
---

**BusinessKit Chat Agent provides automated live messaging and voice call handling for your storefront visitors.** The app manages live website chat sessions, automates customer inquiries using AI, logs inbound phone conversations with full audio transcripts, and routes qualified leads directly to your team or CRM.

## Core Capabilities

Chat Agent bridges online storefront traffic and your operational database:

| Capability | What It Does | Supported Channels |
| --- | --- | --- |
| **Live Web Chat** | Engages website visitors in real-time conversations | Deployed storefronts and landing pages |
| **AI Support Assistant** | Answers product questions and store hours automatically | Automated chatbot responses |
| **Human Handoff** | Allows staff to reassign conversations from AI to humans | Dashboard chat console |
| **Voice Call Logging** | Records inbound phone calls with transcripts and summaries | Integrated voice support telephony |
| **Booking & Lead Sync** | Converts callers into CRM leads or appointment bookings | Linked CRM and reservation hubs |

```
Storefront Visitor / Phone Caller
               │
               ▼
┌──────────────────────────────────────────────┐
│             Chat Agent Dispatch              │
├──────────────────────┬───────────────────────┤
│ Web Chat Session     │ Telephony Voice Call  │
│ - Instant FAQ reply  │ - Audio recording     │
│ - Product lookups    │ - Text transcript     │
│ - Human handoff      │ - Caller contact sync │
└──────────────┬───────┴───────────────┬───────┘
               │                       │
               ▼                       ▼
+──────────────────────────────────────────────+
|          Profile Workspace Database          |
|  - chat_sessions & chat_messages tables      |
|  - voice_calls logs & CRM contacts link      |
+──────────────────────────────────────────────+
```

## Live Chat Workflow

When a visitor opens the chat widget on your deployed website:

1. A session record is created in `chat_sessions` tagged with the visitor's ID and contact details.
2. The AI assistant responds to common questions regarding catalog pricing, inventory availability, or store hours.
3. If the customer requests complex assistance, the conversation flag changes from `ai` to `human`, notifying available team members.
4. Messages are logged chronologically in `chat_messages` within your profile database.

## Inbound Voice Support

Chat Agent includes native telemetry for voice call operations:

- **Caller Identification**: Captures the caller's phone number, name, and email address.
- **Transcript Logs**: Stores full speech-to-text transcripts alongside automated summaries.
- **Conversion Tracking**: Tracks whether a phone call produced an appointment booking or direct invoice purchase.

To activate Chat Agent in your workspace, follow [Install Chat Agent](/docs/chat-agent/install-chat-agent).

## Related Documentation

- [Install Chat Agent](/docs/chat-agent/install-chat-agent): Installing and activating the chat suite.
- [Browse Apps](/docs/apps/browse-apps): Exploring installable applications in BusinessKit.
- [What Is CRM](/docs/crm/what-is-crm): Managing leads and contacts captured from chat sessions.
- [How Your Data Is Stored](/docs/settings-account/how-data-is-stored): Understanding profile database storage.

## Content / CMS HTML Export

```html
<p><strong>BusinessKit Chat Agent provides automated live messaging and voice call handling for your storefront visitors.</strong> The app manages live website chat sessions, automates customer inquiries using AI, logs inbound phone conversations with full audio transcripts, and routes qualified leads directly to your team or CRM.</p>

<h2>Core Capabilities</h2>

<p>Chat Agent bridges online storefront traffic and your operational database:</p>

<table>
  <thead>
    <tr>
      <th>Capability</th>
      <th>What It Does</th>
      <th>Supported Channels</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Live Web Chat</strong></td>
      <td>Engages website visitors in real-time conversations</td>
      <td>Deployed storefronts and landing pages</td>
    </tr>
    <tr>
      <td><strong>AI Support Assistant</strong></td>
      <td>Answers product questions and store hours automatically</td>
      <td>Automated chatbot responses</td>
    </tr>
    <tr>
      <td><strong>Human Handoff</strong></td>
      <td>Allows staff to reassign conversations from AI to humans</td>
      <td>Dashboard chat console</td>
    </tr>
    <tr>
      <td><strong>Voice Call Logging</strong></td>
      <td>Records inbound phone calls with transcripts and summaries</td>
      <td>Integrated voice support telephony</td>
    </tr>
    <tr>
      <td><strong>Booking &amp; Lead Sync</strong></td>
      <td>Converts callers into CRM leads or appointment bookings</td>
      <td>Linked CRM and reservation hubs</td>
    </tr>
  </tbody>
</table>

<pre><code class="language-plaintext">Storefront Visitor / Phone Caller
               │
               ▼
┌──────────────────────────────────────────────┐
│             Chat Agent Dispatch              │
├──────────────────────┬───────────────────────┤
│ Web Chat Session     │ Telephony Voice Call  │
│ - Instant FAQ reply  │ - Audio recording     │
│ - Product lookups    │ - Text transcript     │
│ - Human handoff      │ - Caller contact sync │
└──────────────┬───────┴───────────────┬───────┘
               │                       │
               ▼                       ▼
+──────────────────────────────────────────────+
|          Profile Workspace Database          |
|  - chat_sessions &amp; chat_messages tables      |
|  - voice_calls logs &amp; CRM contacts link      |
+──────────────────────────────────────────────+</code></pre>

<h2>Live Chat Workflow</h2>

<p>When a visitor opens the chat widget on your deployed website:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. A session record is created</div>
    <div data-type="step-content" class="tech-step__content">
      <p>A session record is created in <code>chat_sessions</code> tagged with the visitor's ID and contact details.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. The AI assistant responds to common</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The AI assistant responds to common questions regarding catalog pricing, inventory availability, or store hours.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. If the customer requests complex assistance</div>
    <div data-type="step-content" class="tech-step__content">
      <p>If the customer requests complex assistance, the conversation flag changes from <code>ai</code> to <code>human</code>, notifying available team members.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Messages are logged chronologically in chat_messages</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Messages are logged chronologically in <code>chat_messages</code> within your profile database.</p>
    </div>
  </div>
</div>

<h2>Inbound Voice Support</h2>

<p>Chat Agent includes native telemetry for voice call operations:</p>

<ul>
  <li><strong>Caller Identification</strong>: Captures the caller's phone number, name, and email address.</li>
  <li><strong>Transcript Logs</strong>: Stores full speech-to-text transcripts alongside automated summaries.</li>
  <li><strong>Conversion Tracking</strong>: Tracks whether a phone call produced an appointment booking or direct invoice purchase.</li>
</ul>

<p>To activate Chat Agent in your workspace, follow <a href="/docs/chat-agent/install-chat-agent">Install Chat Agent</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can human staff take over conversations from the AI Chat Agent?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Chat sessions support both automated AI handling and manual human assignment, letting team members take over conversations when needed.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does Chat Agent record voice calls and store transcripts?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Incoming voice calls log call duration, audio recordings, structured text transcripts, and caller contact information in your profile database.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can conversations automatically create customer leads in the CRM?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Visitor contact details and phone numbers captured during chat or voice interactions sync directly into your CRM contact directory.</p>
    </div>
  </div>
</div>
```

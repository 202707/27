---
title: "Install Chat Agent"
subtitle: "Add Live Messaging to Your Active Workspace"
seo_title: "Chat: Installing and Provisioning the Chat Agent Widget"
slug: install-chat-agent
description: "Install the Chat Agent app to provision live messaging tables, configure support channels, and manage incoming customer inquiries in your business profile."
app: chat-agent
collection: "Get Started"
type: recipe
order: 2
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - src-tauri/src/db/provision.rs
  - src-tauri/src/db/schema/chat-agent.rs
  - src/routes/apps/index.tsx
related:
  - chat-agent/what-is-chat-agent
  - apps/install-app
  - apps/browse-apps
  - settings-account/how-database-setup-updates-work
faq:
  - q: "Does installing Chat Agent provision database tables automatically?"
  - a: "Yes. Clicking Install provisions chat_sessions, chat_messages, and voice_calls tables directly inside your active profile database."
  - q: "Can I install Chat Agent on multiple business profiles?"
  - a: "Yes. You can install Chat Agent separately on each profile, keeping support channels and conversation logs isolated across business ventures."
  - q: "What happens if I uninstall Chat Agent later?"
  - a: "Uninstalling removes the app shortcut from your dashboard sidebar while preserving historical conversation and voice records in your profile database."
---

**Installing Chat Agent provisions live chat and voice call tables inside your active profile database and adds the Chat console to your sidebar.** The installation runs on demand, executing schema scripts in seconds without restarting the desktop application or interrupting active store operations.

## Installation Prerequisites

Before installing Chat Agent, ensure that:

- You have opened the target business profile in BusinessKit. See [Switch Profiles and Organizations](/docs/settings-account/switch-profiles-organizations).
- Your user account has permission to install applications in the organization.
- Your device has an active internet connection to execute schema updates against your cloud database.

## Step-by-Step Installation

1. Navigate to the **Apps** catalog from the left navigation bar (or visit `/apps`).
2. Use the search bar or browse the **Communication & AI** category to find **Chat Agent**.
3. Click the **Chat Agent** application card to view its feature summary.
4. Click **Install**.
5. BusinessKit opens an encrypted pipeline to execute table definitions:
   - `chat_sessions`: Manages visitor sessions, session status, and agent assignment.
   - `chat_messages`: Records chronological conversation exchanges.
   - `voice_calls`: Logs inbound call metadata, transcripts, and call durations.
6. Once provisioned, a **Chat** link appears under the communication section of your dashboard sidebar (accessible at `/dashboard/chat`).

For general catalog navigation, review [Install an App](/docs/apps/install-app).

```text
[App Catalog: Chat Agent]
  ├── Status: Not Installed
  ├── Target: Active Profile Database
  ├── Action: Click "Install"
  │     ├── Executes CREATE TABLE chat_sessions
  │     ├── Executes CREATE TABLE chat_messages
  │     └── Executes CREATE TABLE voice_calls
  └── Result: Installed (Chat route ready at /dashboard/chat)
```

## Verifying Installation

To confirm that the app is operational:

1. Click **Chat** in the left sidebar menu.
2. The Chat dashboard loads, displaying the conversation inbox and call history tabs.
3. You can now configure widget settings, connect telephony keys, or review incoming customer messages.

Read [How Database Setup and Updates Work](/docs/settings-account/how-database-setup-updates-work) for technical details on how application schemas are maintained.

## Related Documentation

- [What Is Chat Agent](/docs/chat-agent/what-is-chat-agent): Overview of chat sessions, AI messaging, and voice call transcripts.
- [Install an App](/docs/apps/install-app): General instructions for installing apps from the catalog.
- [Browse Apps](/docs/apps/browse-apps): Exploring free and premium tools in BusinessKit.
- [How Database Setup and Updates Work](/docs/settings-account/how-database-setup-updates-work): Understanding database provisioning.

## Content / CMS HTML Export

```html
<p><strong>Installing Chat Agent provisions live chat and voice call tables inside your active profile database and adds the Chat console to your sidebar.</strong> The installation runs on demand, executing schema scripts in seconds without restarting the desktop application or interrupting active store operations.</p>

<h2>Installation Prerequisites</h2>

<p>Before installing Chat Agent, ensure that:</p>

<ul>
  <li>You have opened the target business profile in BusinessKit. See <a href="/docs/settings-account/switch-profiles-organizations">Switch Profiles and Organizations</a>.</li>
  <li>Your user account has permission to install applications in the organization.</li>
  <li>Your device has an active internet connection to execute schema updates against your cloud database.</li>
</ul>

<h2>Step-by-Step Installation</h2>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Navigate to the Apps catalog</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Navigate to the <strong>Apps</strong> catalog from the left navigation bar (or visit <code>/apps</code>).</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Use the search bar or browse</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Use the search bar or browse the <strong>Communication &amp; AI</strong> category to find <strong>Chat Agent</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. Click the Chat Agent application card</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click the <strong>Chat Agent</strong> application card to view its feature summary.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Click Install</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Install</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. BusinessKit opens an encrypted pipeline</div>
    <div data-type="step-content" class="tech-step__content">
      <p>BusinessKit opens an encrypted pipeline to execute table definitions:</p>
      <ul>
        <li><code>chat_sessions</code>: Manages visitor sessions, session status, and agent assignment.</li>
        <li><code>chat_messages</code>: Records chronological conversation exchanges.</li>
        <li><code>voice_calls</code>: Logs inbound call metadata, transcripts, and call durations.</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">6. Once provisioned</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Once provisioned, a <strong>Chat</strong> link appears under the communication section of your dashboard sidebar (accessible at <code>/dashboard/chat</code>).</p>
    </div>
  </div>
</div>

<p>For general catalog navigation, review <a href="/docs/apps/install-app">Install an App</a>.</p>

<pre><code class="language-plaintext">[App Catalog: Chat Agent]
  ├── Status: Not Installed
  ├── Target: Active Profile Database
  ├── Action: Click &quot;Install&quot;
  │     ├── Executes CREATE TABLE chat_sessions
  │     ├── Executes CREATE TABLE chat_messages
  │     └── Executes CREATE TABLE voice_calls
  └── Result: Installed (Chat route ready at /dashboard/chat)</code></pre>

<h2>Verifying Installation</h2>

<p>To confirm that the app is operational:</p>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Click Chat in the left sidebar</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Chat</strong> in the left sidebar menu.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. The Chat dashboard loads</div>
    <div data-type="step-content" class="tech-step__content">
      <p>The Chat dashboard loads, displaying the conversation inbox and call history tabs.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. You can now configure widget settings</div>
    <div data-type="step-content" class="tech-step__content">
      <p>You can now configure widget settings, connect telephony keys, or review incoming customer messages.</p>
    </div>
  </div>
</div>

<p>Read <a href="/docs/settings-account/how-database-setup-updates-work">How Database Setup and Updates Work</a> for technical details on how application schemas are maintained.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Does installing Chat Agent provision database tables automatically?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. Clicking Install provisions chat_sessions, chat_messages, and voice_calls tables directly inside your active profile database.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I install Chat Agent on multiple business profiles?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. You can install Chat Agent separately on each profile, keeping support channels and conversation logs isolated across business ventures.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What happens if I uninstall Chat Agent later?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Uninstalling removes the app shortcut from your dashboard sidebar while preserving historical conversation and voice records in your profile database.</p>
    </div>
  </div>
</div>
```

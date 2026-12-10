---
title: "Switch Models"
subtitle: "Configure Agent Reasoning Effort and Intelligence Models"
seo_title: "Agents: Switching AI Models and Reasoning Effort Levels"
slug: switch-cli-agent-model-effort
description: "Configure CLI coding agent models, toggle extended thinking tokens, and adjust low, medium, or high reasoning effort in BusinessKit desktop environments."
app: agents
collection: "Local CLI Agents"
type: recipe
order: 6
created: 2026-10-23
updated: 2026-11-21
status: publish
verified_from:
  - docs/ARCHITECTURE.md
  - src-tauri/src/commands/agents/cli.rs
related:
  - agents/run-local-cli-agents
  - agents/hosted-cli-terminal-modes-compared
  - agents/resume-cli-session
  - agents/track-agent-usage-cost
faq:
  - q: "Where does BusinessKit read the active CLI agent settings from?"
  - a: "Settings are read directly from local CLI config files, such as ~/.gemini/antigravity-cli/settings.json or ~/.claude/settings.json."
  - q: "What does the reasoning effort setting control?"
  - a: "Reasoning effort controls how many thinking tokens an agent spends analyzing complex code structures before generating responses and tool calls."
  - q: "Can I use different effort levels for different tasks?"
  - a: "Yes. You can select low effort for quick questions and syntax corrections, or switch to high effort for multi-file refactoring and bug investigation."
---

**You can adjust your CLI agent's underlying AI model and reasoning effort directly from the Agent Hub header or via local settings files.** BusinessKit inspects your local CLI configuration files in real time, detecting whether thinking is enabled and whether the agent runs with low, medium, or high reasoning intensity.

## Model and Effort Parameters

When running Antigravity (`agy`), Claude Code, or Codex, BusinessKit extracts current execution parameters:

| Configuration Field | Supported Values | Impact on Execution |
| --- | --- | --- |
| **Active Model** | Gemini 3.7 Flash, Claude 3.7 Sonnet, GPT-4o | Base capability, context window size, and speed |
| **Reasoning Effort** | `low`, `medium`, `high` | Determines token budget allocated for deep thinking |
| **Thinking State** | `true`, `false` | Toggles whether internal chain-of-thought tokens are emitted |
| **Source Config** | `~/.gemini/antigravity-cli/settings.json` | Local file location where settings reside |

```text
Antigravity Settings Inspector (~/.gemini/antigravity-cli/settings.json)
  ├── "model": "gemini-3.7-flash (high)"
  │     ├── Provider: Antigravity
  │     ├── Base Model: Gemini 3.7 Flash
  │     └── Effort Level: High (Extended Thinking Enabled)
  └── BusinessKit Agent Status Indicator:
        [AGY: Gemini 3.7 Flash · High Effort · Thinking ON]
```

## How to Switch Models and Effort

### Method 1: Using the Agent Hub Toolbar

1. Open the [Agent Hub](/docs/agents/open-agent-hub) and select **CLI Mode**.
2. Click the **Model & Effort** badge located beside the engine selector in the top toolbar.
3. In the dropdown menu, select your preferred model tier.
4. Choose the reasoning effort level:
   - **Low Effort**: Fast responses for simple edits, single-line bug fixes, and file lookups.
   - **Medium Effort**: Balanced analysis for component building and feature implementations.
   - **High Effort**: Maximum thinking depth for architectural refactoring and elusive bugs.
5. Click **Apply Settings**. BusinessKit updates your local configuration immediately.

### Method 2: Editing Local Settings Files Directly

You can also customize settings by modifying your configuration file:

```json
{
  "model": "gemini-3.7-flash",
  "thinking": true,
  "effort": "high"
}
```

BusinessKit watches configuration files and updates the active status indicator without requiring an application restart.

## Cost and Token Tracking

Higher effort levels consume more reasoning tokens, increasing execution costs. You can monitor token expenditures across models in [Track Agent Usage and Cost](/docs/agents/track-agent-usage-cost).

## Related Documentation

- [Run Local CLI Agents](/docs/agents/run-local-cli-agents): Spawning local CLI subprocesses.
- [Resume a CLI Session](/docs/agents/resume-cli-session): Keeping context across terminal turns.
- [Track Agent Usage and Cost](/docs/agents/track-agent-usage-cost): Monitoring token and financial metrics.
- [Where Agent Files Go](/docs/agents/where-agent-files-go): Locating generated files and workspaces.

## Content / CMS HTML Export

```html
<p><strong>You can adjust your CLI agent's underlying AI model and reasoning effort directly from the Agent Hub header or via local settings files.</strong> BusinessKit inspects your local CLI configuration files in real time, detecting whether thinking is enabled and whether the agent runs with low, medium, or high reasoning intensity.</p>

<h2>Model and Effort Parameters</h2>

<p>When running Antigravity (<code>agy</code>), Claude Code, or Codex, BusinessKit extracts current execution parameters:</p>

<table>
  <thead>
    <tr>
      <th>Configuration Field</th>
      <th>Supported Values</th>
      <th>Impact on Execution</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Active Model</strong></td>
      <td>Gemini 3.7 Flash, Claude 3.7 Sonnet, GPT-4o</td>
      <td>Base capability, context window size, and speed</td>
    </tr>
    <tr>
      <td><strong>Reasoning Effort</strong></td>
      <td><code>low</code>, <code>medium</code>, <code>high</code></td>
      <td>Determines token budget allocated for deep thinking</td>
    </tr>
    <tr>
      <td><strong>Thinking State</strong></td>
      <td><code>true</code>, <code>false</code></td>
      <td>Toggles whether internal chain-of-thought tokens are emitted</td>
    </tr>
    <tr>
      <td><strong>Source Config</strong></td>
      <td><code>~/.gemini/antigravity-cli/settings.json</code></td>
      <td>Local file location where settings reside</td>
    </tr>
  </tbody>
</table>

<pre><code class="language-plaintext">Antigravity Settings Inspector (~/.gemini/antigravity-cli/settings.json)
  ├── &quot;model&quot;: &quot;gemini-3.7-flash (high)&quot;
  │     ├── Provider: Antigravity
  │     ├── Base Model: Gemini 3.7 Flash
  │     └── Effort Level: High (Extended Thinking Enabled)
  └── BusinessKit Agent Status Indicator:
        [AGY: Gemini 3.7 Flash · High Effort · Thinking ON]</code></pre>

<h2>How to Switch Models and Effort</h2>

<h3>Method 1: Using the Agent Hub Toolbar</h3>

<div data-type="steps" class="tech-steps">
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">1. Open the Agent Hub and select</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Open the <a href="/docs/agents/open-agent-hub">Agent Hub</a> and select <strong>CLI Mode</strong>.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">2. Click the Model &amp; Effort badge</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click the <strong>Model &amp; Effort</strong> badge located beside the engine selector in the top toolbar.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">3. In the dropdown menu</div>
    <div data-type="step-content" class="tech-step__content">
      <p>In the dropdown menu, select your preferred model tier.</p>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">4. Choose the reasoning effort level</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Choose the reasoning effort level:</p>
      <ul>
        <li><strong>Low Effort</strong>: Fast responses for simple edits, single-line bug fixes, and file lookups.</li>
        <li><strong>Medium Effort</strong>: Balanced analysis for component building and feature implementations.</li>
        <li><strong>High Effort</strong>: Maximum thinking depth for architectural refactoring and elusive bugs.</li>
      </ul>
    </div>
  </div>
  <div data-type="step-item" class="tech-step">
    <div data-type="step-title" class="tech-step__title">5. Click Apply Settings</div>
    <div data-type="step-content" class="tech-step__content">
      <p>Click <strong>Apply Settings</strong>. BusinessKit updates your local configuration immediately.</p>
    </div>
  </div>
</div>

<h3>Method 2: Editing Local Settings Files Directly</h3>

<p>You can also customize settings by modifying your configuration file:</p>

<pre><code class="language-json">{
  &quot;model&quot;: &quot;gemini-3.7-flash&quot;,
  &quot;thinking&quot;: true,
  &quot;effort&quot;: &quot;high&quot;
}</code></pre>

<p>BusinessKit watches configuration files and updates the active status indicator without requiring an application restart.</p>

<h2>Cost and Token Tracking</h2>

<p>Higher effort levels consume more reasoning tokens, increasing execution costs. You can monitor token expenditures across models in <a href="/docs/agents/track-agent-usage-cost">Track Agent Usage and Cost</a>.</p>

<h2>Frequently Asked Questions</h2>

<div data-type="accordion-group" class="tech-accordion">
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Where does BusinessKit read the active CLI agent settings from?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Settings are read directly from local CLI config files, such as ~/.gemini/antigravity-cli/settings.json or ~/.claude/settings.json.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">What does the reasoning effort setting control?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Reasoning effort controls how many thinking tokens an agent spends analyzing complex code structures before generating responses and tool calls.</p>
    </div>
  </div>
  <div data-type="accordion-item" class="tech-accordion__item" data-open="false">
    <div data-type="accordion-title" class="tech-accordion__summary">Can I use different effort levels for different tasks?</div>
    <div data-type="accordion-content" class="tech-accordion__content">
      <p>Yes. You can select low effort for quick questions and syntax corrections, or switch to high effort for multi-file refactoring and bug investigation.</p>
    </div>
  </div>
</div>
```

// src/components/pagex/superconsole/SuperConsoleRight.tsx
// ============================================================================
// SuperConsole Theme - Right Layout Section Component (Terminal / Image on Right)
//
// Interactive workspace section featuring:
// 1. Eyebrow badge with glowing status dot.
// 2. High-impact heading with multi-line <br> support (Kansas 2.75rem - 3.25rem) & subtitle.
// 3. Stat counters on top right (customizable / editable).
// 4. Desktop Layout: Accordion on the LEFT (40%), Image/Terminal on the RIGHT (60%).
// 5. Terminal window rendering live commands, field badges, and connection outputs.
// 6. Full visual builder tooltip & inline editing support (page-section-guide).
// ============================================================================

import {
  component$,
  useSignal,
  useStylesScoped$,
} from "@builder.io/qwik";

export interface SuperConsoleRightProps {
  data: any;
  order: number;
  previewMode?: boolean;
  editable?: boolean;
  onUpdate$?: any;
}

export const SuperConsoleRightDefaultStats = [
  {
    value: "24/7",
    label: "Always-on",
    description: "Unattended runs<br />on your local<br />scheduler.",
  },
  {
    value: "0 leak",
    label: "Isolated scope",
    description: "Scoped memory<br />and per-project<br />credentials.",
  },
];

export const SuperConsoleRightDefaultTabs = [
  {
    id: "isolation",
    title: "Project Isolation",
    subtitle:
      "Credentials scoped per project, encrypted individually, and resolved at runtime.\nThe executor enforces strict isolation before any API calls.",
    breadcrumb: "workspace — connectors",
    code: [
      { type: "muted", text: "Agent \"release-bot\" starting in project: client-acme\n" },
      { type: "text", text: "Resolving connectors: project → org → account..." },
      { type: "field", key: "  github", typeStr: "●  project scope", req: "loaded" },
      { type: "field", key: "  stripe", typeStr: "●  project scope", req: "loaded" },
      { type: "field", key: "  slack", typeStr: "●  org fallback", req: "loaded" },
      {
        type: "field",
        key: "  supabase",
        typeStr: "✕  project: client-nova",
        req: "blocked",
        reqColor: "#EF4444",
      },
      { type: "text", text: "\nSession token scoped to client-acme · TTL 30d" },
      { type: "text", text: "0 credentials shared across projects" },
    ],
  },
  {
    id: "scheduled",
    title: "Scheduled Runs",
    subtitle:
      "Cron, manual, API, or GitHub push — all four funnel through one executor.\nMissed a run during sleep? It fires on the next wake.",
    breadcrumb: "workspace — scheduler",
    code: [
      { type: "muted", text: "Tick loop: 30s interval · 14 jobs checked\n" },
      { type: "field", key: "  nightly-qa", typeStr: "cron 0 2 ** *", req: "due → launching" },
      { type: "field", key: "  weekly-digest", typeStr: "github push/main", req: "triggered → launching" },
      { type: "field", key: "  invoice-sync", typeStr: "cron 0 9* * 1", req: "missed during sleep → running" },
      { type: "text", text: "\n3 runs completed → Inbox · awaiting approval" },
    ],
  },
  {
    id: "cli",
    title: "Any CLI, Any Model",
    subtitle:
      "Claude Code, Droid, Codex, Antigravity, or native chat against any provider.\nOne unified scheduler and inbox, your choice of harness.",
    breadcrumb: "workspace — tasks",
    code: [
      { type: "muted", text: "Task runner — 4 active jobs\n" },
      { type: "field", key: "  fix-flaky-tests", typeStr: "harness: droid exec", req: "running" },
      { type: "field", key: "  update-changelog", typeStr: "harness: claude -p", req: "queued" },
      { type: "field", key: "  triage-issues", typeStr: "harness: chat/sonnet-4-6", req: "running" },
      { type: "field", key: "  nightly-scan", typeStr: "harness: codex exec", req: "scheduled" },
      { type: "text", text: "\n1 scheduler · 1 inbox · 4 harnesses" },
    ],
  },
  {
    id: "approve",
    title: "Approval Inbox",
    subtitle:
      "Every run lands in the Inbox first. Approve, reject, or auto-publish.\nUse the same approve / reject keyboard directly from Telegram.",
    breadcrumb: "workspace — inbox",
    code: [
      { type: "text", text: "New item: release-bot · 3 files changed · 1 PR opened" },
      { type: "muted", text: "Routed → Telegram: #client-acme-topic\n" },
      { type: "text", text: "  [✅ Approve]  [❌ Reject]   sent · awaiting response\n" },
      { type: "text", text: "  Approved via Telegram by @founder · 00:14 response time" },
      { type: "text", text: "  PR merged · job marked complete" },
    ],
  },
  {
    id: "memory",
    title: "Self-Learning Memory",
    subtitle:
      "Every session writes back to memory/patterns.md automatically on exit.\nThe router reads it before the next run. Mistakes never repeat.",
    breadcrumb: "workspace — memory",
    code: [
      { type: "muted", text: "Router reading memory/patterns.md before dispatch...\n" },
      { type: "field", key: "  Match:", typeStr: "\"tests fail when run before migration\"", req: "(3 hits)" },
      { type: "field", key: "  Match:", typeStr: "\"always lint before PR open\"", req: "(1 hit)" },
      { type: "text", text: "\nAdjusted plan: migration → lint → tests → PR" },
      { type: "muted", text: "Session complete → writing update to memory/patterns.md" },
      { type: "muted", text: "Next run in client-acme starts with this context loaded" },
    ],
  },
  {
    id: "usage",
    title: "Usage Monitoring",
    subtitle:
      "Every run records exact tokens, selected model, and actual cost.\nRollups go from project to org to account. No more surprise bills.",
    breadcrumb: "workspace — usage",
    code: [
      { type: "text", text: "Session recorded: cli:droid · project: client-acme\n" },
      { type: "field", key: "  tokens_prompt", typeStr: "12,400", req: "" },
      { type: "field", key: "  tokens_completion", typeStr: "3,180", req: "" },
      { type: "field", key: "  cost_usd", typeStr: "$0.41", req: "(OpenRouter live pricing)" },
      { type: "text", text: "\nRolling up: client-acme → org → account" },
      { type: "muted", text: "Week total: $186.20 · 9 projects · top: nightly-qa ($54.10)" },
    ],
  },
];

export const SuperConsoleRightSchema = [
  { name: "badgeText", label: "Eyebrow Badge Text", type: "text" },
  { name: "badgeDotColor", label: "Badge Dot Color", type: "text" },
  { name: "title", label: "Section Title", type: "textarea" },
  { name: "titleColor", label: "Title Color", type: "text" },
  { name: "subtitle", label: "Subtitle Description", type: "textarea" },
  { name: "subtitleColor", label: "Subtitle Color", type: "text" },
  {
    name: "stats",
    label: "Key Stats (Top Right)",
    type: "array",
    fields: [
      { name: "value", label: "Stat Value (e.g. 24/7)", type: "text" },
      { name: "label", label: "Stat Label (e.g. Always-on)", type: "text" },
      { name: "description", label: "Stat Description", type: "textarea" },
    ],
  },
  { name: "overviewTitle", label: "Overview Box Title", type: "text" },
  {
    name: "overviewIcon",
    label: "Overview Box Icon",
    type: "select",
    options: [
      "inbox",
      "layers",
      "terminal",
      "shield",
      "cpu",
      "clock",
      "chart",
      "lock",
      "zap",
      "folder",
      "code",
      "activity",
    ],
  },
  { name: "overviewSubtitle", label: "Overview Box Subtitle", type: "textarea" },
  { name: "terminalBgImage", label: "Right Terminal Background Image URL", type: "text" },
  { name: "bgColor", label: "Section Background", type: "text" },
  {
    name: "tabs",
    label: "Workspace Tabs",
    type: "array",
    fields: [
      { name: "title", label: "Tab Title", type: "text" },
      { name: "subtitle", label: "Tab Subtitle", type: "textarea" },
      { name: "breadcrumb", label: "Terminal Breadcrumb", type: "text" },
      { name: "code", label: "Terminal Output (one line per row)", type: "textarea" },
    ],
  },
];

export const SuperConsoleRightDefaultData = {
  badgeText: "WORKSPACE",
  badgeDotColor: "#3B82F6",
  title: "Your agents run 24/7.",
  titleColor: "#FAFAF7",
  subtitle:
    "Every project gets its own credentials, memory, and schedule.<br />Every use case below runs isolated, unattended, and logged.",
  subtitleColor: "#8C8C8C",
  stats: SuperConsoleRightDefaultStats,
  overviewTitle: "One workspace",
  overviewIcon: "inbox",
  overviewSubtitle:
    "Credentials, schedule, inbox, memory — all scoped per project.<br />Every agent runs inside the project it was given. Nothing more.",
  terminalBgImage:
    "https://cdn.prod.website-files.com/5b964cdb39ac8923aa9f2207/6a47c2bc0041eeacce96c56d_superconsole-1.avif",
  bgColor: "#141413",
  tabs: SuperConsoleRightDefaultTabs,
};

// Aliases for backwards compatibility
export const SuperConsoleWorkspaceSectionSchema = SuperConsoleRightSchema;
export const SuperConsoleWorkspaceSectionDefaultData = SuperConsoleRightDefaultData;
export const SuperConsoleWorkspaceDefaultTabs = SuperConsoleRightDefaultTabs;

const renderFormattedText = (text: string) => {
  if (!text) return null;
  const cleaned =
    typeof text === "string"
      ? text
          .replace(/<!--[\s\S]*?-->/g, "")
          .replace(/<br\s*\/?[^>]*>/gi, "<br>")
          .replace(/\r\n|\r|\n/g, "<br>")
          .replace(/<\/?(?:span|div|p)[^>]*>/gi, "")
          .replace(/<(?!\/?br\b)[^>]*>/gi, "")
          .trim()
      : text;
  if (typeof cleaned === "string" && /<br\s*\/?>/i.test(cleaned)) {
    const parts = cleaned.split(/<br\s*\/?>/i);
    return (
      <>
        {parts.map((part, index) => (
          <>
            {part}
            {index < parts.length - 1 && <br />}
          </>
        ))}
      </>
    );
  }
  return cleaned;
};

const renderIcon = (icon?: string) => {
  const iconKey = (icon || "inbox").toLowerCase();
  switch (iconKey) {
    case "layers":
    case "workspace":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9C9A92" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polygon points="12 2 2 7 12 12 22 7 12 2" />
          <polyline points="2 17 12 22 22 17" />
          <polyline points="2 12 12 17 22 12" />
        </svg>
      );
    case "terminal":
    case "cli":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9C9A92" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="4 17 10 11 4 5" />
          <line x1="12" y1="19" x2="20" y2="19" />
        </svg>
      );
    case "shield":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9C9A92" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
    case "cpu":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9C9A92" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <rect x="9" y="9" width="6" height="6" />
          <line x1="9" y1="1" x2="9" y2="4" />
          <line x1="15" y1="1" x2="15" y2="4" />
          <line x1="9" y1="20" x2="9" y2="23" />
          <line x1="15" y1="20" x2="15" y2="23" />
          <line x1="20" y1="9" x2="23" y2="9" />
          <line x1="20" y1="15" x2="23" y2="15" />
          <line x1="1" y1="9" x2="4" y2="9" />
          <line x1="1" y1="15" x2="4" y2="15" />
        </svg>
      );
    case "clock":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9C9A92" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      );
    case "chart":
    case "bar-chart":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9C9A92" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
        </svg>
      );
    case "lock":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9C9A92" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
      );
    case "zap":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9C9A92" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
      );
    case "folder":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9C9A92" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
        </svg>
      );
    case "code":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9C9A92" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="16 18 22 12 16 6" />
          <polyline points="8 6 2 12 8 18" />
        </svg>
      );
    case "activity":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9C9A92" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
        </svg>
      );
    case "inbox":
    case "mail":
    default:
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9C9A92" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="M22 7l-10 7L2 7" />
        </svg>
      );
  }
};

export const SuperConsoleRight = component$<SuperConsoleRightProps>(
  ({ data, editable = false }) => {
    useStylesScoped$(`
      .sc-right-section {
        position: relative;
        padding: 5.5rem 4rem;
        background: var(--sc-right-bg, #141413);
        color: #FAFAF7;
        font-family: inherit;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      }

      @media (min-width: 641px) and (max-width: 1024px) {
        .sc-right-section {
          padding: 5.5rem 2rem;
        }
      }

      @media (max-width: 640px) {
        .sc-right-section {
          padding: 4rem 1rem;
        }
      }

      :global([data-device-mode="tablet"]) .sc-right-section {
        padding-left: 2rem !important;
        padding-right: 2rem !important;
      }

      :global([data-device-mode="mobile"]) .sc-right-section {
        padding-left: 1rem !important;
        padding-right: 1rem !important;
      }

      .sc-right-container {
        max-width: 1300px;
        margin: 0 auto;
      }

      .sc-right-top-block {
        display: flex;
        flex-direction: column;
        gap: 2.5rem;
        margin-bottom: 3.5rem;
      }

      @media (min-width: 960px) {
        .sc-right-top-block {
          flex-direction: row;
          align-items: flex-end;
          justify-content: space-between;
        }
      }

      .sc-right-heading-col {
        flex: 1;
        max-width: 55%;
      }

      @media (max-width: 959px) {
        .sc-right-heading-col {
          max-width: 100%;
        }
      }

      .sc-right-badge {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.75rem;
        font-weight: 600;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: #71717A;
        margin-bottom: 1.5rem;
      }

      .sc-right-dot {
        width: 0.5rem;
        height: 0.5rem;
        border-radius: 9999px;
      }

      .sc-right-title {
        font-family: 'Kansas', serif, system-ui;
        font-size: 3rem;
        font-weight: 400;
        line-height: 1.05;
        letter-spacing: -0.025em;
        margin: 0 0 1.5rem;
        white-space: pre-line;
      }

      .sc-right-desc {
        font-size: 1rem;
        line-height: 1.6;
        color: #8C8C8C;
        max-width: 32rem;
        margin: 0;
        white-space: pre-line;
      }

      .sc-right-stats-col {
        display: flex;
        flex-wrap: wrap;
        gap: 2rem;
        justify-content: flex-start;
      }

      @media (min-width: 960px) {
        .sc-right-stats-col {
          justify-content: flex-end;
          text-align: right;
          gap: 3rem;
          padding-bottom: 0.5rem;
        }
      }

      .sc-right-stat-card {
        min-width: 140px;
      }

      .sc-right-stat-val {
        font-family: 'Kansas', serif, system-ui;
        font-size: 1.75rem;
        font-weight: 600;
        color: #FAFAF7;
        margin-bottom: 0.5rem;
        line-height: 1;
        letter-spacing: -0.02em;
      }

      .sc-right-stat-label {
        font-size: 0.85rem;
        font-weight: 700;
        color: #EAEAEA;
        margin-bottom: 0.25rem;
      }

      .sc-right-stat-desc {
        font-size: 0.85rem;
        line-height: 1.35;
        color: #8C8C8C;
        margin: 0;
      }

      /* Container card: Accordion on LEFT (40%), Terminal on RIGHT (60%) */
      .sc-right-card {
        display: flex;
        flex-direction: column;
        background: #1c1c1c;
        border-radius: 2rem;
        overflow: hidden;
        border: 1px solid rgba(255, 255, 255, 0.05);
        box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
      }

      @media (min-width: 860px) {
        .sc-right-card {
          flex-direction: row;
        }
      }

      .sc-right-accordion {
        display: flex;
        flex-direction: column;
        padding: 2rem;
        border-bottom: 1px solid rgba(255, 255, 255, 0.05);
      }

      @media (min-width: 860px) {
        .sc-right-accordion {
          width: 40%;
          padding: 2.5rem;
          border-bottom: none;
          border-right: 1px solid rgba(255, 255, 255, 0.05);
        }
      }

      .sc-right-overview {
        margin-bottom: 1.5rem;
      }

      .sc-right-overview-title {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        font-weight: 700;
        font-size: 15px;
        color: #FAFAF7;
        margin-bottom: 0.5rem;
      }

      .sc-right-overview-desc {
        font-size: 14px;
        line-height: 1.5;
        color: #8C8C8C;
        margin: 0;
        white-space: pre-line;
      }

      .sc-right-divider {
        height: 1px;
        background: rgba(255, 255, 255, 0.05);
        width: 100%;
        margin-bottom: 0.5rem;
      }

      .sc-right-tab-btn {
        width: 100%;
        text-align: left;
        padding: 1rem 0;
        background: transparent;
        border: none;
        cursor: pointer;
        font-size: 15px;
        font-weight: 500;
        color: #8C8C8C;
        display: flex;
        align-items: center;
        transition: color 0.15s ease;
      }

      .sc-right-tab-btn:hover {
        color: #FAFAF7;
      }

      .sc-right-tab-btn.active {
        color: #FAFAF7;
        font-weight: 700;
      }

      .sc-right-tab-content {
        padding: 0 0 1rem;
      }

      .sc-right-tab-sub {
        font-size: 14px;
        line-height: 1.5;
        color: #8C8C8C;
        margin: 0 0 1rem;
        white-space: pre-line;
      }

      .sc-right-progress-track {
        height: 2px;
        background: rgba(255, 255, 255, 0.1);
        border-radius: 9999px;
        overflow: hidden;
        width: 100%;
      }

      .sc-right-progress-bar {
        height: 100%;
        width: 33.333%;
        background: rgba(255, 255, 255, 0.4);
        border-radius: 9999px;
      }

      /* Right Terminal Pane */
      .sc-right-terminal-pane {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 2rem 1.5rem;
        background: linear-gradient(135deg, #1b2a3a 0%, #09090b 100%);
        min-height: 480px;
        overflow: hidden;
      }

      @media (min-width: 860px) {
        .sc-right-terminal-pane {
          width: 60%;
          padding: 3rem 2.5rem;
        }
      }

      .sc-right-bg-overlay {
        position: absolute;
        inset: 0;
        background-size: cover;
        background-position: center;
        pointer-events: none;
      }

      .sc-right-terminal-window {
        position: relative;
        z-index: 10;
        width: 100%;
        max-width: 600px;
        background: #0F0F0F;
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 0.875rem;
        overflow: hidden;
        box-shadow: none;
      }

      .sc-right-term-header {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.75rem 1rem;
        background: #0F0F0F;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      }

      .sc-right-term-dots {
        display: flex;
        gap: 0.375rem;
      }

      .sc-right-dot-btn {
        width: 0.625rem;
        height: 0.625rem;
        border-radius: 9999px;
        background: #303030;
      }

      .sc-right-term-breadcrumb {
        margin-left: 0.5rem;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.75rem;
        color: #4F4F4F;
        letter-spacing: 0.05em;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .sc-right-term-body {
        padding: 1.5rem 1.5rem;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.825rem;
        line-height: 1.6;
        color: #C5C5C5;
        max-height: 520px;
        overflow-y: auto;
      }

      .sc-right-cmd-row {
        margin-bottom: 0.75rem;
        display: flex;
        align-items: baseline;
      }
      .sc-right-cmd-prompt {
        color: #6b6b6b;
        margin-right: 0.5rem;
      }
      .sc-right-cmd-text {
        color: #EAEAEA;
        font-weight: 500;
        white-space: pre-wrap;
      }

      .sc-right-field-row {
        display: flex;
        gap: 0.5rem;
        margin-bottom: 0.375rem;
        font-size: 0.825rem;
      }
      .sc-right-field-key {
        color: #71717A;
      }
      .sc-right-field-type {
        color: #8C8C8C;
        margin-left: 0.5rem;
      }
      .sc-right-field-req {
        color: #EAEAEA;
        margin-left: 0.5rem;
      }

      .sc-right-muted-row {
        margin-bottom: 0.375rem;
        color: #71717A;
      }

      .sc-right-text-row {
        margin-bottom: 0.375rem;
        color: #C5C5C5;
        white-space: pre-wrap;
      }
    `);

    const activeTab = useSignal(0);

    const stats = (
      Array.isArray(data?.stats) && data.stats.length > 0
        ? data.stats
        : SuperConsoleRightDefaultStats
    ) as typeof SuperConsoleRightDefaultStats;

    const tabs = (
      Array.isArray(data?.tabs) && data.tabs.length > 0
        ? data.tabs
        : SuperConsoleRightDefaultTabs
    ) as typeof SuperConsoleRightDefaultTabs;

    const currentTab = tabs[activeTab.value] || tabs[0];

    return (
      <section
        class="sc-right-section"
        style={{
          "--sc-right-bg": data.bgColor || "#141413",
        }}
        data-field="bgColor"
        data-element-type="box"
        data-default-bg="#141413"
      >
        <div class="sc-right-container">
          {/* Header */}
          <div class="sc-right-top-block">
            <div class="sc-right-heading-col">
              <div class="sc-right-badge">
                <span
                  class="sc-right-dot"
                  style={{ background: data.badgeDotColor || "#3B82F6" }}
                  data-field="badgeDotColor"
                  data-color-field="badgeDotColor"
                  data-current-color={data.badgeDotColor || "#3B82F6"}
                  data-element-type="color"
                />
                <span
                  data-field="badgeText"
                  data-default-color="#71717A"
                  contentEditable={editable ? "true" : undefined}
                  style={{ color: "#71717A", cursor: editable ? "text" : "default" }}
                >
                  {data.badgeText || "WORKSPACE"}
                </span>
              </div>

              <h2
                class="sc-right-title"
                data-field="title"
                data-default-color="#FAFAF7"
                contentEditable={editable ? "true" : undefined}
                style={{
                  color: data.titleColor || "#FAFAF7",
                  cursor: editable ? "text" : "default",
                }}
              >
                {renderFormattedText(data.title || "Your agents run 24/7.")}
              </h2>

              <p
                class="sc-right-desc"
                data-field="subtitle"
                data-default-color="#8C8C8C"
                contentEditable={editable ? "true" : undefined}
                style={{
                  color: data.subtitleColor || "#8C8C8C",
                  cursor: editable ? "text" : "default",
                }}
              >
                {renderFormattedText(
                  data.subtitle ||
                    "Every project gets its own credentials, memory, and schedule.<br />Every use case below runs isolated, unattended, and logged."
                )}
              </p>
            </div>

            {/* Right Stats */}
            <div class="sc-right-stats-col">
              {stats.map((st: any, sIdx: number) => (
                <div key={sIdx} class="sc-right-stat-card">
                  <div
                    class="sc-right-stat-val"
                    data-field={`stats.${sIdx}.value`}
                    data-default-color="#FAFAF7"
                    contentEditable={editable ? "true" : undefined}
                    style={{ cursor: editable ? "text" : "default" }}
                  >
                    {st.value}
                  </div>
                  <div
                    class="sc-right-stat-label"
                    data-field={`stats.${sIdx}.label`}
                    data-default-color="#EAEAEA"
                    contentEditable={editable ? "true" : undefined}
                    style={{ cursor: editable ? "text" : "default" }}
                  >
                    {st.label}
                  </div>
                  <div
                    class="sc-right-stat-desc"
                    data-field={`stats.${sIdx}.description`}
                    data-default-color="#8C8C8C"
                    contentEditable={editable ? "true" : undefined}
                    style={{ cursor: editable ? "text" : "default" }}
                  >
                    {renderFormattedText(st.description)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Container Card (Accordion on LEFT, Terminal on RIGHT) */}
          <div class="sc-right-card">
            {/* Left Menu / Accordion */}
            <div class="sc-right-accordion">
              {/* Static Overview */}
              <div class="sc-right-overview">
                <div class="sc-right-overview-title">
                  {renderIcon(data.overviewIcon)}
                  <span
                    data-field="overviewTitle"
                    data-default-color="#FAFAF7"
                    contentEditable={editable ? "true" : undefined}
                    style={{ cursor: editable ? "text" : "default" }}
                  >
                    {data.overviewTitle || "One workspace"}
                  </span>
                </div>
                <p
                  class="sc-right-overview-desc"
                  data-field="overviewSubtitle"
                  data-default-color="#8C8C8C"
                  contentEditable={editable ? "true" : undefined}
                  style={{ cursor: editable ? "text" : "default" }}
                >
                  {renderFormattedText(
                    data.overviewSubtitle ||
                      "Credentials, schedule, inbox, memory — all scoped per project.<br />Every agent runs inside the project it was given. Nothing more."
                  )}
                </p>
              </div>

              <div class="sc-right-divider" />

              {/* Accordion Tabs */}
              {tabs.map((tab: any, idx: number) => {
                const isActive = activeTab.value === idx;
                const isLast = idx === tabs.length - 1;
                return (
                  <div key={tab.id || idx}>
                    <button
                      type="button"
                      onClick$={() => (activeTab.value = idx)}
                      class={`sc-right-tab-btn ${isActive ? "active" : ""}`}
                    >
                      <span
                        data-field={`tabs.${idx}.title`}
                        data-default-color="#FAFAF7"
                        contentEditable={editable ? "true" : undefined}
                        style={{ cursor: editable ? "text" : "pointer" }}
                      >
                        {tab.title}
                      </span>
                    </button>

                    {isActive && (
                      <div class="sc-right-tab-content">
                        {tab.subtitle && (
                          <p
                            class="sc-right-tab-sub"
                            data-field={`tabs.${activeTab.value}.subtitle`}
                            data-default-color="#8C8C8C"
                            contentEditable={editable ? "true" : undefined}
                            style={{ cursor: editable ? "text" : "default" }}
                          >
                            {tab.subtitle}
                          </p>
                        )}
                        <div class="sc-right-progress-track">
                          <div class="sc-right-progress-bar" />
                        </div>
                      </div>
                    )}

                    {!isActive && !isLast && <div class="sc-right-divider" />}
                  </div>
                );
              })}
            </div>

            {/* Right Terminal Visual */}
            <div class="sc-right-terminal-pane">
              {data.terminalBgImage && (
                <div
                  class="sc-right-bg-overlay"
                  data-field="terminalBgImage"
                  data-element-type="image"
                  style={{
                    backgroundImage: `url(${data.terminalBgImage})`,
                    cursor: editable ? "pointer" : "default",
                    pointerEvents: editable ? "auto" : "none",
                  }}
                />
              )}

              <div class="sc-right-terminal-window">
                {/* Terminal Header */}
                <div class="sc-right-term-header">
                  <div class="sc-right-term-dots">
                    <div class="sc-right-dot-btn" />
                    <div class="sc-right-dot-btn" />
                    <div class="sc-right-dot-btn" />
                  </div>
                  <div
                    class="sc-right-term-breadcrumb"
                    data-field={`tabs.${activeTab.value}.breadcrumb`}
                    data-default-color="#71717A"
                    contentEditable={editable ? "true" : undefined}
                    style={{ cursor: editable ? "text" : "default" }}
                  >
                    {currentTab.breadcrumb || "workspace — tasks"}
                  </div>
                </div>

                {/* Terminal Content */}
                <div class="sc-right-term-body" data-field={`tabs.${activeTab.value}.code`}>
                  {(() => {
                    const tabObj = currentTab as any;
                    const rawCode = tabObj?.code ?? tabObj?.codeText;
                    const lines: any[] = Array.isArray(rawCode)
                      ? rawCode
                      : typeof rawCode === "string"
                      ? rawCode.split("\n")
                      : [];

                    return lines.map((line: any, i: number) => {
                      if (typeof line === "string") {
                        if (line.startsWith("$ ")) {
                          return (
                            <div key={i} class="sc-right-cmd-row">
                              <span class="sc-right-cmd-prompt">$</span>
                              <span class="sc-right-cmd-text">{line.slice(2)}</span>
                            </div>
                          );
                        }
                        return (
                          <div key={i} class="sc-right-text-row">
                            {line}
                          </div>
                        );
                      }
                      if (line && typeof line === "object") {
                        if (line.type === "cmd") {
                          return (
                            <div key={i} class="sc-right-cmd-row">
                              <span class="sc-right-cmd-prompt">$</span>
                              <span class="sc-right-cmd-text">{line.text}</span>
                            </div>
                          );
                        }
                        if (line.type === "field") {
                          return (
                            <div key={i} class="sc-right-field-row">
                              <span class="sc-right-field-key">{line.key}</span>
                              <span class="sc-right-field-type">{line.typeStr}</span>
                              <span
                                class="sc-right-field-req"
                                style={{
                                  color: line.reqColor || "#EAEAEA",
                                }}
                              >
                                {line.req}
                              </span>
                            </div>
                          );
                        }
                        if (line.type === "muted") {
                          return (
                            <div key={i} class="sc-right-muted-row">
                              {line.text}
                            </div>
                          );
                        }
                        return (
                          <div key={i} class="sc-right-text-row">
                            {line.text || JSON.stringify(line)}
                          </div>
                        );
                      }
                      return null;
                    });
                  })()}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }
);

export const SuperConsoleWorkspaceSection = SuperConsoleRight;


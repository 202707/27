// src/components/pagex/superconsole/SuperConsoleLeft.tsx
// ============================================================================
// SuperConsole Theme - Left Layout Section Component (Terminal / Image on Left)
//
// High-security architectural showcase featuring:
// 1. Eyebrow badge with glowing status dot.
// 2. High-impact heading with multi-line <br> support (Kansas 2.75rem - 3.25rem).
// 3. Stat counters on top right (e.g. <30MB Native App, AES-256-GCM Encrypted).
// 4. Desktop Layout: Image/Terminal on the LEFT (60%), Accordion on the RIGHT (40%).
// 5. Terminal window rendering commands, fields, dividers, headers, muted text.
// 6. Full visual builder tooltip & inline editing support (page-section-guide).
// ============================================================================

import {
  component$,
  useSignal,
  useStylesScoped$,
} from "@builder.io/qwik";

export interface SuperConsoleLeftProps {
  data: any;
  order: number;
  previewMode?: boolean;
  editable?: boolean;
  onUpdate$?: any;
}

export const SuperConsoleLeftDefaultStats = [
  {
    value: "<30MB",
    label: "Native app",
    description: "Not Electron.<br />Not a browser tab.<br />Rust + Tauri.<br />Ships fast,<br />stays fast.",
  },
  {
    value: "AES-256-GCM",
    label: "Encrypted at rest",
    description: "Every credential,<br />every LLM key,<br />project-scoped<br />and encrypted<br />individually.",
  },
];

export const SuperConsoleLeftDefaultTabs = [
  {
    id: "encryption",
    title: "AES-256-GCM encrypted credentials per project",
    subtitle:
      "Every connector credential is an encrypted JSON blob.\nProject keys never touch org scope. Blank update keeps existing.",
    breadcrumb: "AES-256-GCM encrypted credentials per project",
    code: [
      { type: "cmd", text: "cat .superconsole/credentials/github.json" },
      { type: "text", text: "{" },
      { type: "text", text: '  "encrypted": "U2FsdGVkX1+Q8Z3...a9BcX=",' },
      { type: "text", text: '  "iv": "83b9c7a2...",' },
      { type: "text", text: '  "tag": "f931d8e4...",' },
      { type: "text", text: '  "cipher": "aes-256-gcm",' },
      { type: "text", text: '  "scope": "project: client-acme"' },
      { type: "text", text: "}" },
      { type: "muted", text: "$ # Decrypts in memory only when injected into PTY" },
    ],
  },
  {
    id: "hierarchy",
    title: "Three-level key hierarchy: project → org → account",
    subtitle:
      "LLM keys and connectors resolve at runtime, most specific wins.\nSet once at org level, override per project when needed.",
    breadcrumb: "Three-level key hierarchy: project → org → account",
    code: [
      { type: "cmd", text: "superconsole auth resolve OPENAI_API_KEY" },
      { type: "muted", text: "[Resolution order]" },
      { type: "text", text: "1. project (.superconsole/env)    -> NOT SET" },
      { type: "text", text: "2. org (acme-corp)                -> FOUND (●●●●sk-7a91)" },
      { type: "text", text: "3. account (local-user)           -> IGNORED\n" },
      { type: "text", text: "✓ Injected OPENAI_API_KEY from Org into process" },
    ],
  },
  {
    id: "hooks",
    title: "Hooks audit every run before it executes",
    subtitle:
      "before-prompt, before-mcp, before-shell fire on every action.\nFull local audit trail. Exportable and never wiped.",
    breadcrumb: "Hooks audit every run before it executes",
    code: [
      { type: "cmd", text: "tail -f ~/.superconsole/logs/audit.log" },
      { type: "text", text: "[2026-07-02T14:30:00Z] [HOOK: before-mcp] github.push_branch" },
      { type: "text", text: "[2026-07-02T14:30:00Z] [ACTION] User approved action" },
      { type: "text", text: "[2026-07-02T14:30:02Z] [HOOK: before-shell] pnpm build" },
      { type: "text", text: "[2026-07-02T14:30:15Z] [ACTION] Command exited with 0" },
      { type: "text", text: "[2026-07-02T14:30:16Z] [HOOK: session-end] updating patterns.md" },
    ],
  },
  {
    id: "workos",
    title: "WorkOS identity, WorkOS security model",
    subtitle:
      "Auth via WorkOS loopback OAuth. Session stored in macOS keychain.\nOrg membership gates every cloud write before it happens.",
    breadcrumb: "WorkOS identity, WorkOS security model",
    code: [
      { type: "cmd", text: "superconsole login" },
      { type: "muted", text: "Starting WorkOS loopback auth..." },
      { type: "text", text: "✓ Authenticated as alex@acme.com" },
      { type: "text", text: "✓ Org: acme-corp (role: admin)" },
      { type: "text", text: "✓ Session secured in macOS Keychain\n" },
      { type: "muted", text: "$ # All cloud sync operations now gated by WorkOS RBAC" },
    ],
  },
  {
    id: "endtoend",
    title: "Encrypted end-to-end, both surfaces.",
    subtitle:
      "Desktop app and web portal share one encryption key derived from WorkOS.\nSame key, same format, zero plaintext on either side.",
    breadcrumb: "Encrypted end-to-end, both surfaces.",
    code: [
      { type: "header", left: "github — OAuth (project scope)", right: "" },
      { type: "divider" },
      { type: "field", key: "Credential", typeStr: "●●●●●●●●e91a", req: "[encrypted]" },
      { type: "field", key: "Scope", typeStr: "project: client-acme", req: "" },
      { type: "field", key: "Resolution", typeStr: "project → org → account", req: "" },
      { type: "field", key: "Injected into", typeStr: "PTY session + MCP tool calls", req: "" },
      { type: "field", key: "Encryption", typeStr: "AES-256-GCM · HKDF-SHA256", req: "" },
      { type: "divider" },
      { type: "muted", text: "● Connector active · 0 other projects can read this" },
    ],
  },
];

export const SuperConsoleLeftSchema = [
  { name: "badgeText", label: "Eyebrow Badge Text", type: "text" },
  { name: "badgeDotColor", label: "Badge Dot Color", type: "text" },
  { name: "title", label: "Section Title", type: "textarea" },
  { name: "titleColor", label: "Title Color", type: "text" },
  {
    name: "stats",
    label: "Key Stats (Top Right)",
    type: "array",
    fields: [
      { name: "value", label: "Stat Value (e.g. <30MB)", type: "text" },
      { name: "label", label: "Stat Label (e.g. Native app)", type: "text" },
      { name: "description", label: "Stat Description", type: "textarea" },
    ],
  },
  { name: "overviewTitle", label: "Overview Box Title", type: "text" },
  {
    name: "overviewIcon",
    label: "Overview Box Icon",
    type: "select",
    options: [
      "shield",
      "lock",
      "terminal",
      "layers",
      "cpu",
      "clock",
      "chart",
      "zap",
      "folder",
      "code",
      "activity",
      "inbox",
    ],
  },
  { name: "overviewSubtitle", label: "Overview Box Subtitle", type: "textarea" },
  { name: "terminalBgImage", label: "Left Terminal Background Image URL", type: "text" },
  { name: "bgColor", label: "Section Background", type: "text" },
  {
    name: "tabs",
    label: "Under The Hood Tabs",
    type: "array",
    fields: [
      { name: "title", label: "Tab Title", type: "text" },
      { name: "subtitle", label: "Tab Subtitle", type: "textarea" },
      { name: "breadcrumb", label: "Terminal Breadcrumb / Header", type: "text" },
      { name: "code", label: "Terminal Output (one line per row)", type: "textarea" },
    ],
  },
];

export const SuperConsoleLeftDefaultData = {
  badgeText: "UNDER THE HOOD",
  badgeDotColor: "#3B82F6",
  title: "Built for teams<br />running agents in parallel.",
  titleColor: "#FAFAF7",
  stats: SuperConsoleLeftDefaultStats,
  overviewTitle: "One secure layer",
  overviewIcon: "shield",
  overviewSubtitle:
    "Credentials encrypted, scoped, and injected at runtime.<br />Nothing shared by accident. Nothing stored in plaintext.",
  terminalBgImage:
    "https://cdn.prod.website-files.com/5b964cdb39ac8923aa9f2207/6a47c2bd96f96fdc8b6bfd74_superconsole-3.avif",
  bgColor: "#141413",
  tabs: SuperConsoleLeftDefaultTabs,
};

// Aliases for backwards compatibility
export const SuperConsoleUnderTheHoodSectionSchema = SuperConsoleLeftSchema;
export const SuperConsoleUnderTheHoodSectionDefaultData = SuperConsoleLeftDefaultData;
export const SuperConsoleUnderTheHoodDefaultStats = SuperConsoleLeftDefaultStats;
export const SuperConsoleUnderTheHoodDefaultTabs = SuperConsoleLeftDefaultTabs;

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
  const iconKey = (icon || "shield").toLowerCase();
  switch (iconKey) {
    case "lock":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9C9A92" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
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
    case "layers":
    case "workspace":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9C9A92" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polygon points="12 2 2 7 12 12 22 7 12 2" />
          <polyline points="2 17 12 22 22 17" />
          <polyline points="2 12 12 17 22 12" />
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
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9C9A92" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="M22 7l-10 7L2 7" />
        </svg>
      );
    case "shield":
    default:
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#9C9A92" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
  }
};

export const SuperConsoleLeft = component$<SuperConsoleLeftProps>(
  ({ data, editable = false }) => {
    useStylesScoped$(`
      .sc-left-section {
        position: relative;
        padding: 5.5rem 4rem;
        background: var(--sc-left-bg, #141413);
        color: #FAFAF7;
        font-family: inherit;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      }

      @media (min-width: 641px) and (max-width: 1024px) {
        .sc-left-section {
          padding: 5.5rem 2rem;
        }
      }

      @media (max-width: 640px) {
        .sc-left-section {
          padding: 4rem 1rem;
        }
      }

      :global([data-device-mode="tablet"]) .sc-left-section {
        padding-left: 2rem !important;
        padding-right: 2rem !important;
      }

      :global([data-device-mode="mobile"]) .sc-left-section {
        padding-left: 1rem !important;
        padding-right: 1rem !important;
      }

      .sc-left-container {
        max-width: 1300px;
        margin: 0 auto;
      }

      .sc-left-top-block {
        display: flex;
        flex-direction: column;
        gap: 2.5rem;
        margin-bottom: 3.5rem;
      }

      @media (min-width: 960px) {
        .sc-left-top-block {
          flex-direction: row;
          align-items: flex-end;
          justify-content: space-between;
        }
      }

      .sc-left-heading-col {
        flex: 1;
        max-width: 55%;
      }

      @media (max-width: 959px) {
        .sc-left-heading-col {
          max-width: 100%;
        }
      }

      .sc-left-badge {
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

      .sc-left-dot {
        width: 0.5rem;
        height: 0.5rem;
        border-radius: 9999px;
      }

      .sc-left-title {
        font-family: 'Kansas', serif, system-ui;
        font-size: 3rem;
        font-weight: 400;
        line-height: 1.05;
        letter-spacing: -0.025em;
        margin: 0;
        white-space: pre-line;
      }

      .sc-left-stats-col {
        display: flex;
        flex-wrap: wrap;
        gap: 2rem;
        justify-content: flex-start;
      }

      @media (min-width: 960px) {
        .sc-left-stats-col {
          justify-content: flex-end;
          text-align: right;
          gap: 3rem;
          padding-bottom: 0.5rem;
        }
      }

      .sc-left-stat-card {
        min-width: 140px;
      }

      .sc-left-stat-val {
        font-family: 'Kansas', serif, system-ui;
        font-size: 1.75rem;
        font-weight: 600;
        color: #FAFAF7;
        margin-bottom: 0.5rem;
        line-height: 1;
        letter-spacing: -0.02em;
      }

      .sc-left-stat-label {
        font-size: 0.85rem;
        font-weight: 700;
        color: #EAEAEA;
        margin-bottom: 0.25rem;
      }

      .sc-left-stat-desc {
        font-size: 0.85rem;
        line-height: 1.35;
        color: #8C8C8C;
        margin: 0;
      }

      /* Container card: image on LEFT (60%), accordion on RIGHT (40%) */
      .sc-left-card {
        display: flex;
        flex-direction: column;
        background: #1c1c1c;
        border-radius: 2rem;
        overflow: hidden;
        border: 1px solid rgba(255, 255, 255, 0.05);
        box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
      }

      @media (min-width: 860px) {
        .sc-left-card {
          flex-direction: row-reverse;
        }
      }

      .sc-left-accordion {
        display: flex;
        flex-direction: column;
        padding: 2rem;
        border-bottom: 1px solid rgba(255, 255, 255, 0.05);
      }

      @media (min-width: 860px) {
        .sc-left-accordion {
          width: 40%;
          padding: 2.5rem;
          border-bottom: none;
          border-left: 1px solid rgba(255, 255, 255, 0.05);
        }
      }

      .sc-left-overview {
        margin-bottom: 1.5rem;
      }

      .sc-left-overview-title {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        font-weight: 700;
        font-size: 15px;
        color: #FAFAF7;
        margin-bottom: 0.5rem;
      }

      .sc-left-overview-desc {
        font-size: 14px;
        line-height: 1.5;
        color: #8C8C8C;
        margin: 0;
        white-space: pre-line;
      }

      .sc-left-divider {
        height: 1px;
        background: rgba(255, 255, 255, 0.05);
        width: 100%;
        margin-bottom: 0.5rem;
      }

      .sc-left-tab-btn {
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

      .sc-left-tab-btn:hover {
        color: #FAFAF7;
      }

      .sc-left-tab-btn.active {
        color: #FAFAF7;
        font-weight: 700;
      }

      .sc-left-tab-content {
        padding: 0 0 1rem;
      }

      .sc-left-tab-sub {
        font-size: 14px;
        line-height: 1.5;
        color: #8C8C8C;
        margin: 0 0 1rem;
        white-space: pre-line;
      }

      .sc-left-progress-track {
        height: 2px;
        background: rgba(255, 255, 255, 0.1);
        border-radius: 9999px;
        overflow: hidden;
        width: 100%;
      }

      .sc-left-progress-bar {
        height: 100%;
        width: 33.333%;
        background: rgba(255, 255, 255, 0.4);
        border-radius: 9999px;
      }

      /* Left Terminal Pane */
      .sc-left-terminal-pane {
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
        .sc-left-terminal-pane {
          width: 60%;
          padding: 3rem 2.5rem;
        }
      }

      .sc-left-bg-overlay {
        position: absolute;
        inset: 0;
        background-size: cover;
        background-position: center;
        pointer-events: none;
      }

      .sc-left-terminal-window {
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

      .sc-left-term-header {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.75rem 1rem;
        background: #0F0F0F;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      }

      .sc-left-term-dots {
        display: flex;
        gap: 0.375rem;
      }

      .sc-left-dot-btn {
        width: 0.625rem;
        height: 0.625rem;
        border-radius: 9999px;
        background: #303030;
      }

      .sc-left-term-breadcrumb {
        margin-left: 0.5rem;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.75rem;
        color: #4F4F4F;
        letter-spacing: 0.05em;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .sc-left-term-body {
        padding: 1.5rem 1.5rem;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.825rem;
        line-height: 1.6;
        color: #C5C5C5;
        max-height: 520px;
        overflow-y: auto;
      }

      .sc-left-cmd-row {
        margin-bottom: 0.75rem;
        display: flex;
        align-items: baseline;
      }
      .sc-left-cmd-prompt {
        color: #6b6b6b;
        margin-right: 0.5rem;
      }
      .sc-left-cmd-text {
        color: #EAEAEA;
        font-weight: 500;
        white-space: pre-wrap;
      }

      .sc-left-header-row {
        display: flex;
        justify-content: space-between;
        color: #8C8C8C;
        margin-bottom: 0.5rem;
        font-weight: 600;
      }

      .sc-left-divider-line {
        height: 1px;
        width: 100%;
        background: #2a2a2a;
        margin: 0.75rem 0;
      }

      .sc-left-field-row {
        display: flex;
        gap: 0.5rem;
        margin-bottom: 0.375rem;
        font-size: 0.825rem;
      }
      .sc-left-field-key {
        width: 7rem;
        color: #EAB308;
        flex-shrink: 0;
      }
      .sc-left-field-type {
        flex: 1;
        color: #C5C5C5;
      }
      .sc-left-field-req {
        text-align: right;
        color: #6b6b6b;
      }
      .sc-left-field-req.active {
        color: #10B981;
      }

      .sc-left-muted-row {
        margin-bottom: 0.375rem;
        color: #6b6b6b;
        white-space: pre-wrap;
      }

      .sc-left-text-row {
        margin-bottom: 0.375rem;
        color: #C5C5C5;
        white-space: pre-wrap;
      }
    `);

    const activeTab = useSignal(0);

    const stats = (
      Array.isArray(data?.stats) && data.stats.length > 0
        ? data.stats
        : SuperConsoleLeftDefaultStats
    ) as typeof SuperConsoleLeftDefaultStats;

    const tabs = (
      Array.isArray(data?.tabs) && data.tabs.length > 0
        ? data.tabs
        : SuperConsoleLeftDefaultTabs
    ) as typeof SuperConsoleLeftDefaultTabs;

    const currentTab = tabs[activeTab.value] || tabs[0];

    return (
      <section
        class="sc-left-section"
        style={{
          "--sc-left-bg": data.bgColor || "#141413",
        }}
        data-field="bgColor"
        data-element-type="box"
        data-default-bg="#141413"
      >
        <div class="sc-left-container">
          {/* Top Block: H1 + Stats */}
          <div class="sc-left-top-block">
            <div class="sc-left-heading-col">
              <div class="sc-left-badge">
                <span
                  class="sc-left-dot"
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
                  {data.badgeText || "UNDER THE HOOD"}
                </span>
              </div>

              <h2
                class="sc-left-title"
                data-field="title"
                data-default-color="#FAFAF7"
                contentEditable={editable ? "true" : undefined}
                style={{
                  color: data.titleColor || "#FAFAF7",
                  cursor: editable ? "text" : "default",
                }}
              >
                {renderFormattedText(
                  data.title || "Built for teams<br />running agents in parallel."
                )}
              </h2>
            </div>

            {/* Right Stats */}
            <div class="sc-left-stats-col">
              {stats.map((st: any, sIdx: number) => (
                <div key={sIdx} class="sc-left-stat-card">
                  <div
                    class="sc-left-stat-val"
                    data-field={`stats.${sIdx}.value`}
                    data-default-color="#FAFAF7"
                    contentEditable={editable ? "true" : undefined}
                    style={{ cursor: editable ? "text" : "default" }}
                  >
                    {st.value}
                  </div>
                  <div
                    class="sc-left-stat-label"
                    data-field={`stats.${sIdx}.label`}
                    data-default-color="#EAEAEA"
                    contentEditable={editable ? "true" : undefined}
                    style={{ cursor: editable ? "text" : "default" }}
                  >
                    {st.label}
                  </div>
                  <div
                    class="sc-left-stat-desc"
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

          {/* Main Container Card (Image/Terminal on LEFT, Accordion on RIGHT) */}
          <div class="sc-left-card">
            {/* Right Menu / Accordion (comes first in DOM for mobile stack, placed right on desktop via flex-row-reverse) */}
            <div class="sc-left-accordion">
              {/* Static Overview */}
              <div class="sc-left-overview">
                <div class="sc-left-overview-title">
                  {renderIcon(data.overviewIcon)}
                  <span
                    data-field="overviewTitle"
                    data-default-color="#FAFAF7"
                    contentEditable={editable ? "true" : undefined}
                    style={{ cursor: editable ? "text" : "default" }}
                  >
                    {data.overviewTitle || "One secure layer"}
                  </span>
                </div>
                <p
                  class="sc-left-overview-desc"
                  data-field="overviewSubtitle"
                  data-default-color="#8C8C8C"
                  contentEditable={editable ? "true" : undefined}
                  style={{ cursor: editable ? "text" : "default" }}
                >
                  {renderFormattedText(
                    data.overviewSubtitle ||
                      "Credentials encrypted, scoped, and injected at runtime.<br />Nothing shared by accident. Nothing stored in plaintext."
                  )}
                </p>
              </div>

              <div class="sc-left-divider" />

              {/* Accordion Tabs */}
              {tabs.map((tab: any, idx: number) => {
                const isActive = activeTab.value === idx;
                const isLast = idx === tabs.length - 1;
                return (
                  <div key={tab.id || idx}>
                    <button
                      type="button"
                      onClick$={() => (activeTab.value = idx)}
                      class={`sc-left-tab-btn ${isActive ? "active" : ""}`}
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
                      <div class="sc-left-tab-content">
                        {tab.subtitle && (
                          <p
                            class="sc-left-tab-sub"
                            data-field={`tabs.${activeTab.value}.subtitle`}
                            data-default-color="#8C8C8C"
                            contentEditable={editable ? "true" : undefined}
                            style={{ cursor: editable ? "text" : "default" }}
                          >
                            {tab.subtitle}
                          </p>
                        )}
                        <div class="sc-left-progress-track">
                          <div class="sc-left-progress-bar" />
                        </div>
                      </div>
                    )}

                    {!isActive && !isLast && <div class="sc-left-divider" />}
                  </div>
                );
              })}
            </div>

            {/* Left Terminal Visual (Left on desktop) */}
            <div class="sc-left-terminal-pane">
              {data.terminalBgImage && (
                <div
                  class="sc-left-bg-overlay"
                  data-field="terminalBgImage"
                  data-element-type="image"
                  style={{
                    backgroundImage: `url(${data.terminalBgImage})`,
                    cursor: editable ? "pointer" : "default",
                    pointerEvents: editable ? "auto" : "none",
                  }}
                />
              )}

              <div class="sc-left-terminal-window">
                {/* Terminal Header */}
                <div class="sc-left-term-header">
                  <div class="sc-left-term-dots">
                    <div class="sc-left-dot-btn" />
                    <div class="sc-left-dot-btn" />
                    <div class="sc-left-dot-btn" />
                  </div>
                  <div
                    class="sc-left-term-breadcrumb"
                    data-field={`tabs.${activeTab.value}.breadcrumb`}
                    data-default-color="#71717A"
                    contentEditable={editable ? "true" : undefined}
                    style={{ cursor: editable ? "text" : "default" }}
                  >
                    {currentTab.breadcrumb || currentTab.title || "under the hood"}
                  </div>
                </div>

                {/* Terminal Content */}
                <div class="sc-left-term-body" data-field={`tabs.${activeTab.value}.code`}>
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
                            <div key={i} class="sc-left-cmd-row">
                              <span class="sc-left-cmd-prompt">$</span>
                              <span class="sc-left-cmd-text">{line.slice(2)}</span>
                            </div>
                          );
                        }
                        if (/^[-─]{4,}$/.test(line.trim())) {
                          return <div key={i} class="sc-left-divider-line" />;
                        }
                        return (
                          <div key={i} class="sc-left-text-row">
                            {line}
                          </div>
                        );
                      }
                      if (line && typeof line === "object") {
                        if (line.type === "cmd") {
                          return (
                            <div key={i} class="sc-left-cmd-row">
                              <span class="sc-left-cmd-prompt">$</span>
                              <span class="sc-left-cmd-text">{line.text}</span>
                            </div>
                          );
                        }
                        if (line.type === "header") {
                          return (
                            <div key={i} class="sc-left-header-row">
                              <span>{line.left}</span>
                              <span>{line.right}</span>
                            </div>
                          );
                        }
                        if (line.type === "divider") {
                          return <div key={i} class="sc-left-divider-line" />;
                        }
                        if (line.type === "field") {
                          const isActiveReq = line.req === "active" || line.req === "loaded";
                          return (
                            <div key={i} class="sc-left-field-row">
                              <span class="sc-left-field-key">{line.key}</span>
                              <span class="sc-left-field-type">{line.typeStr}</span>
                              <span
                                class={`sc-left-field-req ${isActiveReq ? "active" : ""}`}
                                style={{
                                  color: line.reqColor || (isActiveReq ? "#10B981" : undefined),
                                }}
                              >
                                {line.req}
                              </span>
                            </div>
                          );
                        }
                        if (line.type === "muted") {
                          return (
                            <div key={i} class="sc-left-muted-row">
                              {line.text}
                            </div>
                          );
                        }
                        return (
                          <div key={i} class="sc-left-text-row">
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

export const SuperConsoleUnderTheHoodSection = SuperConsoleLeft;


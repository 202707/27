// src/components/pagex/superconsole/SuperConsoleUseCasesSection.tsx
// ============================================================================
// SuperConsole Theme - Use Cases Tabs Section Component
//
// Interactive use cases section featuring:
// 1. Category eyebrow badge with glowing status dot.
// 2. High-impact heading & subtitle with model-agnostic badge.
// 3. Tabbed navigation (Project Isolation, Scheduled Runs, Any CLI, etc.).
// 4. Detailed tab content pane with terminal execution preview box.
// 5. Full visual builder tooltip & inline editing support (page-section-guide).
// ============================================================================

import {
  component$,
  useSignal,
  useStylesScoped$,
} from "@builder.io/qwik";

export interface SuperConsoleUseCasesSectionProps {
  data: any;
  order: number;
  previewMode?: boolean;
  editable?: boolean;
  onUpdate$?: any;
}

export const SuperConsoleUseCasesDefaultTabs = [
  {
    id: "isolation",
    icon: "shield",
    title: "Project Isolation",
    eyebrow: "Project Isolation",
    subtitle: "Every project's credentials, memory, and tools stay walled off",
    headline: "One workspace. Zero credential bleed.",
    body: "Every project gets its own GitHub, Supabase, Stripe, and Slack connectors — encrypted separately and resolved project → org → account at runtime. An agent running in Project A physically cannot reach Project B's tools. Not a permission table you configured. The executor enforces it before a single API call goes out.",
    code: [
      "› Agent \"release-bot\" starting in project: client-acme (ws_3f2a)",
      "› Resolving connectors: project → org → account...",
      "› Loaded: github (project), stripe (project), slack (org fallback)",
      "› Blocked: supabase (belongs to project: client-nova) — not in scope",
      "› Session token scoped to ws_3f2a, TTL 30d",
      "› 0 credentials shared across projects",
    ],
  },
  {
    id: "scheduled",
    icon: "clock",
    title: "Scheduled Runs",
    eyebrow: "Scheduled Runs",
    subtitle: "Cron, manual, API, or GitHub push — one funnel, every time",
    headline: "Set a schedule. Walk away.",
    body: "A 30-second tick loop checks every job against its cron expression — laptop asleep for the trigger? It fires on the next wake. Manual runs, API calls, and GitHub webhooks all funnel through the same executor as cron, so results always land in the same place: the Inbox, with the same audit trail.",
    code: [
      "› Tick loop: checking 14 jobs against schedule (30s interval)",
      "› Job \"nightly-qa\" (cron: 0 2 ** *) — due, launching",
      "› Mode: cli · claude -p · workspace: superconsole-web",
      "› Job \"weekly-digest\" — trigger: github push → main, launching",
      "› Job \"invoice-sync\" — missed during sleep (11:40pm), running now",
      "› 3 runs completed → Inbox, awaiting approval",
    ],
  },
  {
    id: "cli",
    icon: "terminal",
    title: "Any CLI, Any Model",
    eyebrow: "Any CLI, Any Model",
    subtitle: "Claude Code, Droid, Codex, Antigravity, or native chat",
    headline: "Your team already picked its tools. Keep them.",
    body: "Claude Code, Factory Droid, OpenAI Codex, Antigravity, or plain shell — SuperConsole wraps whatever CLI your team already runs, plus native chat against Anthropic, OpenAI, Gemini, or OpenRouter directly. Same scheduler, same inbox, same project isolation, whichever one you pick per job.",
    code: [
      "› Task \"fix-flaky-tests\" → harness: droid exec",
      "› Task \"update-changelog\" → harness: claude -p",
      "› Task \"triage-issues\" → harness: chat (claude-sonnet-4-6)",
      "› Task \"nightly-scan\" → harness: codex exec",
      "› 4 harnesses, 1 inbox, 1 audit trail",
    ],
  },
  {
    id: "approval",
    icon: "inbox",
    title: "Approval Inbox",
    eyebrow: "Approval Inbox",
    subtitle: "Review from the app or from Telegram, inline",
    headline: "The agent worked. You just say yes.",
    body: "Every run lands in the Inbox before it's final. Approve, reject, or set auto-publish for jobs you trust. Telegram gets the same inline ✅ / ❌ keyboard, routed to the right project topic — so you can clear the queue from your phone without opening the app.",
    code: [
      "› New inbox item: \"release-bot\" — 3 files changed, 1 PR opened",
      "› Routed to Telegram: #client-acme-topic",
      "› [✅ Approve] [❌ Reject] sent, awaiting response",
      "› Approved via Telegram by @founder — 00:14 later",
      "› PR merged, job marked complete",
    ],
  },
  {
    id: "memory",
    icon: "cpu",
    title: "Self-Learning Memory",
    eyebrow: "Self-Learning Memory",
    subtitle: "Every session updates what the next agent already knows",
    headline: "The tenth run knows more than the first.",
    body: "After every session, the project writes back to its own memory — what worked, what failed, how this codebase likes to be approached. The router agent reads that memory before picking an approach on the next run, so the same mistake doesn't get made twice. Nothing is inlined by default; agents fetch it on demand.",
    code: [
      "› Router reading .superconsole/memory/patterns.md before dispatch",
      "› Match found: \"tests fail when run before migration\" (3 hits)",
      "› Adjusting plan: run migration first, then test suite",
      "› Session complete — writing pattern update to memory/patterns.md",
      "› Next run in this project starts with this context pre-loaded",
    ],
  },
  {
    id: "usage",
    icon: "chart",
    title: "Usage Monitoring",
    eyebrow: "Usage Monitoring",
    subtitle: "Know what every run cost, per member, per project, per org",
    headline: "No more $400 surprises.",
    body: "Every chat turn and CLI run records tokens, model, and estimated cost the moment it finishes. Raw events stay local and are never wiped; rollups sync project → org → account so a team lead sees exactly who ran what, on which model, for how much — before the invoice does.",
    code: [
      "› Recording usage: session cli:droid, workspace: client-acme",
      "› tokens_prompt: 12,400 · tokens_completion: 3,180 · $0.41",
      "› Rolling up: project client-acme → org bad-boy-business",
      "› This week — org total: $186.20 across 9 projects",
      "› Top spender: \"nightly-qa\" ($54.10, 42 runs)",
    ],
  },
];

export const SuperConsoleUseCasesSectionSchema = [
  { name: "badgeText", label: "Eyebrow Badge Text", type: "text" },
  { name: "badgeDotColor", label: "Badge Dot Color", type: "text" },
  { name: "title", label: "Section Title", type: "text" },
  { name: "titleColor", label: "Title Color", type: "text" },
  { name: "subtitle", label: "Subtitle Description", type: "textarea" },
  { name: "subtitleColor", label: "Subtitle Color", type: "text" },
  { name: "pillText", label: "Pill Badge Text", type: "text" },
  { name: "bgColor", label: "Section Background", type: "text" },
  { name: "activeAccentColor", label: "Active Tab Accent Color", type: "text" },
  {
    name: "tabs",
    label: "Use Case Tabs",
    type: "array",
    fields: [
      { name: "title", label: "Tab Title", type: "text" },
      { name: "subtitle", label: "Tab Subtitle", type: "textarea" },
      {
        name: "icon",
        label: "Tab Icon",
        type: "select",
        options: [
          "shield",
          "clock",
          "terminal",
          "inbox",
          "cpu",
          "chart",
          "lock",
          "activity",
          "zap",
          "folder",
          "code",
        ],
      },
      { name: "eyebrow", label: "Content Eyebrow", type: "text" },
      { name: "headline", label: "Content Headline", type: "text" },
      { name: "body", label: "Content Body", type: "textarea" },
      { name: "code", label: "Terminal Code (One line per row)", type: "textarea" },
    ],
  },
];

export const SuperConsoleUseCasesSectionDefaultData = {
  badgeText: "USE CASES",
  badgeDotColor: "#D97757",
  title: "Your software Factory can run 24/7",
  titleColor: "#FAFAF7",
  subtitle:
    "Droids handle the engineering work that slows your team down. Every use case below runs autonomously.",
  subtitleColor: "#A1A1AA",
  pillText:
    "⚡ Model agnostic — route each step to the right model for speed, cost, and reliability",
  bgColor: "#141413",
  activeAccentColor: "#D97757",
  tabs: SuperConsoleUseCasesDefaultTabs,
};

const renderFormattedText = (text: string) => {
  if (!text) return null;
  const cleaned =
    typeof text === "string"
      ? text
          .replace(/<!--[\s\S]*?-->/g, "")
          .replace(/<br\s*\/?[^>]*>/gi, "<br>")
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

const renderTabIcon = (icon?: string, id?: string) => {
  const iconKey = (icon || id || "activity").toLowerCase();
  switch (iconKey) {
    case "shield":
    case "isolation":
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
    case "clock":
    case "scheduled":
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      );
    case "terminal":
    case "cli":
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="4 17 10 11 4 5" />
          <line x1="12" y1="19" x2="20" y2="19" />
        </svg>
      );
    case "inbox":
    case "approval":
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
          <path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
        </svg>
      );
    case "cpu":
    case "memory":
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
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
    case "chart":
    case "bar-chart":
    case "usage":
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
        </svg>
      );
    case "lock":
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
      );
    case "zap":
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
      );
    case "folder":
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
        </svg>
      );
    case "code":
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="16 18 22 12 16 6" />
          <polyline points="8 6 2 12 8 18" />
        </svg>
      );
    default:
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
        </svg>
      );
  }
};

export const SuperConsoleUseCasesSection = component$<SuperConsoleUseCasesSectionProps>(
  ({ data, editable = false }) => {
    useStylesScoped$(`
      .sc-uc-section {
        position: relative;
        padding: 5rem 4rem;
        background: var(--sc-uc-bg, #141413);
        color: #FAFAF7;
        font-family: inherit;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      }

      @media (min-width: 641px) and (max-width: 1024px) {
        .sc-uc-section {
          padding: 5rem 2rem;
        }
      }

      @media (max-width: 640px) {
        .sc-uc-section {
          padding: 3.5rem 1rem;
        }
      }

      :global([data-device-mode="tablet"]) .sc-uc-section {
        padding-left: 2rem !important;
        padding-right: 2rem !important;
      }
      :global([data-device-mode="tablet"]) .sc-uc-title {
        font-size: 2.25rem !important;
      }
      :global([data-device-mode="tablet"]) .sc-uc-desc {
        font-size: 1.05rem !important;
      }
      :global([data-device-mode="tablet"]) .sc-uc-tabs-box {
        flex-direction: column !important;
      }
      :global([data-device-mode="tablet"]) .sc-uc-tablist {
        width: 100% !important;
        border-right: none !important;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08) !important;
      }
      :global([data-device-mode="tablet"]) .sc-uc-tabpane {
        padding: 2rem 1.5rem !important;
      }

      :global([data-device-mode="mobile"]) .sc-uc-section {
        padding-left: 1rem !important;
        padding-right: 1rem !important;
      }
      :global([data-device-mode="mobile"]) .sc-uc-title {
        font-size: 1.65rem !important;
        line-height: 1.2 !important;
      }
      :global([data-device-mode="mobile"]) .sc-uc-desc {
        font-size: 0.95rem !important;
        line-height: 1.55 !important;
      }
      :global([data-device-mode="mobile"]) .sc-uc-tabs-box {
        flex-direction: column !important;
      }
      :global([data-device-mode="mobile"]) .sc-uc-tablist {
        width: 100% !important;
        border-right: none !important;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08) !important;
      }
      :global([data-device-mode="mobile"]) .sc-uc-tab-btn {
        padding: 1rem 1rem !important;
      }
      :global([data-device-mode="mobile"]) .sc-uc-tabpane {
        padding: 1.5rem 1rem !important;
      }
      :global([data-device-mode="mobile"]) .sc-uc-pane-headline {
        font-size: 1.4rem !important;
      }
      :global([data-device-mode="mobile"]) .sc-uc-pane-body {
        font-size: 0.95rem !important;
        margin-bottom: 1.5rem !important;
      }
      :global([data-device-mode="mobile"]) .sc-uc-terminal {
        padding: 1rem !important;
        font-size: 0.775rem !important;
      }

      .sc-uc-container {
        max-width: 1300px;
        margin: 0 auto;
      }

      .sc-uc-header {
        margin-bottom: 3.5rem;
      }

      .sc-uc-badge {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.75rem;
        font-weight: 600;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: #71717A;
        margin-bottom: 1.25rem;
      }

      .sc-uc-dot {
        width: 0.5rem;
        height: 0.5rem;
        border-radius: 9999px;
      }

      .sc-uc-title {
        font-size: clamp(2rem, 4vw, 3.25rem);
        font-weight: 600;
        line-height: 1.12;
        letter-spacing: -0.025em;
        margin: 0 0 1rem;
        white-space: pre-line;
      }

      .sc-uc-desc {
        font-size: clamp(1.05rem, 1.7vw, 1.25rem);
        line-height: 1.6;
        color: #A1A1AA;
        max-width: 44rem;
        margin: 0 0 1.75rem;
        white-space: pre-line;
      }

      .sc-uc-pill {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.5rem 1rem;
        border-radius: 9999px;
        border: 1px solid rgba(255, 255, 255, 0.1);
        background: rgba(255, 255, 255, 0.03);
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.75rem;
        color: #A1A1AA;
        letter-spacing: 0.02em;
      }

      .sc-uc-tabs-box {
        display: flex;
        flex-direction: column;
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 1rem;
        overflow: hidden;
        box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
        background: #141413;
      }

      @media (min-width: 860px) {
        .sc-uc-tabs-box {
          flex-direction: row;
        }
      }

      .sc-uc-tablist {
        display: flex;
        flex-direction: column;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        background: #141413;
      }

      @media (min-width: 860px) {
        .sc-uc-tablist {
          width: 36%;
          border-bottom: none;
          border-right: 1px solid rgba(255, 255, 255, 0.08);
        }
      }

      .sc-uc-tab-btn {
        display: flex;
        flex-direction: column;
        text-align: left;
        padding: 1.25rem 1.5rem;
        border-left: 3px solid transparent;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        background: transparent;
        color: inherit;
        cursor: pointer;
        transition: all 0.15s ease;
      }
      .sc-uc-tab-btn:hover {
        background: rgba(255, 255, 255, 0.02);
      }
      .sc-uc-tab-btn.active {
        background: rgba(255, 255, 255, 0.04);
      }

      .sc-uc-tab-title-row {
        display: flex;
        align-items: center;
        gap: 0.65rem;
        margin-bottom: 0.35rem;
      }

      .sc-uc-tab-title {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.825rem;
        font-weight: 600;
        letter-spacing: 0.04em;
      }

      .sc-uc-tab-subtitle {
        font-size: 0.825rem;
        line-height: 1.4;
        padding-left: 1.65rem;
      }

      .sc-uc-tabpane {
        padding: 2.25rem;
        background: #141413;
        flex: 1;
        display: flex;
        flex-direction: column;
      }

      @media (min-width: 860px) {
        .sc-uc-tabpane {
          padding: 3.5rem;
        }
      }

      .sc-uc-pane-eyebrow {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.75rem;
        font-weight: 600;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: #71717A;
        margin-bottom: 1.5rem;
      }

      .sc-uc-pane-headline {
        font-size: clamp(1.75rem, 3vw, 2.35rem);
        font-weight: 600;
        line-height: 1.2;
        color: #FAFAF7;
        margin: 0 0 1.25rem;
      }

      .sc-uc-pane-body {
        font-size: 1.05rem;
        line-height: 1.65;
        color: #A1A1AA;
        margin: 0 0 2.5rem;
      }

      .sc-uc-terminal {
        background: rgba(0, 0, 0, 0.8);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 0.625rem;
        padding: 1.25rem 1.5rem;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.85rem;
        line-height: 1.8;
        overflow-x: auto;
      }

      .sc-uc-term-line {
        white-space: pre-wrap;
      }
      .sc-uc-term-line.highlight {
        color: #E4E4E7;
      }
      .sc-uc-term-line.dimmed {
        color: #71717A;
      }
    `);

    const activeIndex = useSignal(0);

    const tabs = (
      Array.isArray(data?.tabs) && data.tabs.length > 0
        ? data.tabs
        : SuperConsoleUseCasesDefaultTabs
    ) as typeof SuperConsoleUseCasesDefaultTabs;

    const currentTab = tabs[activeIndex.value] || tabs[0];
    const accentColor = data?.activeAccentColor || "#D97757";

    const getCodeLines = (tab: any): string[] => {
      const raw = tab?.code ?? tab?.codeText;
      if (Array.isArray(raw)) return raw.map(String);
      if (typeof raw === "string" && raw.trim().length > 0) return raw.split("\n");
      return [];
    };

    const currentCodeLines = getCodeLines(currentTab);

    return (
      <section
        class="sc-uc-section"
        style={{
          "--sc-uc-bg": data.bgColor || "#141413",
        }}
        data-field="bgColor"
        data-element-type="box"
        data-default-bg="#141413"
      >
        <div class="sc-uc-container">
          {/* Header */}
          <div class="sc-uc-header">
            <div class="sc-uc-badge">
              <span
                class="sc-uc-dot"
                style={{ background: data.badgeDotColor || "#D97757" }}
                data-field="badgeDotColor"
                data-color-field="badgeDotColor"
                data-current-color={data.badgeDotColor || "#D97757"}
                data-element-type="color"
              />
              <span
                data-field="badgeText"
                data-default-color="#71717A"
                contentEditable={editable ? "true" : undefined}
                style={{ color: "#71717A", cursor: editable ? "text" : "default" }}
              >
                {data.badgeText || "USE CASES"}
              </span>
            </div>

            <h2
              class="sc-uc-title"
              data-field="title"
              data-default-color="#FAFAF7"
              contentEditable={editable ? "true" : undefined}
              style={{
                color: data.titleColor || "#FAFAF7",
                cursor: editable ? "text" : "default",
              }}
            >
              {renderFormattedText(
                data.title || "Your software Factory can run 24/7"
              )}
            </h2>

            <p
              class="sc-uc-desc"
              data-field="subtitle"
              data-default-color="#A1A1AA"
              contentEditable={editable ? "true" : undefined}
              style={{
                color: data.subtitleColor || "#A1A1AA",
                cursor: editable ? "text" : "default",
              }}
            >
              {renderFormattedText(
                data.subtitle ||
                  "Droids handle the engineering work that slows your team down. Every use case below runs autonomously."
              )}
            </p>

            {(data.pillText || editable) && (
              <div
                class="sc-uc-pill"
                data-field="pillText"
                data-default-color="#A1A1AA"
                contentEditable={editable ? "true" : undefined}
                style={{ cursor: editable ? "text" : "default" }}
              >
                <span>{data.pillText || "⚡ Model agnostic — route each step to the right model"}</span>
              </div>
            )}
          </div>

          {/* Tabs Container */}
          <div class="sc-uc-tabs-box">
            {/* Tab Navigation List */}
            <div class="sc-uc-tablist">
              {tabs.map((tab: any, idx: number) => {
                const isActive = activeIndex.value === idx;
                return (
                  <button
                    key={tab.id || idx}
                    type="button"
                    onClick$={() => (activeIndex.value = idx)}
                    class={`sc-uc-tab-btn ${isActive ? "active" : ""}`}
                    style={{
                      borderLeftColor: isActive ? accentColor : "transparent",
                    }}
                  >
                    <div class="sc-uc-tab-title-row">
                      <span
                        style={{
                          color: isActive ? accentColor : "#52525B",
                          display: "inline-flex",
                        }}
                      >
                        {renderTabIcon((tab as any).icon, tab.id)}
                      </span>
                      <span
                        class="sc-uc-tab-title"
                        data-field={`tabs.${idx}.title`}
                        data-default-color="#FAFAF7"
                        contentEditable={editable ? "true" : undefined}
                        style={{
                          color: isActive ? "#FAFAF7" : "#A1A1AA",
                          cursor: editable ? "text" : "pointer",
                        }}
                      >
                        {tab.title}
                      </span>
                    </div>
                    <span
                      class="sc-uc-tab-subtitle"
                      data-field={`tabs.${idx}.subtitle`}
                      data-default-color="#A1A1AA"
                      contentEditable={editable ? "true" : undefined}
                      style={{
                        color: isActive ? "#A1A1AA" : "#52525B",
                        cursor: editable ? "text" : "pointer",
                      }}
                    >
                      {tab.subtitle}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Tab Content Pane */}
            <div class="sc-uc-tabpane">
              <div
                class="sc-uc-pane-eyebrow"
                data-field={`tabs.${activeIndex.value}.eyebrow`}
                data-default-color="#71717A"
                contentEditable={editable ? "true" : undefined}
                style={{ cursor: editable ? "text" : "default" }}
              >
                {currentTab.eyebrow || currentTab.title}
              </div>

              <h3
                class="sc-uc-pane-headline"
                data-field={`tabs.${activeIndex.value}.headline`}
                data-default-color="#FAFAF7"
                contentEditable={editable ? "true" : undefined}
                style={{ cursor: editable ? "text" : "default" }}
              >
                {currentTab.headline}
              </h3>

              <p
                class="sc-uc-pane-body"
                data-field={`tabs.${activeIndex.value}.body`}
                data-default-color="#A1A1AA"
                contentEditable={editable ? "true" : undefined}
                style={{ cursor: editable ? "text" : "default" }}
              >
                {currentTab.body}
              </p>

              {currentCodeLines.length > 0 && (
                <div
                  class="sc-uc-terminal"
                  data-field={`tabs.${activeIndex.value}.code`}
                  data-default-color="#E4E4E7"
                  style={{ cursor: "default" }}
                >
                  {currentCodeLines.map((line: string, i: number) => (
                    <div
                      key={i}
                      class={`sc-uc-term-line ${i === 0 ? "highlight" : "dimmed"}`}
                    >
                      {line}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }
);

// src/routes/dashboard/inbox/rules/index.tsx
//
// WHAT: Inbox Rules management route — mirrors main Inbox layout & polish.
//       Topbar: Mailbox scope dropdown | Status filter | Search | Refresh | + New Rule.
//       Body: Left status & scope sidebar | Main panel with All/Enabled/Disabled tabs,
//             real toggle switches, action chips, last-run output, Run Now, Edit & Create SlideOver.
//
// HOW:  Pure Qwik SSG. All data loaded in useVisibleTask$ with module-level session cache.
//       safeInvoke timeouts on all IPC calls. CSS-only hover states.
//
// RULES: No routeLoader$, no server$, no fetch(). Tracks ctx.activeProfileId.

import {
  component$,
  useSignal,
  useComputed$,
  useVisibleTask$,
  useStylesScoped$,
  $,
} from "@builder.io/qwik";
import {
  LuSlidersHorizontal,
  LuSearch,
  LuX,
  LuPlus,
  LuRefreshCw,
  LuPlay,
  LuPencil,
  LuTrash2,
  LuCheckCircle2,
  LuAlertCircle,
  LuGlobe,
  LuMailbox,
  LuFlaskConical,
  LuHistory,
  LuWrench,
} from "@qwikest/icons/lucide";
import type { InboxMailbox, InboxRule, InboxRuleExecution, InboxRuleLastRun } from "~/lib/types";
import {
  inboxCreateRule,
  inboxUpdateRule,
  inboxDeleteRule,
  inboxRunRuleNow,
  inboxListRuleRuns,
  inboxTestRuleDryRun,
  inboxTestAllRulesDryRun,
  inboxListRuleExecutions,
  inboxFixRuleExecution,
} from "~/lib/ipc";
import { useAppContext } from "~/lib/app-context";
import { safeInvoke } from "~/components/insights/types";
import { SlideOver } from "~/components/SlideOver";
import { InboxSelectPopover, type InboxSelectOption } from "~/components/inbox";

// ── Module-level session cache ────────────────────────────────────────────────

const rulesSessionCache: {
  rules: InboxRule[] | null;
  mailboxes: InboxMailbox[] | null;
  profileId: string | null;
} = {
  rules: null,
  mailboxes: null,
  profileId: null,
};

type StatusTab = "all" | "enabled" | "disabled";
type ViewMode = "rules" | "history";

interface RuleStaticForm {
  from_contains: string;
  to_contains: string;
  subject_contains: string;
  domain: string;
}

interface RuleConditionsForm {
  static_conds: RuleStaticForm;
  match_mode: "hybrid" | "static" | "ai";
  apply_to_threads: boolean;
  continue_matching: boolean;
  preset_type?: string | null;
}

interface LearnedPatternsForm {
  include_senders: string[];
  exclude_senders: string[];
  include_domains: string[];
  exclude_domains: string[];
}

function parseConditionsForm(raw?: string): RuleConditionsForm {
  try {
    const v = JSON.parse(raw || "{}");
    const st = v.static || v.static_conds || {};
    return {
      static_conds: {
        from_contains: String(st.from_contains || ""),
        to_contains: String(st.to_contains || ""),
        subject_contains: String(st.subject_contains || ""),
        domain: String(st.domain || ""),
      },
      match_mode: v.match_mode === "static" || v.match_mode === "ai" ? v.match_mode : "hybrid",
      apply_to_threads: Boolean(v.apply_to_threads),
      continue_matching: Boolean(v.continue_matching),
      preset_type: v.preset_type ?? null,
    };
  } catch {
    return {
      static_conds: { from_contains: "", to_contains: "", subject_contains: "", domain: "" },
      match_mode: "hybrid",
      apply_to_threads: false,
      continue_matching: false,
      preset_type: null,
    };
  }
}

function parseLearnedForm(raw?: string): LearnedPatternsForm {
  try {
    const v = JSON.parse(raw || "{}");
    return {
      include_senders: Array.isArray(v.include_senders) ? v.include_senders.map(String) : [],
      exclude_senders: Array.isArray(v.exclude_senders) ? v.exclude_senders.map(String) : [],
      include_domains: Array.isArray(v.include_domains) ? v.include_domains.map(String) : [],
      exclude_domains: Array.isArray(v.exclude_domains) ? v.exclude_domains.map(String) : [],
    };
  } catch {
    return { include_senders: [], exclude_senders: [], include_domains: [], exclude_domains: [] };
  }
}

const ACTION_PRESETS: { label: string; entry: Record<string, unknown> }[] = [
  { label: "+ Label Newsletter", entry: { action: "label", label: "Newsletter" } },
  { label: "+ Archive", entry: { action: "archive" } },
  { label: "+ Mark Read", entry: { action: "mark_read", is_unread: 0 } },
  { label: "+ AI Draft", entry: { action: "draft" } },
  { label: "+ Notify In-App", entry: { action: "notify", title: "Important email matched" } },
  { label: "+ Create Task", entry: { action: "create_task", title: "Follow up on email" } },
  { label: "+ Auto-File R2", entry: { action: "auto_file", label: "Filed" } },
  { label: "+ Fixed Forward", entry: { action: "forward", to: "team@example.com", body: "FYI forwarded by Inbox rule." } },
  { label: "+ Fixed Webhook", entry: { action: "webhook", url: "https://example.com/hook" } },
];

function parseActionsSummary(actionsJson?: string): string[] {
  if (!actionsJson) return [];
  try {
    const arr = JSON.parse(actionsJson);
    if (!Array.isArray(arr)) return [];
    return arr
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object") {
          const act = String((item as any).action || (item as any).type || "");
          const extra =
            (item as any).label || (item as any).state || (item as any).category || "";
          return extra ? `${act}: ${extra}` : act;
        }
        return "";
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

const STYLES = `
  .rul-page {
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
    gap: 0.75rem;
  }

  .page-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0;
    flex-shrink: 0;
    flex-wrap: wrap;
  }

  .topbar-left {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex: 1;
    min-width: 0;
    flex-wrap: wrap;
  }

  .filter-select-slot {
    min-width: 0;
    max-width: 15rem;
    flex: 0 1 auto;
  }

  .search-wrap {
    position: relative;
    flex: 1;
    min-width: 12rem;
    max-width: 24rem;
  }
  .search-icon {
    position: absolute;
    left: 0.65rem;
    top: 50%;
    transform: translateY(-50%);
    width: 0.875rem;
    height: 0.875rem;
    color: var(--text-secondary);
    pointer-events: none;
  }
  .search-input {
    width: 100%;
    height: 2rem;
    padding: 0 2rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    color: var(--text-primary);
    font-size: 0.8125rem;
    outline: none;
    box-sizing: border-box;
    transition: border-color 150ms ease;
  }
  .search-input:focus { border-color: var(--accent); }
  .search-clear {
    position: absolute;
    right: 0.5rem;
    top: 50%;
    transform: translateY(-50%);
    background: none;
    border: none;
    color: var(--text-secondary);
    cursor: pointer;
    padding: 0;
    display: inline-flex;
    align-items: center;
  }
  .search-clear:hover { color: var(--text-primary); }

  .topbar-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-shrink: 0;
  }

  .btn-action {
    height: 2rem;
    font-size: 0.8125rem;
    padding: 0 0.75rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    cursor: pointer;
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    transition: background 150ms ease, border-color 150ms ease;
    white-space: nowrap;
  }
  .btn-action:hover:not(:disabled) {
    background: var(--field-fill);
    border-color: var(--text-secondary);
  }
  .btn-action:disabled { opacity: 0.55; cursor: not-allowed; }

  .btn-action-primary {
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    border-color: transparent;
    font-weight: 600;
  }
  .btn-action-primary:hover:not(:disabled) {
    background: var(--button-primary-bg);
    border-color: transparent;
    opacity: 0.9;
  }

  .page-body {
    display: flex;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    gap: 0.75rem;
  }

  .folders-sidebar {
    width: 196px;
    min-width: 176px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    padding: 0.5rem;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    overflow-y: auto;
    flex-shrink: 0;
  }

  .sidebar-section-label {
    font-size: 0.68rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-secondary);
    padding: 0.5rem 0.625rem 0.125rem;
  }
  .sidebar-section-label:first-child { padding-top: 0.25rem; }

  .folder-btn {
    width: 100%;
    height: 2.125rem;
    padding: 0 0.625rem;
    border-radius: 0.375rem;
    border: 1px solid transparent;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.8125rem;
    font-weight: 500;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    transition: background 120ms ease, color 120ms ease, border-color 120ms ease;
    box-sizing: border-box;
  }
  .folder-btn:hover {
    background: var(--field-fill);
    color: var(--text-primary);
  }
  .folder-btn[data-active="true"] {
    background: var(--border);
    border-color: var(--border);
    color: var(--text-primary);
    font-weight: 600;
  }
  .folder-left {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
  }
  .folder-label {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .folder-count {
    font-size: 0.68rem;
    font-weight: 600;
    color: var(--text-secondary);
    flex-shrink: 0;
  }
  .folder-btn[data-active="true"] .folder-count {
    color: var(--text-primary);
  }

  .state-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .main-panel {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    overflow: hidden;
  }

  .tabs-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    border-bottom: 1px solid var(--border);
    background: var(--surface-2);
    padding: 0 0.75rem;
    flex-shrink: 0;
  }

  .tabs {
    display: flex;
    overflow-x: auto;
    gap: 0.25rem;
    scrollbar-width: none;
    flex: 1;
    min-width: 0;
  }
  .tabs::-webkit-scrollbar { display: none; }

  .tab {
    padding: 0.625rem 0.75rem;
    font-size: 0.78rem;
    font-weight: 500;
    color: var(--text-secondary);
    cursor: pointer;
    border-bottom: 2px solid transparent;
    border-radius: 0.375rem 0.375rem 0 0;
    white-space: nowrap;
    background: none;
    border-top: 1px solid transparent;
    border-left: 1px solid transparent;
    border-right: 1px solid transparent;
    outline: none;
    transition: color 0.15s;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }
  .tab:hover { color: var(--text-primary); }
  .tab[data-active="true"] {
    color: var(--text-primary);
    font-weight: 600;
    border-bottom-color: var(--text-primary);
  }
  .tab-count {
    font-size: 0.65rem;
    font-weight: 600;
    padding: 0.05rem 0.35rem;
    border-radius: 999px;
    background: var(--field-fill);
    color: var(--text-secondary);
  }

  .tabs-meta {
    font-size: 0.72rem;
    color: var(--text-secondary);
    white-space: nowrap;
  }

  .banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.55rem 1rem;
    background: var(--field-fill);
    border-bottom: 1px solid var(--border);
    font-size: 0.78rem;
    color: var(--text-primary);
    flex-shrink: 0;
  }
  .banner-error {
    background: var(--error-soft);
    color: var(--error);
  }
  .banner-close {
    background: none;
    border: none;
    color: var(--text-secondary);
    cursor: pointer;
    padding: 0.15rem;
    display: inline-flex;
  }
  .banner-close:hover { color: var(--text-primary); }

  .list-scroll {
    flex: 1;
    overflow-y: auto;
  }

  .rul-row {
    display: flex;
    align-items: flex-start;
    gap: 0.9rem;
    padding: 0.85rem 1rem;
    border-bottom: 1px solid var(--border);
    transition: background 120ms ease;
  }
  .rul-row:last-child { border-bottom: none; }
  .rul-row:hover { background: var(--field-fill); }

  /* Pill Switch matching RulesSlideOver */
  .switch {
    position: relative;
    display: inline-block;
    width: 34px;
    height: 19px;
    margin-top: 0.15rem;
    cursor: pointer;
    flex-shrink: 0;
  }
  .switch input { opacity: 0; width: 0; height: 0; }
  .slider {
    position: absolute;
    inset: 0;
    background: var(--border);
    border-radius: 999px;
    transition: background 0.2s;
  }
  .slider::before {
    content: "";
    position: absolute;
    width: 13px;
    height: 13px;
    left: 3px;
    top: 3px;
    background: #ffffff;
    border-radius: 50%;
    transition: transform 0.2s;
    box-shadow: 0 1px 2px rgba(0,0,0,0.2);
  }
  .switch input:checked + .slider { background: var(--success); }
  .switch input:checked + .slider::before { transform: translateX(15px); }

  .rul-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.32rem;
  }

  .rul-title-row {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    flex-wrap: wrap;
  }

  .rul-name {
    font-size: 0.875rem;
    font-weight: 600;
    color: var(--text-primary);
    margin: 0;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.1rem 0.45rem;
    border-radius: 999px;
    font-size: 0.68rem;
    font-weight: 500;
    border: 1px solid var(--border);
    background: var(--field-fill);
    color: var(--text-secondary);
    white-space: nowrap;
  }

  .rul-prompt {
    font-size: 0.8rem;
    color: var(--text-secondary);
    line-height: 1.45;
    margin: 0;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .rul-last-run {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.72rem;
    color: var(--text-secondary);
    margin-top: 0.1rem;
  }

  .rul-actions {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    flex-shrink: 0;
  }

  .btn-row {
    height: 2rem;
    padding: 0 0.55rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.72rem;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    box-sizing: border-box;
    transition: background 120ms ease, border-color 120ms ease;
    white-space: nowrap;
  }
  .btn-row:hover:not(:disabled) {
    background: var(--field-fill);
    border-color: var(--text-secondary);
  }
  .btn-row:disabled { opacity: 0.55; cursor: not-allowed; }
  .btn-row-icon { width: 2rem; padding: 0; justify-content: center; }
  .btn-row-danger {
    border-color: rgba(239, 68, 68, 0.35);
    color: var(--error);
    background: transparent;
  }
  .btn-row-danger:hover:not(:disabled) {
    background: var(--error-soft);
    border-color: var(--error);
  }

  .empty-state {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.65rem;
    padding: 3.5rem 2rem;
    text-align: center;
    color: var(--text-secondary);
    font-size: 0.875rem;
  }
  .empty-state h3 {
    margin: 0;
    font-size: 1rem;
    font-weight: 600;
    color: var(--text-primary);
  }

  /* SlideOver Form */
  .form-stack { display: flex; flex-direction: column; gap: 1rem; }
  .field { display: flex; flex-direction: column; gap: 0.3rem; }
  .field-label { font-size: 0.75rem; font-weight: 500; color: var(--text-secondary); }
  .field-input, .field-select, .field-textarea {
    width: 100%;
    padding: 0.5rem 0.65rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--field-fill);
    color: var(--text-primary);
    font-size: 0.8125rem;
    box-sizing: border-box;
    outline: none;
    font-family: inherit;
  }
  .field-input, .field-select { height: 2.125rem; padding: 0 0.65rem; }
  .field-textarea { min-height: 5.5rem; resize: vertical; line-height: 1.45; }
  .field-mono { font-family: var(--font-mono); font-size: 0.76rem; }
  .field-input:focus, .field-select:focus, .field-textarea:focus { border-color: var(--accent); }

  .presets-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }
  .preset-chip {
    padding: 0.2rem 0.55rem;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.72rem;
    font-weight: 500;
    cursor: pointer;
  }
  .preset-chip:hover { background: var(--field-fill); border-color: var(--text-secondary); }

  .form-footer {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.5rem;
    padding-top: 0.5rem;
    border-top: 1px solid var(--border);
  }

  .view-toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    background: var(--surface-2);
    padding: 2px;
    border-radius: 0.5rem;
    height: 2rem;
    box-sizing: border-box;
    border: 1px solid var(--border);
    flex-shrink: 0;
  }
  .view-toggle-btn {
    padding: 0 0.7rem;
    border-radius: 0.375rem;
    font-size: 0.8125rem;
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    height: 100%;
    cursor: pointer;
    border: none;
    background: transparent;
    color: var(--text-secondary);
    white-space: nowrap;
  }
  .view-toggle-btn.active {
    background: var(--button-primary-bg, var(--text-primary));
    color: var(--button-primary-text, var(--surface-2)) !important;
    font-weight: 600;
  }
  .dryrun-box {
    border-bottom: 1px solid var(--border);
    background: var(--surface-1);
    padding: 0.75rem 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .dryrun-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--text-primary);
  }
  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0.65rem; }
  .toggle-check {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.78rem;
    color: var(--text-primary);
    cursor: pointer;
  }
  .learned-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.15rem 0.5rem;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--surface-2);
    font-size: 0.7rem;
    color: var(--text-primary);
  }
  .learned-pill button {
    border: none;
    background: none;
    color: var(--text-secondary);
    cursor: pointer;
    padding: 0;
    display: inline-flex;
  }

  .mobile-only { display: none; }

  @keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  .spin { animation: spin 0.9s linear infinite; }

  @media (max-width: 960px) {
    .mobile-only { display: inline-flex; }
    .folders-sidebar { display: none; }
    .page-topbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
    }
    .topbar-left {
      display: contents;
    }
    .filter-select-slot {
      order: 1;
      flex: 1 1 0;
      min-width: 0;
      max-width: none;
    }
    .topbar-actions {
      order: 2;
      flex-shrink: 0;
      gap: 0.375rem;
    }
    .topbar-actions .btn-action {
      padding: 0 0.6rem;
    }
    .search-wrap {
      order: 3;
      flex: 0 0 100%;
      min-width: 0;
      max-width: none;
      width: 100%;
    }
    .rul-row { flex-direction: column; gap: 0.65rem; }
    .rul-actions { width: 100%; justify-content: flex-end; flex-wrap: wrap; }
  }
`;

export default component$(() => {
  useStylesScoped$(STYLES);
  const ctx = useAppContext();

  const rules = useSignal<InboxRule[]>([]);
  const mailboxes = useSignal<InboxMailbox[]>([]);
  const lastRuns = useSignal<Record<string, InboxRuleLastRun>>({});
  const loading = useSignal(true);
  const error = useSignal<string | null>(null);
  const notice = useSignal<string | null>(null);

  // Filters & view
  const viewMode = useSignal<ViewMode>("rules");
  const searchQuery = useSignal("");
  const statusTab = useSignal<StatusTab>("all");
  const scopeFilter = useSignal<string>("__all__"); // "__all__", "__global__", or mailbox_id

  // Row / Dry-run / History state
  const runningId = useSignal<string | null>(null);
  const testingId = useSignal<string | null>(null);
  const testingAll = useSignal(false);
  const dryRunResults = useSignal<InboxRuleExecution[] | null>(null);
  const dryRunTitle = useSignal("");
  const executions = useSignal<InboxRuleExecution[]>([]);
  const confirmDeleteId = useSignal<string | null>(null);

  // Fix feedback modal state
  const fixOpen = useSignal(false);
  const fixTarget = useSignal<InboxRuleExecution | null>(null);
  const fixNote = useSignal("");
  const fixScope = useSignal<"exclude_sender" | "exclude_domain" | "include_sender" | "include_domain">("exclude_sender");
  const fixRestoreInbox = useSignal(true);
  const fixing = useSignal(false);

  // SlideOver create/edit state
  const formOpen = useSignal(false);
  const editingRule = useSignal<InboxRule | null>(null);
  const fName = useSignal("");
  const fMailboxId = useSignal("");
  const fPrompt = useSignal("");
  const fActionsJson = useSignal("[]");
  const fFromContains = useSignal("");
  const fToContains = useSignal("");
  const fSubjectContains = useSignal("");
  const fDomain = useSignal("");
  const fMatchMode = useSignal<"hybrid" | "static" | "ai">("hybrid");
  const fApplyToThreads = useSignal(false);
  const fContinueMatching = useSignal(false);
  const fLearnedJson = useSignal("{}");
  const saving = useSignal(false);

  const loadData = $(async (force = false) => {
    const pid = ctx.activeProfileId.value;
    if (!pid) return;

    inboxListRuleRuns()
      .then((runs) => {
        const map: Record<string, InboxRuleLastRun> = {};
        for (const r of runs) map[r.rule_id] = r;
        lastRuns.value = map;
      })
      .catch(() => { /* ignore */ });

    inboxListRuleExecutions(undefined, 80)
      .then((rows) => {
        executions.value = rows;
      })
      .catch(() => { /* ignore */ });

    if (!force && rulesSessionCache.rules && rulesSessionCache.profileId === pid) {
      rules.value = rulesSessionCache.rules;
      mailboxes.value = rulesSessionCache.mailboxes ?? [];
      loading.value = false;
      return;
    }

    loading.value = true;
    error.value = null;
    const [ruleRes, mbRes] = await Promise.all([
      safeInvoke<InboxRule[] | null>("inbox_list_rules", { mailboxId: null }, null, 2000),
      safeInvoke<InboxMailbox[] | null>("inbox_list_mailboxes", undefined, null, 2000),
    ]);

    if (ruleRes !== null) {
      rulesSessionCache.rules = ruleRes;
      rulesSessionCache.mailboxes = mbRes ?? [];
      rulesSessionCache.profileId = pid;
      rules.value = ruleRes;
      mailboxes.value = mbRes ?? [];
    } else {
      error.value = "Failed to load rules.";
    }
    loading.value = false;
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const pid = track(() => ctx.activeProfileId.value);
    if (!pid) return;
    await loadData(false);
  });

  const mailboxAddressMap = useComputed$(() => {
    const map: Record<string, string> = {};
    for (const mb of mailboxes.value) map[mb.id] = mb.address;
    return map;
  });

  const statusCounts = useComputed$(() => {
    let enabled = 0;
    let disabled = 0;
    for (const r of rules.value) {
      if (r.is_enabled) enabled++;
      else disabled++;
    }
    return { all: rules.value.length, enabled, disabled };
  });

  const globalCount = useComputed$(() => rules.value.filter((r) => !r.mailbox_id).length);

  const filtered = useComputed$(() => {
    const q = searchQuery.value.trim().toLowerCase();
    return rules.value.filter((r) => {
      if (statusTab.value === "enabled" && !r.is_enabled) return false;
      if (statusTab.value === "disabled" && r.is_enabled) return false;
      if (scopeFilter.value === "__global__" && r.mailbox_id) return false;
      if (scopeFilter.value !== "__all__" && scopeFilter.value !== "__global__" && r.mailbox_id !== scopeFilter.value) {
        return false;
      }
      if (q) {
        const hay = `${r.name || ""} ${r.prompt} ${r.actions_json}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  const openCreateForm = $(() => {
    editingRule.value = null;
    fName.value = "";
    fMailboxId.value =
      scopeFilter.value !== "__all__" && scopeFilter.value !== "__global__" ? scopeFilter.value : "";
    fPrompt.value = "";
    fActionsJson.value = "[]";
    fFromContains.value = "";
    fToContains.value = "";
    fSubjectContains.value = "";
    fDomain.value = "";
    fMatchMode.value = "hybrid";
    fApplyToThreads.value = false;
    fContinueMatching.value = false;
    fLearnedJson.value = "{}";
    formOpen.value = true;
  });

  const openEditForm = $((rule: InboxRule) => {
    editingRule.value = rule;
    fName.value = rule.name || "";
    fMailboxId.value = rule.mailbox_id || "";
    fPrompt.value = rule.prompt;
    fActionsJson.value = rule.actions_json || "[]";
    const c = parseConditionsForm(rule.conditions_json);
    fFromContains.value = c.static_conds.from_contains;
    fToContains.value = c.static_conds.to_contains;
    fSubjectContains.value = c.static_conds.subject_contains;
    fDomain.value = c.static_conds.domain;
    fMatchMode.value = c.match_mode;
    fApplyToThreads.value = c.apply_to_threads;
    fContinueMatching.value = c.continue_matching;
    fLearnedJson.value = rule.learned_patterns_json || "{}";
    formOpen.value = true;
  });

  const handleToggle = $(async (rule: InboxRule) => {
    try {
      const updated = await inboxUpdateRule(rule.id, { isEnabled: rule.is_enabled ? 0 : 1 });
      const list = rules.value.map((r) => (r.id === rule.id ? updated : r));
      rules.value = list;
      rulesSessionCache.rules = list;
    } catch (e: any) {
      error.value = e?.message ?? "Failed to update rule.";
    }
  });

  const handleDelete = $(async (id: string) => {
    try {
      await inboxDeleteRule(id);
      const list = rules.value.filter((r) => r.id !== id);
      rules.value = list;
      rulesSessionCache.rules = list;
      confirmDeleteId.value = null;
      notice.value = "Rule deleted.";
    } catch (e: any) {
      error.value = e?.message ?? "Failed to delete rule.";
    }
  });

  const handleSave = $(async () => {
    const hasStatic =
      fFromContains.value.trim() ||
      fToContains.value.trim() ||
      fSubjectContains.value.trim() ||
      fDomain.value.trim();
    if (!fPrompt.value.trim() && !hasStatic) return;
    let parsedJson = "[]";
    try {
      const parsed = JSON.parse(fActionsJson.value.trim() || "[]");
      parsedJson = JSON.stringify(Array.isArray(parsed) ? parsed : [parsed]);
    } catch {
      error.value = "Actions JSON is not valid JSON.";
      return;
    }

    const condJson = JSON.stringify({
      static: {
        from_contains: fFromContains.value.trim(),
        to_contains: fToContains.value.trim(),
        subject_contains: fSubjectContains.value.trim(),
        domain: fDomain.value.trim(),
      },
      match_mode: fMatchMode.value,
      apply_to_threads: fApplyToThreads.value,
      continue_matching: fContinueMatching.value,
      preset_type: editingRule.value ? parseConditionsForm(editingRule.value.conditions_json).preset_type : null,
    });

    saving.value = true;
    error.value = null;
    try {
      if (editingRule.value) {
        const updated = await inboxUpdateRule(editingRule.value.id, {
          name: fName.value.trim() || undefined,
          prompt: fPrompt.value.trim(),
          actionsJson: parsedJson,
          conditionsJson: condJson,
          learnedPatternsJson: fLearnedJson.value || "{}",
        });
        const list = rules.value.map((r) => (r.id === updated.id ? updated : r));
        rules.value = list;
        rulesSessionCache.rules = list;
        notice.value = `Updated rule "${updated.name || "Unnamed Rule"}".`;
      } else {
        const created = await inboxCreateRule({
          mailboxId: fMailboxId.value || undefined,
          name: fName.value.trim() || undefined,
          prompt: fPrompt.value.trim(),
          actionsJson: parsedJson,
          conditionsJson: condJson,
          learnedPatternsJson: fLearnedJson.value || "{}",
        });
        const list = [...rules.value, created];
        rules.value = list;
        rulesSessionCache.rules = list;
        notice.value = `Created rule "${created.name || "Unnamed Rule"}".`;
      }
      formOpen.value = false;
    } catch (e: any) {
      error.value = typeof e === "string" ? e : (e?.message ?? "Failed to save rule.");
    } finally {
      saving.value = false;
    }
  });

  const handleTestRule = $(async (rule: InboxRule) => {
    testingId.value = rule.id;
    error.value = null;
    try {
      const res = await inboxTestRuleDryRun(rule.id);
      dryRunResults.value = res;
      dryRunTitle.value = `Dry Run: ${rule.name || "Unnamed Rule"} (${res.filter((r) => r.matched === 1).length}/${res.length} matched)`;
      executions.value = await inboxListRuleExecutions(undefined, 80);
    } catch (e: any) {
      error.value = typeof e === "string" ? e : (e?.message ?? "Dry run failed.");
    } finally {
      testingId.value = null;
    }
  });

  const handleTestAll = $(async () => {
    testingAll.value = true;
    error.value = null;
    try {
      const res = await inboxTestAllRulesDryRun();
      dryRunResults.value = res;
      dryRunTitle.value = `Test All (Dry Run): ${res.filter((r) => r.matched === 1).length} matches across ${res.length} checks`;
      executions.value = await inboxListRuleExecutions(undefined, 80);
    } catch (e: any) {
      error.value = typeof e === "string" ? e : (e?.message ?? "Test All failed.");
    } finally {
      testingAll.value = false;
    }
  });

  const handleSubmitFix = $(async () => {
    if (!fixTarget.value || !fixNote.value.trim()) return;
    fixing.value = true;
    error.value = null;
    try {
      await inboxFixRuleExecution({
        executionId: fixTarget.value.id,
        fixNote: fixNote.value.trim(),
        patternScope: fixScope.value,
        restoreToInbox: fixRestoreInbox.value,
      });
      notice.value = "Saved learned pattern & updated rule.";
      fixOpen.value = false;
      fixTarget.value = null;
      fixNote.value = "";
      await loadData(true);
    } catch (e: any) {
      error.value = typeof e === "string" ? e : (e?.message ?? "Failed to apply fix.");
    } finally {
      fixing.value = false;
    }
  });

  const removeLearnedPattern = $((bucket: keyof LearnedPatternsForm, val: string) => {
    const lp = parseLearnedForm(fLearnedJson.value);
    lp[bucket] = lp[bucket].filter((x) => x !== val);
    fLearnedJson.value = JSON.stringify(lp);
  });

  const handleRunNow = $(async (ruleId: string) => {
    runningId.value = ruleId;
    notice.value = null;
    error.value = null;
    try {
      const res = await inboxRunRuleNow(ruleId);
      notice.value = `Scanned ${res.scanned} threads: ${res.matched} matched, ${res.actions_executed} actions, ${res.approvals_queued} approvals.`;
      const runs = await inboxListRuleRuns();
      const map: Record<string, InboxRuleLastRun> = {};
      for (const r of runs) map[r.rule_id] = r;
      lastRuns.value = map;
    } catch (e: any) {
      error.value = e?.message ?? "Failed to run rule.";
    } finally {
      runningId.value = null;
    }
  });

  const appendPresetAction = $((entry: Record<string, unknown>) => {
    try {
      const current = JSON.parse(fActionsJson.value.trim() || "[]");
      const arr = Array.isArray(current) ? current : [];
      arr.push(entry);
      fActionsJson.value = JSON.stringify(arr, null, 2);
    } catch {
      fActionsJson.value = JSON.stringify([entry], null, 2);
    }
  });

  const scopeOptions: InboxSelectOption[] = [
    { value: "__all__", label: `All Scopes (${rules.value.length})`, icon: "mailbox" },
    { value: "__global__", label: `Global (${globalCount.value})`, icon: "globe" },
    ...mailboxes.value.map((mb) => ({
      value: mb.id,
      label: mb.address,
      icon: "mail" as const,
    })),
  ];

  return (
    <div class="rul-page">
      {/* Topbar — matches Inbox index + Rules|History toggle + Test All */}
      <div class="page-topbar">
        <div class="topbar-left">
          <div class="view-toggle" role="tablist" aria-label="View mode">
            <button
              type="button"
              class={`view-toggle-btn ${viewMode.value === "rules" ? "active" : ""}`}
              onClick$={() => { viewMode.value = "rules"; }}
            >
              <LuSlidersHorizontal style="width:0.8rem;height:0.8rem;" stroke-width="1.25" />
              Rules
            </button>
            <button
              type="button"
              class={`view-toggle-btn ${viewMode.value === "history" ? "active" : ""}`}
              onClick$={() => { viewMode.value = "history"; }}
            >
              <LuHistory style="width:0.8rem;height:0.8rem;" stroke-width="1.25" />
              History ({executions.value.length})
            </button>
          </div>

          <div class="filter-select-slot">
            <InboxSelectPopover
              fullWidth
              value={scopeFilter.value}
              options={scopeOptions}
              ariaLabel="Filter by mailbox scope"
              onChange$={(val) => { scopeFilter.value = val; }}
            />
          </div>

          <div class="search-wrap">
            <LuSearch class="search-icon" stroke-width="1.25" />
            <input
              type="text"
              class="search-input"
              placeholder="Search rules by name, prompt, or action…"
              value={searchQuery.value}
              onInput$={(e) => { searchQuery.value = (e.target as HTMLInputElement).value; }}
            />
            {searchQuery.value && (
              <button
                type="button"
                class="search-clear"
                title="Clear search"
                onClick$={() => { searchQuery.value = ""; }}
              >
                <LuX style="width:0.85rem;height:0.85rem;" />
              </button>
            )}
          </div>
        </div>

        <div class="topbar-actions">
          <button
            type="button"
            class="btn-action"
            disabled={testingAll.value}
            onClick$={handleTestAll}
            title="Preview all enabled rules against recent mail without making changes"
          >
            <LuFlaskConical style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
            {testingAll.value ? "Testing…" : "Test All"}
          </button>
          <button
            type="button"
            class="btn-action"
            onClick$={() => loadData(true)}
            title="Refresh rules and history"
          >
            <LuRefreshCw style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
          </button>
          <button
            type="button"
            class="btn-action"
            onClick$={openCreateForm}
          >
            <LuPlus style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
            New Rule
          </button>
        </div>
      </div>

      {/* Body */}
      <div class="page-body">
        <aside class="folders-sidebar">
          <div class="sidebar-section-label">Status</div>
          <button
            type="button"
            class="folder-btn"
            data-active={statusTab.value === "all" ? "true" : "false"}
            onClick$={() => { statusTab.value = "all"; }}
          >
            <span class="folder-left">
              <LuSlidersHorizontal style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
              <span class="folder-label">All Rules</span>
            </span>
            <span class="folder-count">{statusCounts.value.all}</span>
          </button>
          <button
            type="button"
            class="folder-btn"
            data-active={statusTab.value === "enabled" ? "true" : "false"}
            onClick$={() => { statusTab.value = "enabled"; }}
          >
            <span class="folder-left">
              <span class="state-dot" style="background: var(--success);" />
              <span class="folder-label">Enabled</span>
            </span>
            <span class="folder-count">{statusCounts.value.enabled}</span>
          </button>
          <button
            type="button"
            class="folder-btn"
            data-active={statusTab.value === "disabled" ? "true" : "false"}
            onClick$={() => { statusTab.value = "disabled"; }}
          >
            <span class="folder-left">
              <span class="state-dot" style="background: var(--text-secondary);" />
              <span class="folder-label">Disabled</span>
            </span>
            <span class="folder-count">{statusCounts.value.disabled}</span>
          </button>

          <div class="sidebar-section-label">Mailbox Scope</div>
          <button
            type="button"
            class="folder-btn"
            data-active={scopeFilter.value === "__all__" ? "true" : "false"}
            onClick$={() => { scopeFilter.value = "__all__"; }}
          >
            <span class="folder-left">
              <span class="folder-label">All Scopes</span>
            </span>
            <span class="folder-count">{rules.value.length}</span>
          </button>
          <button
            type="button"
            class="folder-btn"
            data-active={scopeFilter.value === "__global__" ? "true" : "false"}
            onClick$={() => { scopeFilter.value = "__global__"; }}
          >
            <span class="folder-left">
              <LuGlobe style="width:0.82rem;height:0.82rem;" stroke-width="1.25" />
              <span class="folder-label">Global</span>
            </span>
            <span class="folder-count">{globalCount.value}</span>
          </button>
          {mailboxes.value.map((mb) => {
            const cnt = rules.value.filter((r) => r.mailbox_id === mb.id).length;
            return (
              <button
                key={mb.id}
                type="button"
                class="folder-btn"
                data-active={scopeFilter.value === mb.id ? "true" : "false"}
                onClick$={() => { scopeFilter.value = mb.id; }}
              >
                <span class="folder-left">
                  <LuMailbox style="width:0.82rem;height:0.82rem;" stroke-width="1.25" />
                  <span class="folder-label">{mb.address}</span>
                </span>
                {cnt > 0 && <span class="folder-count">{cnt}</span>}
              </button>
            );
          })}
        </aside>

        <section class="main-panel">
          <div class="tabs-bar">
            <div class="tabs">
              {(
                [
                  { key: "all", label: "All Rules", count: statusCounts.value.all },
                  { key: "enabled", label: "Enabled", count: statusCounts.value.enabled },
                  { key: "disabled", label: "Disabled", count: statusCounts.value.disabled },
                ] as { key: StatusTab; label: string; count: number }[]
              ).map((tb) => (
                <button
                  key={tb.key}
                  type="button"
                  class="tab"
                  data-active={statusTab.value === tb.key ? "true" : "false"}
                  onClick$={() => { statusTab.value = tb.key; }}
                >
                  <span>{tb.label}</span>
                  {tb.count > 0 && <span class="tab-count">{tb.count}</span>}
                </button>
              ))}
            </div>
            <span class="tabs-meta">{filtered.value.length} shown</span>
          </div>

          {error.value && (
            <div class="banner banner-error">
              <span>{error.value}</span>
              <button type="button" class="banner-close" onClick$={() => { error.value = null; }}>
                <LuX style="width:0.85rem;height:0.85rem;" />
              </button>
            </div>
          )}

          {notice.value && (
            <div class="banner">
              <span>{notice.value}</span>
              <button type="button" class="banner-close" onClick$={() => { notice.value = null; }}>
                <LuX style="width:0.85rem;height:0.85rem;" />
              </button>
            </div>
          )}

          {dryRunResults.value && (
            <div class="dryrun-box">
              <div class="dryrun-head">
                <span>{dryRunTitle.value}</span>
                <button
                  type="button"
                  class="btn-row"
                  onClick$={() => { dryRunResults.value = null; }}
                >
                  Close Preview
                </button>
              </div>
              {dryRunResults.value.slice(0, 8).map((dr) => (
                <div key={dr.id} class="rul-last-run" style="justify-content:space-between;width:100%;">
                  <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                    <strong>{dr.matched ? "MATCH" : "skip"}</strong> · {dr.rule_name || "Rule"} · {dr.from_addr || ""} — {dr.subject || dr.thread_id} ({dr.reason || ""})
                  </span>
                  <span class="chip">{parseActionsSummary(dr.actions_json).join(", ") || "no action"}</span>
                </div>
              ))}
            </div>
          )}

          <div class="list-scroll">
            {viewMode.value === "history" ? (
              executions.value.length === 0 ? (
                <div class="empty-state">
                  <LuHistory style="width:1.75rem;height:1.75rem;opacity:0.6;" stroke-width="1.25" />
                  <h3>No rule executions yet</h3>
                  <span>Run or Dry-Run a rule to inspect per-message evaluations and teach fixes.</span>
                </div>
              ) : (
                executions.value.map((ex) => {
                  const acts = parseActionsSummary(ex.actions_json);
                  return (
                    <div key={ex.id} class="rul-row">
                      <div class="rul-info">
                        <div class="rul-title-row">
                          <p class="rul-name">{ex.subject || ex.thread_id}</p>
                          <span class="chip">{ex.rule_name || ex.rule_id}</span>
                          {ex.is_dry_run === 1 && <span class="chip">Dry Run</span>}
                          <span class="chip">{ex.status === "fixed" ? "Fixed" : ex.matched ? "Matched" : "Skipped"}</span>
                          {acts.map((a, idx) => (
                            <span key={`${ex.id}-${idx}`} class="chip">{a}</span>
                          ))}
                        </div>
                        <p class="rul-prompt">
                          {ex.from_addr ? `From: ${ex.from_addr} · ` : ""}
                          {ex.reason || ""}
                          {ex.fix_note ? ` · Fix: ${ex.fix_note}` : ""}
                        </p>
                      </div>
                      <div class="rul-actions">
                        <button
                          type="button"
                          class="btn-row"
                          onClick$={() => {
                            fixTarget.value = ex;
                            fixScope.value = ex.matched ? "exclude_sender" : "include_sender";
                            fixRestoreInbox.value = ex.matched === 1;
                            fixNote.value = "";
                            fixOpen.value = true;
                          }}
                        >
                          <LuWrench style="width:0.75rem;height:0.75rem;" />
                          Fix
                        </button>
                      </div>
                    </div>
                  );
                })
              )
            ) : loading.value ? (
              <div class="empty-state">Loading rules…</div>
            ) : filtered.value.length === 0 ? (
              <div class="empty-state">
                <LuSlidersHorizontal style="width:1.75rem;height:1.75rem;opacity:0.6;" stroke-width="1.25" />
                <h3>{rules.value.length === 0 ? "No triage rules yet" : "No matching rules"}</h3>
                <span>
                  {rules.value.length === 0
                    ? "Write plain-English rules so BusinessKit labels, archives, or drafts replies automatically."
                    : "Try clearing your search or switching scope filters."}
                </span>
                {rules.value.length === 0 && (
                  <button
                    type="button"
                    class="btn-action"
                    style="margin-top:0.4rem;"
                    onClick$={openCreateForm}
                  >
                    <LuPlus style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
                    New Rule
                  </button>
                )}
              </div>
            ) : (
              filtered.value.map((rule) => {
                const lr = lastRuns.value[rule.id];
                const actions = parseActionsSummary(rule.actions_json);
                const scopeLabel = rule.mailbox_id
                  ? mailboxAddressMap.value[rule.mailbox_id] || rule.mailbox_id
                  : "Global";
                return (
                  <div key={rule.id} class="rul-row">
                    <label class="switch" title={rule.is_enabled ? "Enabled — click to pause" : "Disabled — click to enable"}>
                      <input
                        type="checkbox"
                        checked={rule.is_enabled === 1}
                        onChange$={() => handleToggle(rule)}
                      />
                      <span class="slider" />
                    </label>

                    <div class="rul-info">
                      <div class="rul-title-row">
                        <p class="rul-name">{rule.name || "Unnamed Rule"}</p>
                        <span class="chip">
                          {rule.mailbox_id ? <LuMailbox style="width:0.68rem;height:0.68rem;" /> : <LuGlobe style="width:0.68rem;height:0.68rem;" />}
                          {scopeLabel}
                        </span>
                        {actions.map((act, idx) => (
                          <span key={`${rule.id}-act-${idx}`} class="chip">
                            {act}
                          </span>
                        ))}
                      </div>

                      <p class="rul-prompt">{rule.prompt}</p>

                      {lr && (
                        <div class="rul-last-run">
                          {lr.status === "error" || lr.error ? (
                            <LuAlertCircle style="width:0.75rem;height:0.75rem;color:var(--error);" />
                          ) : (
                            <LuCheckCircle2 style="width:0.75rem;height:0.75rem;color:var(--success);" />
                          )}
                          <span>
                            Last run {new Date(lr.created_at * 1000).toLocaleString()}
                            {lr.output || lr.error ? ` — ${lr.output || lr.error}` : ""}
                          </span>
                        </div>
                      )}
                    </div>

                    <div class="rul-actions">
                      <button
                        type="button"
                        class="btn-row"
                        disabled={testingId.value === rule.id}
                        onClick$={() => handleTestRule(rule)}
                        title="Dry-run preview without modifying mail"
                      >
                        <LuFlaskConical style="width:0.75rem;height:0.75rem;" />
                        {testingId.value === rule.id ? "Testing…" : "Test"}
                      </button>
                      <button
                        type="button"
                        class="btn-row"
                        disabled={runningId.value === rule.id}
                        onClick$={() => handleRunNow(rule.id)}
                      >
                        <LuPlay style="width:0.75rem;height:0.75rem;" />
                        {runningId.value === rule.id ? "Running…" : "Run now"}
                      </button>
                      <button
                        type="button"
                        class="btn-row btn-row-icon"
                        title="Edit rule"
                        onClick$={() => openEditForm(rule)}
                      >
                        <LuPencil style="width:0.75rem;height:0.75rem;" />
                      </button>
                      {confirmDeleteId.value === rule.id ? (
                        <>
                          <button
                            type="button"
                            class="btn-row btn-row-danger"
                            onClick$={() => handleDelete(rule.id)}
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            class="btn-row btn-row-icon"
                            onClick$={() => { confirmDeleteId.value = null; }}
                            title="Cancel"
                          >
                            <LuX style="width:0.75rem;height:0.75rem;" />
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          class="btn-row btn-row-icon btn-row-danger"
                          title="Delete rule"
                          onClick$={() => { confirmDeleteId.value = rule.id; }}
                        >
                          <LuTrash2 style="width:0.75rem;height:0.75rem;" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Create / Edit Rule SlideOver */}
      <SlideOver
        open={formOpen}
        title={editingRule.value ? "Edit Rule" : "New Triage Rule"}
        subtitle="Plain-English matching & automated actions"
        width="480px"
        icon="code"
      >
        <div class="form-stack">
          <div class="field">
            <label class="field-label">Rule Name</label>
            <input
              type="text"
              class="field-input"
              placeholder="e.g. Auto-archive newsletters"
              value={fName.value}
              onInput$={(e) => { fName.value = (e.target as HTMLInputElement).value; }}
            />
          </div>

          {!editingRule.value && (
            <div class="field">
              <label class="field-label">Mailbox Scope</label>
              <select
                class="field-select"
                value={fMailboxId.value}
                onChange$={(e) => { fMailboxId.value = (e.target as HTMLSelectElement).value; }}
              >
                <option value="">Global — all mailboxes</option>
                {mailboxes.value.map((mb) => (
                  <option key={mb.id} value={mb.id}>{mb.address}</option>
                ))}
              </select>
            </div>
          )}

          <div class="field">
            <label class="field-label">Plain-English AI Condition</label>
            <textarea
              class="field-textarea"
              placeholder="If the email is a marketing newsletter or receipt, label it Newsletter and mark as done."
              value={fPrompt.value}
              onInput$={(e) => { fPrompt.value = (e.target as HTMLTextAreaElement).value; }}
            />
          </div>

          <div class="grid-2">
            <div class="field">
              <label class="field-label">Static: From contains</label>
              <input
                type="text"
                class="field-input"
                placeholder="e.g. billing@ or stripe"
                value={fFromContains.value}
                onInput$={(e) => { fFromContains.value = (e.target as HTMLInputElement).value; }}
              />
            </div>
            <div class="field">
              <label class="field-label">Static: Domain</label>
              <input
                type="text"
                class="field-input"
                placeholder="e.g. stripe.com"
                value={fDomain.value}
                onInput$={(e) => { fDomain.value = (e.target as HTMLInputElement).value; }}
              />
            </div>
          </div>

          <div class="grid-2">
            <div class="field">
              <label class="field-label">Static: Subject contains</label>
              <input
                type="text"
                class="field-input"
                placeholder="e.g. Invoice #"
                value={fSubjectContains.value}
                onInput$={(e) => { fSubjectContains.value = (e.target as HTMLInputElement).value; }}
              />
            </div>
            <div class="field">
              <label class="field-label">Static: To contains</label>
              <input
                type="text"
                class="field-input"
                placeholder="e.g. support@acme.com"
                value={fToContains.value}
                onInput$={(e) => { fToContains.value = (e.target as HTMLInputElement).value; }}
              />
            </div>
          </div>

          <div class="grid-2">
            <div class="field">
              <label class="field-label">Evaluation Mode</label>
              <select
                class="field-select"
                value={fMatchMode.value}
                onChange$={(e) => {
                  const v = (e.target as HTMLSelectElement).value;
                  fMatchMode.value = v === "static" || v === "ai" ? v : "hybrid";
                }}
              >
                <option value="hybrid">Hybrid (Static + AI)</option>
                <option value="static">Static Only ($0 LLM)</option>
                <option value="ai">AI Only</option>
              </select>
            </div>
            <div class="field" style="justify-content:flex-end;gap:0.45rem;">
              <label class="toggle-check">
                <input
                  type="checkbox"
                  checked={fApplyToThreads.value}
                  onChange$={(e) => { fApplyToThreads.value = (e.target as HTMLInputElement).checked; }}
                />
                Apply to whole thread
              </label>
              <label class="toggle-check">
                <input
                  type="checkbox"
                  checked={fContinueMatching.value}
                  onChange$={(e) => { fContinueMatching.value = (e.target as HTMLInputElement).checked; }}
                />
                Continue matching next rules
              </label>
            </div>
          </div>

          <div class="field">
            <label class="field-label">Quick Action Presets (Safe Tiered)</label>
            <div class="presets-row">
              {ACTION_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  class="preset-chip"
                  onClick$={() => appendPresetAction(preset.entry)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <div style="font-size:0.72rem;color:var(--text-tertiary);margin-top:0.25rem;line-height:1.4;">
              Auto-File R2 skips executables, archives (.zip/.rar/.7z) &amp; HTML/SVG, enforces 10 MB/file &amp; 50 files / 100 MB daily caps; background sync only considers Primary/Updates threads; attachments are not malware-scanned.
            </div>
          </div>

          <div class="field">
            <label class="field-label">Actions JSON</label>
            <textarea
              class="field-textarea field-mono"
              placeholder='[{"action":"archive"}]'
              value={fActionsJson.value}
              onInput$={(e) => { fActionsJson.value = (e.target as HTMLTextAreaElement).value; }}
            />
          </div>

          {(() => {
            const lp = parseLearnedForm(fLearnedJson.value);
            const hasAny =
              lp.exclude_senders.length +
              lp.exclude_domains.length +
              lp.include_senders.length +
              lp.include_domains.length >
              0;
            if (!hasAny) return null;
            return (
              <div class="field">
                <label class="field-label">Learned Patterns</label>
                <div class="presets-row">
                  {lp.exclude_senders.map((s) => (
                    <span key={`ex-s-${s}`} class="learned-pill">
                      Exclude: {s}
                      <button type="button" onClick$={() => removeLearnedPattern("exclude_senders", s)}>
                        <LuX style="width:0.7rem;height:0.7rem;" />
                      </button>
                    </span>
                  ))}
                  {lp.exclude_domains.map((d) => (
                    <span key={`ex-d-${d}`} class="learned-pill">
                      Exclude domain: {d}
                      <button type="button" onClick$={() => removeLearnedPattern("exclude_domains", d)}>
                        <LuX style="width:0.7rem;height:0.7rem;" />
                      </button>
                    </span>
                  ))}
                  {lp.include_senders.map((s) => (
                    <span key={`in-s-${s}`} class="learned-pill">
                      Include: {s}
                      <button type="button" onClick$={() => removeLearnedPattern("include_senders", s)}>
                        <LuX style="width:0.7rem;height:0.7rem;" />
                      </button>
                    </span>
                  ))}
                  {lp.include_domains.map((d) => (
                    <span key={`in-d-${d}`} class="learned-pill">
                      Include domain: {d}
                      <button type="button" onClick$={() => removeLearnedPattern("include_domains", d)}>
                        <LuX style="width:0.7rem;height:0.7rem;" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            );
          })()}

          <div class="form-footer">
            <button
              type="button"
              class="btn-action"
              onClick$={() => { formOpen.value = false; }}
            >
              Cancel
            </button>
            <button
              type="button"
              class="btn-action"
              disabled={
                saving.value ||
                (!fPrompt.value.trim() &&
                  !fFromContains.value.trim() &&
                  !fToContains.value.trim() &&
                  !fSubjectContains.value.trim() &&
                  !fDomain.value.trim())
              }
              onClick$={handleSave}
            >
              {saving.value ? "Saving…" : editingRule.value ? "Save Changes" : "Create Rule"}
            </button>
          </div>
        </div>
      </SlideOver>

      <SlideOver
        open={fixOpen}
        title="Teach Rule (Fix)"
        subtitle={fixTarget.value?.subject || fixTarget.value?.from_addr || "Update learned patterns"}
        width="440px"
        icon="code"
      >
        <div class="form-stack">
          <div class="field">
            <label class="field-label">Pattern Action</label>
            <select
              class="field-select"
              value={fixScope.value}
              onChange$={(e) => {
                fixScope.value = (e.target as HTMLSelectElement).value as any;
              }}
            >
              <option value="exclude_sender">Never match this sender</option>
              <option value="exclude_domain">Never match this sender domain</option>
              <option value="include_sender">Always match this sender</option>
              <option value="include_domain">Always match this sender domain</option>
            </select>
          </div>
          <div class="field">
            <label class="field-label">What should the AI have done?</label>
            <textarea
              class="field-textarea"
              placeholder="e.g. This is an active client thread — never archive emails from this sender."
              value={fixNote.value}
              onInput$={(e) => { fixNote.value = (e.target as HTMLTextAreaElement).value; }}
            />
          </div>
          <label class="toggle-check">
            <input
              type="checkbox"
              checked={fixRestoreInbox.value}
              onChange$={(e) => { fixRestoreInbox.value = (e.target as HTMLInputElement).checked; }}
            />
            Restore email to Inbox (and sync to Gmail/Outlook)
          </label>
          <div class="form-footer">
            <button type="button" class="btn-action" onClick$={() => { fixOpen.value = false; }}>
              Cancel
            </button>
            <button
              type="button"
              class="btn-action"
              disabled={fixing.value || !fixNote.value.trim()}
              onClick$={handleSubmitFix}
            >
              {fixing.value ? "Saving…" : "Apply Fix"}
            </button>
          </div>
        </div>
      </SlideOver>
    </div>
  );
});

// src/routes/dashboard/inbox/mailboxes/index.tsx
//
// WHAT: Mailboxes management route — mirrors main Inbox layout & polish.
//       Real provider SVG logos (Gmail, Outlook, Cloudflare), sidebar filters,
//       Human/General & Agent tabs, single-line chip strip, DNS banner,
//       Policy & Warmup SlideOver, MailboxSetupWizard.
//       Mobile topbar: Row 1 = Provider + Status (50/50) | Row 2 = 3 equal buttons | Row 3 = Full-width search.
//
// HOW:  Pure Qwik SSG. All data loaded in useVisibleTask$ with module-level session cache.
//       safeInvoke timeouts on all IPC calls. Stroke-only uniform buttons.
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
  LuMailbox,
  LuSearch,
  LuX,
  LuRefreshCw,
  LuPlus,
  LuShieldCheck,
  LuSlidersHorizontal,
  LuTrash2,
  LuCheckCircle2,
  LuAlertCircle,
  LuBot,
  LuUser,
  LuFlame,
  LuServer,
  LuCornerUpRight,
  LuPause,
} from "@qwikest/icons/lucide";
import cfLogoRaw from "~/assets/cloudflare.svg?raw";
import type {
  InboxMailbox,
  InboxDnsCheckResult,
  InboxMailboxKind,
  InboxMailboxPurpose,
  InboxAgentAccess,
  InboxPolicy,
  InboxWarmupStatus,
} from "~/lib/types";
import {
  inboxSyncMailbox,
  inboxCheckDns,
  inboxDeleteMailbox,
  inboxUpdateMailbox,
  inboxSetMailboxPolicy,
  inboxSetWarmupSchedule,
  inboxTickWarmup,
  inboxGetWarmupStatus,
  inboxPurgeRaw,
} from "~/lib/ipc";
import { useAppContext } from "~/lib/app-context";
import { safeInvoke } from "~/components/insights/types";
import { MailboxSetupWizard, InboxSelectPopover, type InboxSelectOption } from "~/components/inbox";
import { SlideOver } from "~/components/SlideOver";

// ── Real provider SVGs ────────────────────────────────────────────────────────

const wrapIcon = (svg: string) =>
  svg.replace("<svg ", '<svg style="width:100%;height:100%;display:block;" ');

const CF_SVG = wrapIcon(cfLogoRaw);

const GMAIL_SVG = wrapIcon(
  `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M20 18h-2V9.25L12 13 6 9.25V18H4V6h1.2l6.8 4.25L18.8 6H20v12z" fill="#EA4335"/><path d="M4 6v12h2V9.25L4 6z" fill="#4285F4"/><path d="M20 6v12h-2V9.25L20 6z" fill="#34A853"/><path d="M6 9.25L12 13l6-3.75V6l-6 3.75L6 6v3.25z" fill="#FBBC05"/></svg>`
);

const OUTLOOK_SVG = wrapIcon(
  `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="5" width="18" height="14" rx="2" fill="#0078D4"/><path d="M3 7l9 6 9-6" stroke="#fff" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
);

// ── Module-level session cache ────────────────────────────────────────────────

const mailboxesSessionCache: {
  data: InboxMailbox[] | null;
  profileId: string | null;
} = {
  data: null,
  profileId: null,
};

type PurposeTab = "all" | "general" | "agent";
type KindFilter = "all" | InboxMailboxKind | "gmail_imap" | "custom_imap";
type ActiveFilter = "all" | "active" | "paused";

const KIND_LABELS: Record<string, string> = {
  gmail: "Gmail OAuth",
  gmail_imap: "Gmail IMAP",
  outlook: "Outlook",
  hosted: "Cloudflare Hosted",
  custom_imap: "Custom IMAP",
  alias: "Alias",
};

const ACCESS_LABELS: Record<string, string> = {
  none: "None",
  triage: "Triage",
  draft: "Draft",
  send_auto: "Auto Send",
};

const POLICY_LABELS: Record<string, string> = {
  open: "Open",
  allowlist: "Allowlist",
};

const STYLES = `
  .mbx-page {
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

  .mobile-selects-row {
    display: none;
  }

  .filter-select {
    height: 2rem;
    padding: 0 2rem 0 0.75rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    color: var(--text-primary);
    font-size: 0.8125rem;
    font-weight: 500;
    outline: none;
    cursor: pointer;
    appearance: none;
    background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%239ca3af' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e");
    background-repeat: no-repeat;
    background-position: right 0.6rem center;
    background-size: 0.9rem;
    width: 100%;
    box-sizing: border-box;
  }
  .filter-select:focus { border-color: var(--accent); }

  .search-wrap {
    position: relative;
    flex: 1;
    min-width: 12rem;
    max-width: 24rem;
    order: 1;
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
    justify-content: center;
  }
  .search-clear:hover { color: var(--text-primary); }

  .topbar-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-shrink: 0;
    order: 2;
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
    justify-content: center;
    gap: 0.375rem;
    transition: background 150ms ease, border-color 150ms ease;
    white-space: nowrap;
    box-sizing: border-box;
  }
  .btn-action:hover:not(:disabled) {
    background: var(--field-fill);
    border-color: var(--text-secondary);
  }
  .btn-action:disabled { opacity: 0.55; cursor: not-allowed; }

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

  .sidebar-logo {
    width: 1rem;
    height: 1rem;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .sidebar-logo-wide {
    width: 1.05rem;
    height: 0.85rem;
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
    flex-wrap: wrap;
  }
  .banner-error {
    background: var(--error-soft);
    color: var(--error);
  }

  .dns-pills {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    flex-wrap: wrap;
  }

  .dns-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.15rem 0.5rem;
    border-radius: 999px;
    font-size: 0.7rem;
    font-weight: 600;
    border: 1px solid var(--border);
  }
  .dns-pill[data-ok="true"] {
    background: var(--success-soft);
    color: var(--success);
    border-color: rgba(16, 185, 129, 0.3);
  }
  .dns-pill[data-ok="false"] {
    background: var(--error-soft);
    color: var(--error);
    border-color: rgba(239, 68, 68, 0.3);
  }

  .banner-close {
    background: none;
    border: none;
    color: var(--text-secondary);
    cursor: pointer;
    padding: 0.15rem;
    display: inline-flex;
    align-items: center;
  }
  .banner-close:hover { color: var(--text-primary); }

  .table-head {
    display: grid;
    grid-template-columns: minmax(12rem, 2fr) 7.5rem 6rem 6.5rem 5.5rem 5.5rem auto;
    padding: 0 1rem;
    height: 2.25rem;
    align-items: center;
    gap: 0.75rem;
    border-bottom: 1px solid var(--border);
    font-size: 0.68rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--text-secondary);
    flex-shrink: 0;
  }

  .list-scroll {
    flex: 1;
    overflow-y: auto;
  }

  .mbx-row {
    display: grid;
    grid-template-columns: minmax(12rem, 2fr) 7.5rem 6rem 6.5rem 5.5rem 5.5rem auto;
    padding: 0.7rem 1rem;
    border-bottom: 1px solid var(--border);
    align-items: center;
    gap: 0.75rem;
    transition: background 120ms ease;
  }
  .mbx-row:last-child { border-bottom: none; }
  .mbx-row:hover { background: var(--field-fill); }

  .mbx-meta-chips {
    display: contents;
  }

  .mbx-identity {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    min-width: 0;
    cursor: pointer;
  }
  .mbx-identity:hover .mbx-display {
    text-decoration: underline;
    color: var(--accent, var(--text-primary));
  }
  .mbx-logo-box {
    width: 1.875rem;
    height: 1.875rem;
    border-radius: 0.45rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    padding: 0.3rem;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--text-primary);
    flex-shrink: 0;
    box-sizing: border-box;
  }
  .mbx-name-col {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.08rem;
  }
  .mbx-display {
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .mbx-address {
    font-size: 0.72rem;
    font-family: var(--font-mono);
    color: var(--text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: 0.28rem;
    padding: 0.14rem 0.5rem;
    border-radius: 999px;
    font-size: 0.6875rem;
    font-weight: 500;
    border: 1px solid var(--border);
    background: var(--field-fill);
    color: var(--text-secondary);
    white-space: nowrap;
    width: fit-content;
    flex-shrink: 0;
  }
  .chip-agent {
    color: var(--text-primary);
    border-color: var(--border-strong, var(--border));
  }

  .status-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.18rem 0.55rem;
    border-radius: 999px;
    font-size: 0.7rem;
    font-weight: 600;
    border: 1px solid var(--border);
    cursor: pointer;
    background: var(--field-fill);
    color: var(--text-secondary);
    transition: opacity 120ms ease;
    width: fit-content;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .status-pill:hover { opacity: 0.85; }
  .status-pill[data-active="true"] {
    background: var(--success-soft);
    color: var(--success);
    border-color: rgba(16, 185, 129, 0.3);
  }

  .cap-text {
    font-size: 0.78rem;
    color: var(--text-secondary);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .row-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.35rem;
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

  .btn-row-icon {
    width: 2rem;
    padding: 0;
    justify-content: center;
  }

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

  /* SlideOver Policy Form */
  .form-stack {
    display: flex;
    flex-direction: column;
    gap: 1.15rem;
  }
  .form-section {
    display: flex;
    flex-direction: column;
    gap: 0.65rem;
    padding: 0.9rem;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--field-fill);
  }
  .section-label {
    margin: 0;
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-secondary);
    display: flex;
    align-items: center;
    gap: 0.35rem;
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }
  .field-label {
    font-size: 0.75rem;
    font-weight: 500;
    color: var(--text-secondary);
  }
  .field-input, .field-select {
    width: 100%;
    height: 2.125rem;
    padding: 0 0.65rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.8125rem;
    box-sizing: border-box;
    outline: none;
  }
  .field-input:focus, .field-select:focus { border-color: var(--accent); }
  .grid-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.65rem;
  }
  .grid-3 {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap: 0.5rem;
  }
  .form-hint {
    font-size: 0.72rem;
    color: var(--text-secondary);
    line-height: 1.4;
  }
  .form-footer {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.5rem;
    padding-top: 0.25rem;
  }

  @keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  .spin { animation: spin 0.9s linear infinite; }

  @media (max-width: 960px) {
    .folders-sidebar { display: none; }
    .page-topbar {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 0.5rem;
    }
    .mobile-selects-row {
      order: 1;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.5rem;
      width: 100%;
    }
    .topbar-actions {
      order: 2;
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 1fr);
      gap: 0.5rem;
      width: 100%;
    }
    .topbar-actions .btn-action {
      width: 100%;
      padding: 0 0.5rem;
      justify-content: center;
    }
    .search-wrap {
      order: 3;
      width: 100%;
      min-width: 0;
      max-width: none;
    }
    .table-head { display: none; }
    .mbx-row {
      grid-template-columns: 1fr;
      gap: 0.55rem;
      padding: 0.85rem 1rem;
    }
    .mbx-meta-chips {
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      gap: 0.35rem;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .mbx-meta-chips::-webkit-scrollbar { display: none; }
    .row-actions { justify-content: flex-start; flex-wrap: wrap; }
  }
`;

export default component$(() => {
  useStylesScoped$(STYLES);
  const ctx = useAppContext();

  const mailboxes = useSignal<InboxMailbox[]>([]);
  const loading = useSignal(true);
  const error = useSignal<string | null>(null);
  const notice = useSignal<string | null>(null);

  // Filters
  const searchQuery = useSignal("");
  const kindFilter = useSignal<KindFilter>("all");
  const purposeTab = useSignal<PurposeTab>("all");
  const activeFilter = useSignal<ActiveFilter>("all");

  // Row action state
  const syncingId = useSignal<string | null>(null);
  const syncingAll = useSignal(false);
  const confirmDeleteId = useSignal<string | null>(null);
  const dnsResult = useSignal<{ id: string; address: string; result: InboxDnsCheckResult } | null>(null);
  const showWizard = useSignal(false);

  // Policy & Warmup SlideOver state
  const policyOpen = useSignal(false);
  const editingMb = useSignal<InboxMailbox | null>(null);
  const fDisplayName = useSignal("");
  const fPurpose = useSignal<InboxMailboxPurpose>("general");
  const fAgentAccess = useSignal<InboxAgentAccess>("draft");
  const fInboundPolicy = useSignal<InboxPolicy>("open");
  const fOutboundPolicy = useSignal<InboxPolicy>("open");
  const fDailyCap = useSignal(50);
  const savingPolicy = useSignal(false);

  const fWarmupStart = useSignal(5);
  const fWarmupMax = useSignal(50);
  const fWarmupRamp = useSignal(5);
  const fIsActive = useSignal<number>(1);
  const warmupStatus = useSignal<InboxWarmupStatus | null>(null);
  const savingWarmup = useSignal(false);
  const tickingWarmup = useSignal(false);
  const purgingRaw = useSignal(false);

  // Edit SlideOver: live DNS & Cloudflare routing/deliverability controls (SOP-01)
  const editDnsResult = useSignal<InboxDnsCheckResult | null>(null);
  const checkingEditDns = useSignal(false);
  const fixingCfDns = useSignal(false);
  const loadingCfMeta = useSignal(false);
  const cfConnsEdit = useSignal<any[]>([]);
  const editCfZoneId = useSignal<string | null>(null);
  const editCfSubId = useSignal<string | null>(null);
  const editCfWorkers = useSignal<string[]>([]);
  const editCfRoutingMode = useSignal<"address" | "catch_all">("catch_all");
  const editCfRoutingAction = useSignal<"worker" | "forward">("worker");
  const editCfRoutingTarget = useSignal("");
  const savingCfRouting = useSignal(false);

  const loadMailboxes = $(async (force = false) => {
    const pid = ctx.activeProfileId.value;
    if (!pid) return;
    if (!force && mailboxesSessionCache.data && mailboxesSessionCache.profileId === pid) {
      mailboxes.value = mailboxesSessionCache.data;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = null;
    const result = await safeInvoke<InboxMailbox[] | null>("inbox_list_mailboxes", undefined, null, 2000);
    if (result !== null) {
      mailboxesSessionCache.data = result;
      mailboxesSessionCache.profileId = pid;
      mailboxes.value = result;
    } else {
      error.value = "Failed to load mailboxes.";
    }
    loading.value = false;
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const pid = track(() => ctx.activeProfileId.value);
    if (!pid) return;
    await loadMailboxes(false);
  });

  const countsByKind = useComputed$(() => {
    const m: Record<string, number> = {
      all: mailboxes.value.length,
      gmail: 0,
      gmail_imap: 0,
      outlook: 0,
      hosted: 0,
      custom_imap: 0,
      alias: 0,
    };
    for (const mb of mailboxes.value) {
      m[mb.kind] = (m[mb.kind] || 0) + 1;
    }
    return m;
  });

  const countsByPurpose = useComputed$(() => {
    let general = 0;
    let agent = 0;
    for (const mb of mailboxes.value) {
      if (mb.purpose === "agent") agent++;
      else general++;
    }
    return { all: mailboxes.value.length, general, agent };
  });

  const countsByStatus = useComputed$(() => {
    let active = 0;
    let paused = 0;
    for (const mb of mailboxes.value) {
      if (mb.is_active) active++;
      else paused++;
    }
    return { all: mailboxes.value.length, active, paused };
  });

  const filtered = useComputed$(() => {
    const q = searchQuery.value.trim().toLowerCase();
    return mailboxes.value.filter((mb) => {
      if (kindFilter.value !== "all" && mb.kind !== kindFilter.value) return false;
      if (purposeTab.value !== "all" && mb.purpose !== purposeTab.value) return false;
      if (activeFilter.value === "active" && !mb.is_active) return false;
      if (activeFilter.value === "paused" && mb.is_active) return false;
      if (q) {
        const hay = `${mb.address} ${mb.display_name || ""} ${mb.kind} ${mb.purpose}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  const handleSync = $(async (mb: InboxMailbox) => {
    syncingId.value = mb.id;
    notice.value = null;
    try {
      const count = await inboxSyncMailbox(mb.id);
      notice.value = `Synced ${mb.address}${typeof count === "number" ? ` (${count} new message${count === 1 ? "" : "s"})` : ""}.`;
    } catch (e: any) {
      error.value = e?.message ?? `Failed to sync ${mb.address}`;
    } finally {
      syncingId.value = null;
    }
  });

  const handleSyncAll = $(async () => {
    const targets = mailboxes.value.filter((m) => m.is_active && m.kind !== "alias");
    if (targets.length === 0) return;
    syncingAll.value = true;
    notice.value = null;
    try {
      let total = 0;
      await Promise.allSettled(
        targets.map(async (m) => {
          const n = await inboxSyncMailbox(m.id);
          if (typeof n === "number") total += n;
        })
      );
      notice.value = `Synced ${targets.length} active mailbox${targets.length === 1 ? "" : "es"} (${total} new messages).`;
    } finally {
      syncingAll.value = false;
    }
  });

  const handleDnsCheck = $(async (mb: InboxMailbox) => {
    dnsResult.value = null;
    error.value = null;
    try {
      const res = await inboxCheckDns(mb.id);
      dnsResult.value = { id: mb.id, address: mb.address, result: res };
    } catch (e: any) {
      error.value = e?.message ?? "DNS check failed.";
    }
  });

  const handleToggleActive = $(async (mb: InboxMailbox) => {
    const next = mb.is_active ? 0 : 1;
    try {
      const updated = await inboxUpdateMailbox(mb.id, { isActive: next });
      const list = mailboxes.value.map((m) => (m.id === mb.id ? updated : m));
      mailboxes.value = list;
      mailboxesSessionCache.data = list;
      notice.value = `${mb.address} ${next ? "activated" : "paused"}.`;
    } catch (e: any) {
      error.value = e?.message ?? "Failed to update mailbox status.";
    }
  });

  const handleDelete = $(async (id: string) => {
    try {
      await inboxDeleteMailbox(id);
      const list = mailboxes.value.filter((m) => m.id !== id);
      mailboxes.value = list;
      mailboxesSessionCache.data = list;
      confirmDeleteId.value = null;
      if (dnsResult.value?.id === id) dnsResult.value = null;
      notice.value = "Mailbox removed.";
    } catch (e: any) {
      error.value = e?.message ?? "Failed to delete mailbox.";
    }
  });

  const openPolicySlideOver = $(async (mb: InboxMailbox) => {
    editingMb.value = mb;
    fDisplayName.value = mb.display_name || "";
    fPurpose.value = mb.purpose;
    fAgentAccess.value = mb.agent_access;
    fInboundPolicy.value = mb.inbound_policy;
    fOutboundPolicy.value = mb.outbound_policy;
    fDailyCap.value = mb.daily_send_cap || 50;
    fIsActive.value = mb.is_active ? 1 : 0;
    fWarmupStart.value = Math.min(10, mb.daily_send_cap || 5);
    fWarmupMax.value = Math.max(50, mb.daily_send_cap || 50);
    fWarmupRamp.value = 5;
    warmupStatus.value = null;
    editDnsResult.value = null;
    editCfZoneId.value = null;
    editCfSubId.value = null;
    editCfWorkers.value = [];
    loadingCfMeta.value = mb.kind === "hosted";
    policyOpen.value = true;

    const [ws, dnsRes, connList, dep] = await Promise.all([
      inboxGetWarmupStatus(mb.id).catch(() => null),
      inboxCheckDns(mb.id).catch(() => null),
      safeInvoke<any[]>("list_connections", {}, [], 2000),
      safeInvoke<any>("get_deployment_status", {}, null as any, 2000),
    ]);
    if (ws) {
      warmupStatus.value = ws;
      if (ws.start_cap) fWarmupStart.value = ws.start_cap;
      if (ws.max_cap) fWarmupMax.value = ws.max_cap;
      if (ws.ramp_per_day) fWarmupRamp.value = ws.ramp_per_day;
    }
    if (dnsRes) {
      editDnsResult.value = dnsRes;
    }
    const cfs = (Array.isArray(connList) ? connList : []).filter(
      (c: any) => (c.service || "").toLowerCase() === "cloudflare" && c.is_active !== false
    );
    cfConnsEdit.value = cfs;
    const cfConn = cfs.find((c: any) => c.id === mb.connection_id) ?? cfs[0] ?? null;
    if (mb.kind === "hosted" && cfConn?.access_token) {
      try {
        const domainPart = (mb.address.split("@")[1] || "").trim().toLowerCase();
        const parts = domainPart.split(".");
        const rootDom = parts.length > 2 ? parts.slice(-2).join(".") : domainPart;
        const st = await safeInvoke<any>(
          "inbox_setup_hosted_mailbox",
          {
            domain: rootDom,
            cfAccountId: cfConn.extra || "",
            cfApiToken: cfConn.access_token || "",
            autoEnable: false,
            onboardSending: false,
            sendingSubdomain: parts.length > 2 ? parts.slice(0, -2).join(".") : null,
          },
          null as any,
          12000
        );
        if (st?.zone_found) {
          editCfZoneId.value = st.zone_id || null;
          editCfSubId.value = st.sending_subdomain_id || null;
          const wList: string[] = Array.isArray(st.workers) ? [...st.workers] : [];
          if (dep?.worker_name && !wList.includes(dep.worker_name)) wList.unshift(dep.worker_name);
          editCfWorkers.value = wList;
          if (!editCfRoutingTarget.value) {
            editCfRoutingTarget.value = dep?.worker_name || wList[0] || "";
          }
        }
      } finally {
        loadingCfMeta.value = false;
      }
    } else {
      loadingCfMeta.value = false;
    }
  });

  const handleEditDnsCheck = $(async () => {
    const mb = editingMb.value;
    if (!mb) return;
    checkingEditDns.value = true;
    error.value = null;
    try {
      const res = await inboxCheckDns(mb.id);
      editDnsResult.value = res;
      dnsResult.value = { id: mb.id, address: mb.address, result: res };
    } catch (e: any) {
      error.value = e?.message ?? "DNS check failed.";
    } finally {
      checkingEditDns.value = false;
    }
  });

  const handleFixCfDns = $(async () => {
    const mb = editingMb.value;
    if (!mb) return;
    const cfConn =
      cfConnsEdit.value.find((c: any) => c.id === mb.connection_id) ?? cfConnsEdit.value[0] ?? null;
    if (!cfConn?.access_token) {
      error.value = "Connect a Cloudflare account in Settings → Connections first.";
      return;
    }
    fixingCfDns.value = true;
    error.value = null;
    try {
      const domainPart = (mb.address.split("@")[1] || "").trim().toLowerCase();
      const parts = domainPart.split(".");
      const rootDom = parts.length > 2 ? parts.slice(-2).join(".") : domainPart;
      const st = await safeInvoke<any>(
        "inbox_setup_hosted_mailbox",
        {
          domain: rootDom,
          cfAccountId: cfConn.extra || "",
          cfApiToken: cfConn.access_token || "",
          autoEnable: true,
          onboardSending: true,
          sendingSubdomain: parts.length > 2 ? parts.slice(0, -2).join(".") : null,
        },
        null as any,
        15000
      );
      if (st?.zone_id) {
        editCfZoneId.value = st.zone_id;
        editCfSubId.value = st.sending_subdomain_id || null;
        await safeInvoke<any>(
          "inbox_activate_cf_sending_dns",
          {
            zoneId: st.zone_id,
            sendingDomain: domainPart,
            subdomainId: st.sending_subdomain_id || null,
            cfApiToken: cfConn.access_token || "",
            replaceConflicts: true,
          },
          null as any,
          15000
        );
      }
      const res = await inboxCheckDns(mb.id);
      editDnsResult.value = res;
      dnsResult.value = { id: mb.id, address: mb.address, result: res };
      notice.value = `DNS records verified & provisioned for ${domainPart}.`;
    } catch (e: any) {
      error.value = e?.message ?? "Failed to auto-fix Cloudflare DNS records.";
    } finally {
      fixingCfDns.value = false;
    }
  });

  const handleSaveCfRouting = $(async () => {
    const mb = editingMb.value;
    if (!mb) return;
    const cfConn =
      cfConnsEdit.value.find((c: any) => c.id === mb.connection_id) ?? cfConnsEdit.value[0] ?? null;
    if (!cfConn?.access_token) {
      error.value = "Connect a Cloudflare account first.";
      return;
    }
    savingCfRouting.value = true;
    error.value = null;
    try {
      const domainPart = (mb.address.split("@")[1] || "").trim().toLowerCase();
      const parts = domainPart.split(".");
      const rootDom = parts.length > 2 ? parts.slice(-2).join(".") : domainPart;
      const st = await safeInvoke<any>(
        "inbox_setup_hosted_mailbox",
        {
          domain: rootDom,
          cfAccountId: cfConn.extra || "",
          cfApiToken: cfConn.access_token || "",
          autoEnable: true,
          onboardSending: false,
          sendingSubdomain: parts.length > 2 ? parts.slice(0, -2).join(".") : null,
          routingMode: editCfRoutingMode.value,
          routingAction: editCfRoutingAction.value,
          routingTarget: editCfRoutingTarget.value.trim() || null,
          customAddress: mb.address,
        },
        null as any,
        15000
      );
      notice.value = st?.notes || `Updated Email Routing rule for ${mb.address}.`;
    } catch (e: any) {
      error.value = e?.message ?? "Failed to update Email Routing rule.";
    } finally {
      savingCfRouting.value = false;
    }
  });

  const handleSavePolicy = $(async () => {
    const mb = editingMb.value;
    if (!mb) return;
    savingPolicy.value = true;
    error.value = null;
    try {
      await inboxSetMailboxPolicy(mb.id, {
        purpose: fPurpose.value,
        agentAccess: fAgentAccess.value,
        inboundPolicy: fInboundPolicy.value,
        outboundPolicy: fOutboundPolicy.value,
      });
      const updated = await inboxUpdateMailbox(mb.id, {
        displayName: fDisplayName.value.trim(),
        dailySendCap: fDailyCap.value,
        isActive: fIsActive.value,
      });
      const list = mailboxes.value.map((m) => (m.id === mb.id ? updated : m));
      mailboxes.value = list;
      mailboxesSessionCache.data = list;
      editingMb.value = updated;
      policyOpen.value = false;
      notice.value = `Saved settings for ${mb.address}.`;
    } catch (e: any) {
      error.value = e?.message ?? "Failed to save mailbox policy.";
    } finally {
      savingPolicy.value = false;
    }
  });

  const handleApplyWarmup = $(async () => {
    const mb = editingMb.value;
    if (!mb) return;
    savingWarmup.value = true;
    try {
      await inboxSetWarmupSchedule(mb.id, fWarmupStart.value, fWarmupMax.value, fWarmupRamp.value);
      notice.value = `Warmup schedule enabled for ${mb.address} (${fWarmupStart.value} → ${fWarmupMax.value}/day).`;
    } catch (e: any) {
      error.value = e?.message ?? "Failed to set warmup schedule.";
    } finally {
      savingWarmup.value = false;
    }
  });

  const handlePurgeRaw = $(async () => {
    const mb = editingMb.value;
    if (!mb) return;
    purgingRaw.value = true;
    try {
      const n = await inboxPurgeRaw(mb.id);
      notice.value = `Purged ${n} raw cached message${n === 1 ? "" : "s"} for ${mb.address}.`;
    } catch (e: any) {
      error.value = e?.message ?? "Failed to purge raw cache.";
    } finally {
      purgingRaw.value = false;
    }
  });

  const providerOptions: InboxSelectOption[] = [
    { value: "all", label: `All Providers (${countsByKind.value.all})`, icon: "mailbox" },
    { value: "gmail", label: "Gmail OAuth", icon: "gmail" },
    { value: "gmail_imap", label: "Gmail IMAP", icon: "gmail" },
    { value: "outlook", label: "Outlook", icon: "outlook" },
    { value: "hosted", label: "Cloudflare Hosted", icon: "cloudflare" },
    { value: "custom_imap", label: "Custom IMAP", icon: "server" },
    { value: "alias", label: "Aliases", icon: "alias" },
  ];

  const statusOptions: InboxSelectOption[] = [
    { value: "all", label: "All Status", icon: "sliders" },
    { value: "active", label: "Active", icon: "check" },
    { value: "paused", label: "Paused", icon: "pause" },
  ];

  return (
    <div class="mbx-page">
      {/* Topbar */}
      <div class="page-topbar">
        {/* Mobile Row 1: Provider + Status equal width in one div */}
        <div class="mobile-selects-row">
          <InboxSelectPopover
            fullWidth
            value={kindFilter.value}
            options={providerOptions}
            ariaLabel="Filter by provider"
            onChange$={(val) => { kindFilter.value = val as KindFilter; }}
          />
          <InboxSelectPopover
            fullWidth
            align="right"
            value={activeFilter.value}
            options={statusOptions}
            ariaLabel="Filter by status"
            onChange$={(val) => { activeFilter.value = val as ActiveFilter; }}
          />
        </div>

        <div class="search-wrap">
          <LuSearch class="search-icon" stroke-width="1.25" />
          <input
            type="text"
            class="search-input"
            placeholder="Search mailboxes by email, name, or provider…"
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

        {/* Mobile Row 2: All 3 buttons equal width */}
        <div class="topbar-actions">
          {mailboxes.value.length > 0 && (
            <button
              type="button"
              class="btn-action"
              disabled={syncingAll.value}
              onClick$={handleSyncAll}
            >
              <LuRefreshCw style="width:0.85rem;height:0.85rem;" class={syncingAll.value ? "spin" : ""} stroke-width="1.25" />
              {syncingAll.value ? "Syncing…" : "Sync All"}
            </button>
          )}
          <button
            type="button"
            class="btn-action"
            onClick$={() => loadMailboxes(true)}
            title="Reload mailboxes"
          >
            <LuRefreshCw style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
            Refresh
          </button>
          <button
            type="button"
            class="btn-action"
            onClick$={() => { showWizard.value = true; }}
          >
            <LuPlus style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
            Add Mailbox
          </button>
        </div>
      </div>

      {/* Body */}
      <div class="page-body">
        <aside class="folders-sidebar">
          <div class="sidebar-section-label">Providers</div>
          {(
            [
              { key: "all", label: "All Mailboxes" },
              { key: "gmail", label: "Gmail OAuth" },
              { key: "gmail_imap", label: "Gmail IMAP" },
              { key: "outlook", label: "Outlook" },
              { key: "hosted", label: "Hosted (CF)" },
              { key: "custom_imap", label: "Custom IMAP" },
              { key: "alias", label: "Aliases" },
            ] as { key: KindFilter; label: string }[]
          ).map((item) => {
            const count = countsByKind.value[item.key] ?? 0;
            return (
              <button
                key={item.key}
                type="button"
                class="folder-btn"
                data-active={kindFilter.value === item.key ? "true" : "false"}
                onClick$={() => { kindFilter.value = item.key; }}
              >
                <span class="folder-left">
                  {item.key === "gmail" || item.key === "gmail_imap" ? (
                    <span class="sidebar-logo" dangerouslySetInnerHTML={GMAIL_SVG} />
                  ) : item.key === "outlook" ? (
                    <span class="sidebar-logo" dangerouslySetInnerHTML={OUTLOOK_SVG} />
                  ) : item.key === "hosted" ? (
                    <span class="sidebar-logo sidebar-logo-wide" dangerouslySetInnerHTML={CF_SVG} />
                  ) : item.key === "custom_imap" ? (
                    <LuServer style="width:0.9rem;height:0.9rem;" stroke-width="1.35" />
                  ) : item.key === "alias" ? (
                    <LuCornerUpRight style="width:0.9rem;height:0.9rem;" stroke-width="1.35" />
                  ) : (
                    <LuMailbox style="width:0.9rem;height:0.9rem;" stroke-width="1.35" />
                  )}
                  <span class="folder-label">{item.label}</span>
                </span>
                {count > 0 && <span class="folder-count">{count}</span>}
              </button>
            );
          })}

          <div class="sidebar-section-label">Status</div>
          <button
            type="button"
            class="folder-btn"
            data-active={activeFilter.value === "all" ? "true" : "false"}
            onClick$={() => { activeFilter.value = "all"; }}
          >
            <span class="folder-left">
              <LuSlidersHorizontal style="width:0.88rem;height:0.88rem;" stroke-width="1.35" />
              <span class="folder-label">All Status</span>
            </span>
            <span class="folder-count">{countsByStatus.value.all}</span>
          </button>
          <button
            type="button"
            class="folder-btn"
            data-active={activeFilter.value === "active" ? "true" : "false"}
            onClick$={() => { activeFilter.value = "active"; }}
          >
            <span class="folder-left">
              <LuCheckCircle2 style="width:0.88rem;height:0.88rem;color:var(--success);" stroke-width="1.5" />
              <span class="folder-label">Active</span>
            </span>
            <span class="folder-count">{countsByStatus.value.active}</span>
          </button>
          <button
            type="button"
            class="folder-btn"
            data-active={activeFilter.value === "paused" ? "true" : "false"}
            onClick$={() => { activeFilter.value = "paused"; }}
          >
            <span class="folder-left">
              <LuPause style="width:0.88rem;height:0.88rem;" stroke-width="1.35" />
              <span class="folder-label">Paused</span>
            </span>
            <span class="folder-count">{countsByStatus.value.paused}</span>
          </button>
        </aside>

        <section class="main-panel">
          <div class="tabs-bar">
            <div class="tabs">
              {(
                [
                  { key: "all", label: "All Mailboxes", count: countsByPurpose.value.all },
                  { key: "general", label: "General", count: countsByPurpose.value.general },
                  { key: "agent", label: "Agent", count: countsByPurpose.value.agent },
                ] as { key: PurposeTab; label: string; count: number }[]
              ).map((tb) => (
                <button
                  key={tb.key}
                  type="button"
                  class="tab"
                  data-active={purposeTab.value === tb.key ? "true" : "false"}
                  onClick$={() => { purposeTab.value = tb.key; }}
                >
                  <span>{tb.label}</span>
                  {tb.count > 0 && <span class="tab-count">{tb.count}</span>}
                </button>
              ))}
            </div>
            <span class="tabs-meta">
              {filtered.value.length} shown
            </span>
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

          {dnsResult.value && (
            <div class="banner">
              <div style="display:flex;flex-direction:column;gap:0.35rem;flex:1;min-width:0;">
                <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
                  <strong>DNS Check — {dnsResult.value.address}</strong>
                  <div class="dns-pills">
                    <span class="dns-pill" data-ok={dnsResult.value.result.spf_ok ? "true" : "false"}>
                      {dnsResult.value.result.spf_ok ? <LuCheckCircle2 style="width:0.75rem;height:0.75rem;" /> : <LuAlertCircle style="width:0.75rem;height:0.75rem;" />}
                      SPF
                    </span>
                    <span class="dns-pill" data-ok={dnsResult.value.result.dkim_ok ? "true" : "false"}>
                      {dnsResult.value.result.dkim_ok ? <LuCheckCircle2 style="width:0.75rem;height:0.75rem;" /> : <LuAlertCircle style="width:0.75rem;height:0.75rem;" />}
                      DKIM
                    </span>
                    <span class="dns-pill" data-ok={dnsResult.value.result.dmarc_ok ? "true" : "false"}>
                      {dnsResult.value.result.dmarc_ok ? <LuCheckCircle2 style="width:0.75rem;height:0.75rem;" /> : <LuAlertCircle style="width:0.75rem;height:0.75rem;" />}
                      DMARC
                    </span>
                  </div>
                </div>
                {dnsResult.value.result.notes && (
                  <span style="color:var(--text-secondary);font-size:0.74rem;">{dnsResult.value.result.notes}</span>
                )}
              </div>
              <button type="button" class="banner-close" onClick$={() => { dnsResult.value = null; }}>
                <LuX style="width:0.85rem;height:0.85rem;" />
              </button>
            </div>
          )}

          {!loading.value && filtered.value.length > 0 && (
            <div class="table-head">
              <span>Mailbox</span>
              <span>Provider</span>
              <span>Purpose</span>
              <span>Agent Access</span>
              <span>Daily Cap</span>
              <span>Status</span>
              <span style="text-align:right;">Actions</span>
            </div>
          )}

          <div class="list-scroll">
            {loading.value ? (
              <div class="empty-state">Loading mailboxes…</div>
            ) : filtered.value.length === 0 ? (
              <div class="empty-state">
                <LuMailbox style="width:1.75rem;height:1.75rem;opacity:0.6;" stroke-width="1.25" />
                <h3>{mailboxes.value.length === 0 ? "No mailboxes connected" : "No matching mailboxes"}</h3>
                <span>
                  {mailboxes.value.length === 0
                    ? "Connect Gmail, Outlook, IMAP, or Cloudflare hosted email to start receiving and sending."
                    : "Try clearing your search or switching provider/status filters."}
                </span>
                {mailboxes.value.length === 0 && (
                  <button
                    type="button"
                    class="btn-action"
                    style="margin-top:0.4rem;"
                    onClick$={() => { showWizard.value = true; }}
                  >
                    <LuPlus style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
                    Add Mailbox
                  </button>
                )}
              </div>
            ) : (
              filtered.value.map((mb) => {
                const kindStr = String(mb.kind || "");
                return (
                  <div key={mb.id} class="mbx-row">
                    <div
                      class="mbx-identity"
                      title="Click to edit mailbox, DNS & warmup"
                      onClick$={() => openPolicySlideOver(mb)}
                    >
                      {kindStr === "gmail" || kindStr === "gmail_imap" ? (
                        <div class="mbx-logo-box" dangerouslySetInnerHTML={GMAIL_SVG} />
                      ) : kindStr === "outlook" ? (
                        <div class="mbx-logo-box" dangerouslySetInnerHTML={OUTLOOK_SVG} />
                      ) : kindStr === "hosted" ? (
                        <div class="mbx-logo-box" dangerouslySetInnerHTML={CF_SVG} />
                      ) : kindStr === "custom_imap" ? (
                        <div class="mbx-logo-box"><LuServer style="width:0.95rem;height:0.95rem;" stroke-width="1.25" /></div>
                      ) : (
                        <div class="mbx-logo-box"><LuCornerUpRight style="width:0.95rem;height:0.95rem;" stroke-width="1.25" /></div>
                      )}
                      <div class="mbx-name-col">
                        <span class="mbx-display">{mb.display_name || mb.address}</span>
                        <span class="mbx-address">{mb.address}</span>
                      </div>
                    </div>

                    {/* All chips in one line on mobile, grid cells on desktop */}
                    <div class="mbx-meta-chips">
                      <div>
                        <span class="chip">{KIND_LABELS[mb.kind] ?? mb.kind}</span>
                      </div>

                      <div>
                        <span class={`chip${mb.purpose === "agent" ? " chip-agent" : ""}`}>
                          {mb.purpose === "agent" ? <LuBot style="width:0.72rem;height:0.72rem;" /> : <LuUser style="width:0.72rem;height:0.72rem;" />}
                          {mb.purpose === "agent" ? "Agent" : "General"}
                        </span>
                      </div>

                      <div>
                        <span class="chip">{ACCESS_LABELS[mb.agent_access] ?? mb.agent_access}</span>
                      </div>

                      <div class="cap-text chip">{mb.daily_send_cap || 50}/day</div>

                      <div>
                        <button
                          type="button"
                          class="status-pill"
                          data-active={mb.is_active ? "true" : "false"}
                          title={mb.is_active ? "Click to pause mailbox" : "Click to activate mailbox"}
                          onClick$={() => handleToggleActive(mb)}
                        >
                          <span
                            class="state-dot"
                            style={`background:${mb.is_active ? "var(--success)" : "var(--text-secondary)"}`}
                          />
                          {mb.is_active ? "Active" : "Paused"}
                        </button>
                      </div>
                    </div>

                    <div class="row-actions">
                      {kindStr !== "alias" && (
                        <button
                          type="button"
                          class="btn-row"
                          disabled={syncingId.value === mb.id}
                          onClick$={() => handleSync(mb)}
                          title="Sync mailbox"
                        >
                          <LuRefreshCw
                            style="width:0.75rem;height:0.75rem;"
                            class={syncingId.value === mb.id ? "spin" : ""}
                          />
                          {syncingId.value === mb.id ? "Syncing…" : "Sync"}
                        </button>
                      )}
                      <button
                        type="button"
                        class="btn-row"
                        onClick$={() => handleDnsCheck(mb)}
                        title="Check SPF / DKIM / DMARC"
                      >
                        <LuShieldCheck style="width:0.75rem;height:0.75rem;" />
                        DNS
                      </button>
                      <button
                        type="button"
                        class="btn-row"
                        onClick$={() => openPolicySlideOver(mb)}
                        title="Edit mailbox, DNS, routing & warmup"
                      >
                        <LuSlidersHorizontal style="width:0.75rem;height:0.75rem;" />
                        Edit
                      </button>
                      {confirmDeleteId.value === mb.id ? (
                        <>
                          <button
                            type="button"
                            class="btn-row btn-row-danger"
                            onClick$={() => handleDelete(mb.id)}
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
                          onClick$={() => { confirmDeleteId.value = mb.id; }}
                          title="Delete mailbox"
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

      {/* Add Mailbox Wizard */}
      <MailboxSetupWizard
        open={showWizard.value}
        onClose$={() => { showWizard.value = false; }}
        onSuccess$={async (mb) => {
          showWizard.value = false;
          const idx = mailboxes.value.findIndex((m) => m.id === mb.id);
          const list = idx >= 0
            ? mailboxes.value.map((m) => (m.id === mb.id ? mb : m))
            : [...mailboxes.value, mb];
          mailboxes.value = list;
          mailboxesSessionCache.data = list;
          notice.value = `Connected ${mb.address}.`;
        }}
      />

      {/* Mailbox Edit SlideOver (DNS, Routing, Policies, Warmup) */}
      <SlideOver
        open={policyOpen}
        title={editingMb.value?.address || "Mailbox Settings"}
        subtitle="DNS (SPF/DKIM/DMARC), Cloudflare routing, policies & 14-day warmup"
        width="520px"
        icon="database"
      >
        {editingMb.value && (
          <div class="form-stack">
            {/* SOP-01 Domain & DNS Deliverability */}
            <div class="form-section">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">
                <p class="section-label">
                  <LuShieldCheck style="width:0.8rem;height:0.8rem;" />
                  DNS &amp; Domain Setup (SOP-01)
                </p>
                {(() => {
                  const dom = (editingMb.value.address.split("@")[1] || "").trim().toLowerCase();
                  const domCount = dom
                    ? mailboxes.value.filter(
                      (m) => (m.address.split("@")[1] || "").trim().toLowerCase() === dom
                    ).length
                    : 1;
                  return (
                    <span
                      class="chip"
                      style={domCount > 3 ? "color:#f59e0b;border-color:rgba(245,158,11,0.45);" : undefined}
                      title="read-this.md SOP-01 recommends max 3 mailboxes per sending domain"
                    >
                      {domCount}/3 on {dom}
                    </span>
                  );
                })()}
              </div>

              {editDnsResult.value ? (
                <div style="display:flex;flex-direction:column;gap:0.35rem;">
                  <div class="dns-pills">
                    <span class="dns-pill" data-ok={editDnsResult.value.spf_ok ? "true" : "false"}>
                      {editDnsResult.value.spf_ok ? <LuCheckCircle2 style="width:0.75rem;height:0.75rem;" /> : <LuAlertCircle style="width:0.75rem;height:0.75rem;" />}
                      SPF
                    </span>
                    <span class="dns-pill" data-ok={editDnsResult.value.dkim_ok ? "true" : "false"}>
                      {editDnsResult.value.dkim_ok ? <LuCheckCircle2 style="width:0.75rem;height:0.75rem;" /> : <LuAlertCircle style="width:0.75rem;height:0.75rem;" />}
                      DKIM
                    </span>
                    <span class="dns-pill" data-ok={editDnsResult.value.dmarc_ok ? "true" : "false"}>
                      {editDnsResult.value.dmarc_ok ? <LuCheckCircle2 style="width:0.75rem;height:0.75rem;" /> : <LuAlertCircle style="width:0.75rem;height:0.75rem;" />}
                      DMARC
                    </span>
                  </div>
                  {editDnsResult.value.notes && (
                    <span class="form-hint" style="word-break:break-word;">
                      {editDnsResult.value.notes}
                    </span>
                  )}
                </div>
              ) : (
                <span class="form-hint">Checking live SPF, DKIM, and DMARC records…</span>
              )}

              <div class="form-footer" style="justify-content:flex-start;flex-wrap:wrap;">
                <button
                  type="button"
                  class="btn-action"
                  disabled={checkingEditDns.value}
                  onClick$={handleEditDnsCheck}
                >
                  <LuRefreshCw
                    style="width:0.75rem;height:0.75rem;"
                    class={checkingEditDns.value ? "spin" : ""}
                  />
                  {checkingEditDns.value ? "Checking…" : "Check Live DNS"}
                </button>
                {editingMb.value.kind === "hosted" && (
                  <button
                    type="button"
                    class="btn-action"
                    disabled={fixingCfDns.value}
                    onClick$={handleFixCfDns}
                    title="Auto-create/verify SPF, DKIM, and DMARC records in Cloudflare DNS"
                  >
                    <LuShieldCheck style="width:0.75rem;height:0.75rem;" />
                    {fixingCfDns.value ? "Fixing DNS…" : "Auto-Add & Verify DNS"}
                  </button>
                )}
              </div>

              {editingMb.value.kind === "hosted" && cfConnsEdit.value.length > 0 && (
                <div style="display:flex;flex-direction:column;gap:0.5rem;padding-top:0.45rem;border-top:1px solid var(--border);margin-top:0.25rem;">
                  <span class="field-label" style="font-weight:600;color:var(--text-primary);">
                    Cloudflare Email Routing Rule
                  </span>
                  <div class="grid-2">
                    <div class="field">
                      <label class="field-label">Rule Scope</label>
                      <select
                        class="field-select"
                        value={editCfRoutingMode.value}
                        onChange$={(e) => {
                          editCfRoutingMode.value = (e.target as HTMLSelectElement).value as "address" | "catch_all";
                        }}
                      >
                        <option value="catch_all">Catch-all (domain)</option>
                        <option value="address">{`Only ${editingMb.value.address}`}</option>
                      </select>
                    </div>
                    <div class="field">
                      <label class="field-label">Route To</label>
                      <select
                        class="field-select"
                        value={editCfRoutingAction.value}
                        onChange$={(e) => {
                          editCfRoutingAction.value = (e.target as HTMLSelectElement).value as "worker" | "forward";
                        }}
                      >
                        <option value="worker">Cloudflare Worker (Inbox)</option>
                        <option value="forward">Forward to Email</option>
                      </select>
                    </div>
                  </div>
                  <div style="display:flex;gap:0.5rem;align-items:center;">
                    {editCfRoutingAction.value === "worker" ? (
                      <select
                        class="field-select"
                        style="flex:1;"
                        disabled={loadingCfMeta.value && editCfWorkers.value.length === 0}
                        value={editCfRoutingTarget.value}
                        onChange$={(e) => {
                          editCfRoutingTarget.value = (e.target as HTMLSelectElement).value;
                        }}
                      >
                        {loadingCfMeta.value && editCfWorkers.value.length === 0 ? (
                          <option value="" disabled>Loading Cloudflare Workers…</option>
                        ) : editCfWorkers.value.length === 0 ? (
                          <option value="" disabled>-- No Cloudflare Workers found --</option>
                        ) : (
                          <>
                            <option value="" disabled>-- Select a Worker --</option>
                            {editCfWorkers.value.map((w) => (
                              <option key={w} value={w}>{w}</option>
                            ))}
                          </>
                        )}
                      </select>
                    ) : (
                      <input
                        type="text"
                        class="field-input"
                        style="flex:1;"
                        placeholder="you@gmail.com"
                        value={editCfRoutingTarget.value}
                        onInput$={(e) => {
                          editCfRoutingTarget.value = (e.target as HTMLInputElement).value;
                        }}
                      />
                    )}
                    <button
                      type="button"
                      class="btn-action"
                      disabled={savingCfRouting.value}
                      onClick$={handleSaveCfRouting}
                    >
                      {savingCfRouting.value ? "Saving…" : "Update Route"}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div class="form-section">
              <p class="section-label">Identity, Status &amp; Send Cap</p>
              <div class="grid-2">
                <div class="field">
                  <label class="field-label">Display Name</label>
                  <input
                    type="text"
                    class="field-input"
                    placeholder="e.g. Support Team"
                    value={fDisplayName.value}
                    onInput$={(e) => { fDisplayName.value = (e.target as HTMLInputElement).value; }}
                  />
                </div>
                <div class="field">
                  <label class="field-label">Status</label>
                  <select
                    class="field-select"
                    value={String(fIsActive.value)}
                    onChange$={(e) => {
                      fIsActive.value = Number((e.target as HTMLSelectElement).value) === 0 ? 0 : 1;
                    }}
                  >
                    <option value="1">Active</option>
                    <option value="0">Paused</option>
                  </select>
                </div>
              </div>
              <div class="grid-2">
                <div class="field">
                  <label class="field-label">Purpose</label>
                  <select
                    class="field-select"
                    value={fPurpose.value}
                    onChange$={(e) => {
                      const val = (e.target as HTMLSelectElement).value as InboxMailboxPurpose;
                      fPurpose.value = val;
                      if (val !== "agent" && fAgentAccess.value === "send_auto") {
                        fAgentAccess.value = "draft";
                      }
                    }}
                  >
                    <option value="general">General</option>
                    <option value="agent">Agent</option>
                  </select>
                </div>
                <div class="field">
                  <label class="field-label">Daily Send Cap</label>
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    class="field-input"
                    value={fDailyCap.value}
                    onInput$={(e) => {
                      const n = Number((e.target as HTMLInputElement).value);
                      if (!Number.isNaN(n)) fDailyCap.value = n;
                    }}
                  />
                  <span class="form-hint" style="margin-top:0.2rem;">
                    Applies to all sends today (human + agent). Raise this for high-volume mailboxes.
                  </span>
                </div>
              </div>
            </div>

            <div class="form-section">
              <p class="section-label">Agent &amp; Screening Policies</p>
              <div class="field">
                <label class="field-label">Agent Access Mode</label>
                <select
                  class="field-select"
                  value={fAgentAccess.value}
                  onChange$={(e) => {
                    const val = (e.target as HTMLSelectElement).value as InboxAgentAccess;
                    fAgentAccess.value = val;
                    if (val === "send_auto") {
                      fPurpose.value = "agent";
                      fOutboundPolicy.value = "allowlist";
                    }
                  }}
                >
                  <option value="none">None (Disabled)</option>
                  <option value="triage">Triage Only</option>
                  <option value="draft">Draft Replies Only</option>
                  <option value="send_auto">Autonomous Send (Agent + Allowlist)</option>
                </select>
              </div>
              <div class="grid-2">
                <div class="field">
                  <label class="field-label">Inbound Policy ({POLICY_LABELS[fInboundPolicy.value]})</label>
                  <select
                    class="field-select"
                    value={fInboundPolicy.value}
                    onChange$={(e) => { fInboundPolicy.value = (e.target as HTMLSelectElement).value as InboxPolicy; }}
                  >
                    <option value="open">Open (All Senders)</option>
                    <option value="allowlist">Allowlist Only</option>
                  </select>
                </div>
                <div class="field">
                  <label class="field-label">Outbound Policy ({POLICY_LABELS[fOutboundPolicy.value]})</label>
                  <select
                    class="field-select"
                    value={fOutboundPolicy.value}
                    onChange$={(e) => { fOutboundPolicy.value = (e.target as HTMLSelectElement).value as InboxPolicy; }}
                  >
                    <option value="open">Open (All Recipients)</option>
                    <option value="allowlist">Allowlist Only</option>
                  </select>
                </div>
              </div>
              <span class="form-hint">
                Note: Autonomous Send automatically sets Purpose = Agent and Outbound = Allowlist Only.
              </span>
              <div class="form-footer">
                <button
                  type="button"
                  class="btn-action"
                  onClick$={() => { policyOpen.value = false; }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  class="btn-action"
                  disabled={savingPolicy.value}
                  onClick$={handleSavePolicy}
                >
                  {savingPolicy.value ? "Saving…" : "Save Policy"}
                </button>
              </div>
            </div>

            <div class="form-section">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;">
                <p class="section-label">
                  <LuFlame style="width:0.8rem;height:0.8rem;" />
                  Daily Warmup Ramp
                </p>
                <button
                  type="button"
                  class="btn-row"
                  title="Apply SOP-01 14-day warmup preset (5 → 30/day, +2/day)"
                  onClick$={() => {
                    fWarmupStart.value = 5;
                    fWarmupMax.value = 30;
                    fWarmupRamp.value = 2;
                  }}
                >
                  14-Day SOP Preset (5→30)
                </button>
              </div>
              {warmupStatus.value && (
                <div style="display:flex;flex-wrap:wrap;gap:0.5rem;padding:0.45rem 0.6rem;border:1px solid var(--border);border-radius:0.375rem;background:var(--surface-1);font-size:0.75rem;color:var(--text-secondary);">
                  <span>Sent today: <strong style="color:var(--text-primary);">{warmupStatus.value.sent_today}</strong> / {warmupStatus.value.daily_send_cap}</span>
                  <span>Remaining: <strong style="color:var(--text-primary);">{warmupStatus.value.remaining_today}</strong></span>
                  {warmupStatus.value.max_cap ? (
                    <span>Schedule: {warmupStatus.value.start_cap ?? 5} → {warmupStatus.value.max_cap}/day (+{warmupStatus.value.ramp_per_day ?? 5}/day)</span>
                  ) : (
                    <span>No active warmup schedule</span>
                  )}
                </div>
              )}
              <div class="grid-3">
                <div class="field">
                  <label class="field-label">Start Cap</label>
                  <input
                    type="number"
                    min={1}
                    class="field-input"
                    value={fWarmupStart.value}
                    onInput$={(e) => { fWarmupStart.value = Number((e.target as HTMLInputElement).value) || 1; }}
                  />
                </div>
                <div class="field">
                  <label class="field-label">Max Cap</label>
                  <input
                    type="number"
                    min={1}
                    class="field-input"
                    value={fWarmupMax.value}
                    onInput$={(e) => { fWarmupMax.value = Number((e.target as HTMLInputElement).value) || 50; }}
                  />
                </div>
                <div class="field">
                  <label class="field-label">Ramp / Day</label>
                  <input
                    type="number"
                    min={1}
                    class="field-input"
                    value={fWarmupRamp.value}
                    onInput$={(e) => { fWarmupRamp.value = Number((e.target as HTMLInputElement).value) || 5; }}
                  />
                </div>
              </div>
              <div class="form-footer" style="justify-content:space-between;">
                <button
                  type="button"
                  class="btn-row btn-row-danger"
                  disabled={purgingRaw.value}
                  onClick$={handlePurgeRaw}
                >
                  {purgingRaw.value ? "Purging…" : "Purge Raw Cache"}
                </button>
                <div style="display:flex;gap:0.4rem;">
                  <button
                    type="button"
                    class="btn-action"
                    disabled={tickingWarmup.value}
                    onClick$={async () => {
                      const mb = editingMb.value;
                      if (!mb) return;
                      tickingWarmup.value = true;
                      try {
                        const bumped = await inboxTickWarmup();
                        warmupStatus.value = await inboxGetWarmupStatus(mb.id);
                        notice.value = bumped > 0 ? `Advanced ${bumped} warmup cap(s).` : "Warmup tick checked (next ramp awaits 24h window).";
                        await loadMailboxes(true);
                      } finally {
                        tickingWarmup.value = false;
                      }
                    }}
                  >
                    {tickingWarmup.value ? "Checking…" : "Check Ramp"}
                  </button>
                  <button
                    type="button"
                    class="btn-action"
                    disabled={savingWarmup.value}
                    onClick$={handleApplyWarmup}
                  >
                    {savingWarmup.value ? "Applying…" : "Apply Warmup"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </SlideOver>
    </div>
  );
});

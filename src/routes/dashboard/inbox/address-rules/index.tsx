// src/routes/dashboard/inbox/address-rules/index.tsx
//
// WHAT: Address Rules management route — mirrors main Inbox layout & polish.
//       Topbar: Mailbox dropdown | Insights-style Inbound/Outbound segmented toggle |
//               Search | Refresh | + Add Rule (stroke-only).
//       Mobile topbar: Row 1 = Dropdown + 2 buttons in one line | Row 2 = Full-width search |
//               Row 3 = Inbound/Outbound segmented toggle.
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
  LuShieldCheck,
  LuSearch,
  LuX,
  LuPlus,
  LuRefreshCw,
  LuArrowDownLeft,
  LuArrowUpRight,
  LuTrash2,
  LuGlobe,
  LuMailbox,
  LuLayers,
} from "@qwikest/icons/lucide";
import type { InboxAddressRule, InboxMailbox } from "~/lib/types";
import { inboxAddAddressRule, inboxRemoveAddressRule } from "~/lib/ipc";
import { useAppContext } from "~/lib/app-context";
import { safeInvoke } from "~/components/insights/types";
import { SlideOver } from "~/components/SlideOver";
import {
  InboxSelectPopover,
  type InboxSelectOption,
} from "~/components/inbox";

// ── Module-level session cache ────────────────────────────────────────────────

const addrRulesCache: {
  data: InboxAddressRule[] | null;
  mailboxes: InboxMailbox[] | null;
  profileId: string | null;
} = {
  data: null,
  mailboxes: null,
  profileId: null,
};

type ActionTab = "all" | "allow" | "block";
type DirectionFilter = "all" | "in" | "out";
type ReasonFilter = "all" | "manual" | "policy" | "bounce" | "complaint";

const DIR_LABEL: Record<string, string> = { in: "Inbound", out: "Outbound" };

const PATTERN_HINTS = ["*@spam.com", "noreply@*", "vip@client.com"];

const STYLES = `
  .adr-page {
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
    gap: 0.75rem;
  }

  .page-topbar {
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 0.5rem;
    padding: 0;
    flex-shrink: 0;
    min-width: 0;
  }

  /* Insights-matching segmented filter toggle (2rem height) — FIRST */
  .category-toggle-container {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    background: var(--surface-2);
    padding: 2px;
    border-radius: 0.5rem;
    height: 2rem;
    box-sizing: border-box;
    border: 1px solid var(--border);
    flex: 0 0 auto;
    width: max-content;
    max-width: 100%;
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .category-toggle-container::-webkit-scrollbar { display: none; }

  .mailbox-select-slot {
    flex: 0 1 13.5rem;
    min-width: 8rem;
    max-width: 15rem;
  }

  .toggle-tab-btn {
    padding: 0 0.7rem;
    border-radius: 0.375rem;
    font-size: 0.8125rem;
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    height: 100%;
    box-sizing: border-box;
    cursor: pointer;
    border: none;
    white-space: nowrap;
    background: transparent;
    color: var(--text-secondary);
    transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
  }
  .toggle-tab-btn:hover:not(.active) {
    color: var(--text-primary);
  }
  .toggle-tab-btn.active {
    background: var(--button-primary-bg, var(--text-primary));
    color: var(--button-primary-text, var(--surface-2)) !important;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
    font-weight: 600;
  }

  .search-wrap {
    position: relative;
    flex: 1 1 8rem;
    min-width: 6rem;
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
    box-sizing: border-box;
    flex-shrink: 0;
    transition: background 150ms ease, border-color 150ms ease;
    white-space: nowrap;
  }
  .btn-action:hover:not(:disabled) {
    background: var(--field-fill);
    border-color: var(--text-secondary);
  }
  .btn-action:disabled { opacity: 0.55; cursor: not-allowed; }

  .btn-refresh-icon {
    width: 2rem;
    min-width: 2rem;
    height: 2rem;
    padding: 0;
    flex-shrink: 0;
  }

  .page-body {
    display: flex;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    gap: 0.75rem;
  }

  .folders-sidebar {
    width: 192px;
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

  .table-head {
    display: grid;
    grid-template-columns: minmax(12rem, 2fr) 7rem 6rem 6.5rem 6rem auto;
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

  .adr-row {
    display: grid;
    grid-template-columns: minmax(12rem, 2fr) 7rem 6rem 6.5rem 6rem auto;
    padding: 0.7rem 1rem;
    border-bottom: 1px solid var(--border);
    align-items: center;
    gap: 0.75rem;
    transition: background 120ms ease;
  }
  .adr-row:last-child { border-bottom: none; }
  .adr-row:hover { background: var(--field-fill); }

  .adr-pattern-col {
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  .adr-pattern {
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--text-primary);
    font-family: var(--font-mono);
    word-break: break-all;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.12rem 0.5rem;
    border-radius: 999px;
    font-size: 0.6875rem;
    font-weight: 500;
    border: 1px solid var(--border);
    background: var(--field-fill);
    color: var(--text-secondary);
    white-space: nowrap;
    width: fit-content;
    text-transform: capitalize;
  }
  .chip-allow {
    background: var(--success-soft);
    color: var(--success);
    border-color: rgba(16, 185, 129, 0.3);
    font-weight: 600;
    text-transform: uppercase;
  }
  .chip-block {
    background: var(--error-soft);
    color: var(--error);
    border-color: rgba(239, 68, 68, 0.3);
    font-weight: 600;
    text-transform: uppercase;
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
  .btn-row:hover { background: var(--field-fill); border-color: var(--text-secondary); }
  .btn-row-icon { width: 2rem; padding: 0; justify-content: center; }
  .btn-row-danger {
    border-color: rgba(239, 68, 68, 0.35);
    color: var(--error);
    background: transparent;
  }
  .btn-row-danger:hover {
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
  .field-input, .field-select {
    width: 100%;
    height: 2.125rem;
    padding: 0 0.65rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--field-fill);
    color: var(--text-primary);
    font-size: 0.8125rem;
    box-sizing: border-box;
    outline: none;
  }
  .field-input:focus, .field-select:focus { border-color: var(--accent); }
  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0.65rem; }

  .hints-row { display: flex; flex-wrap: wrap; gap: 0.35rem; }
  .hint-chip {
    padding: 0.18rem 0.5rem;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-secondary);
    font-family: var(--font-mono);
    font-size: 0.7rem;
    cursor: pointer;
  }
  .hint-chip:hover { color: var(--text-primary); background: var(--field-fill); }

  .form-footer {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.5rem;
    padding-top: 0.5rem;
    border-top: 1px solid var(--border);
  }

  @keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  .spin { animation: spin 0.9s linear infinite; }

  @media (max-width: 960px) {
    .folders-sidebar { display: none; }
    .page-topbar {
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .mailbox-select-slot {
      order: 1;
      flex: 1 1 0;
      min-width: 0;
      max-width: none;
    }
    .btn-refresh-icon {
      order: 2;
    }
    .btn-add-rule {
      order: 2;
      padding: 0 0.6rem;
    }
    .category-toggle-container {
      order: 3;
      width: 100%;
      flex: 0 0 100%;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
    }
    .toggle-tab-btn {
      justify-content: center;
    }
    .search-wrap {
      order: 4;
      flex: 0 0 100%;
      width: 100%;
      min-width: 0;
    }
    .table-head { display: none; }
    .adr-row {
      grid-template-columns: 1fr;
      gap: 0.45rem;
      padding: 0.85rem 1rem;
    }
    .row-actions { justify-content: flex-start; }
  }
`;

export default component$(() => {
  useStylesScoped$(STYLES);
  const ctx = useAppContext();

  const rules = useSignal<InboxAddressRule[]>([]);
  const mailboxes = useSignal<InboxMailbox[]>([]);
  const loading = useSignal(true);
  const error = useSignal<string | null>(null);
  const notice = useSignal<string | null>(null);

  // Filters
  const searchQuery = useSignal("");
  const actionTab = useSignal<ActionTab>("all");
  const directionFilter = useSignal<DirectionFilter>("all");
  const reasonFilter = useSignal<ReasonFilter>("all");
  const mailboxFilter = useSignal<string>("__all__");
  const confirmDeleteId = useSignal<string | null>(null);

  // Add SlideOver state
  const formOpen = useSignal(false);
  const saving = useSignal(false);
  const fPattern = useSignal("");
  const fMailboxId = useSignal("");
  const fDirection = useSignal<"in" | "out">("in");
  const fAction = useSignal<"allow" | "block">("block");
  const fReason = useSignal<"manual" | "policy" | "bounce" | "complaint">("manual");

  const loadData = $(async (force = false) => {
    const pid = ctx.activeProfileId.value;
    if (!pid) return;
    if (!force && addrRulesCache.data && addrRulesCache.profileId === pid) {
      rules.value = addrRulesCache.data;
      mailboxes.value = addrRulesCache.mailboxes ?? [];
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = null;
    const [res, mbRes] = await Promise.all([
      safeInvoke<InboxAddressRule[] | null>("inbox_list_address_rules", { mailboxId: null }, null, 2000),
      safeInvoke<InboxMailbox[] | null>("inbox_list_mailboxes", undefined, null, 2000),
    ]);
    if (res !== null) {
      addrRulesCache.data = res;
      addrRulesCache.mailboxes = mbRes ?? [];
      addrRulesCache.profileId = pid;
      rules.value = res;
      mailboxes.value = mbRes ?? [];
    } else {
      error.value = "Failed to load address rules.";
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

  const actionCounts = useComputed$(() => {
    let allow = 0;
    let block = 0;
    for (const r of rules.value) {
      if (r.action === "allow") allow++;
      else block++;
    }
    return { all: rules.value.length, allow, block };
  });

  const dirCounts = useComputed$(() => {
    let inbound = 0;
    let outbound = 0;
    for (const r of rules.value) {
      if (r.direction === "out") outbound++;
      else inbound++;
    }
    return { in: inbound, out: outbound };
  });

  const filtered = useComputed$(() => {
    const q = searchQuery.value.trim().toLowerCase();
    return rules.value.filter((r) => {
      if (actionTab.value !== "all" && r.action !== actionTab.value) return false;
      if (directionFilter.value !== "all" && r.direction !== directionFilter.value) return false;
      if (reasonFilter.value !== "all" && r.reason !== reasonFilter.value) return false;
      if (mailboxFilter.value !== "__all__" && (r.mailbox_id || "") !== mailboxFilter.value) return false;
      if (q) {
        const hay = `${r.pattern} ${r.reason} ${r.source}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  const handleDelete = $(async (id: string) => {
    try {
      await inboxRemoveAddressRule(id);
      const list = rules.value.filter((x) => x.id !== id);
      rules.value = list;
      addrRulesCache.data = list;
      confirmDeleteId.value = null;
      notice.value = "Address rule removed.";
    } catch (e: any) {
      error.value = e?.message ?? "Failed to remove address rule.";
    }
  });

  const handleCreate = $(async () => {
    if (!fPattern.value.trim()) return;
    saving.value = true;
    error.value = null;
    try {
      const created = await inboxAddAddressRule({
        pattern: fPattern.value.trim(),
        direction: fDirection.value,
        action: fAction.value,
        reason: fReason.value,
        source: "manual",
        mailboxId: fMailboxId.value || undefined,
      });
      const list = [...rules.value, created];
      rules.value = list;
      addrRulesCache.data = list;
      formOpen.value = false;
      fPattern.value = "";
      notice.value = `Added ${created.action} rule for ${created.pattern}.`;
    } catch (e: any) {
      error.value = e?.message ?? "Failed to add address rule.";
    } finally {
      saving.value = false;
    }
  });

  const mailboxOptions: InboxSelectOption[] = [
    { value: "__all__", label: `All Mailboxes (${rules.value.length})`, icon: "mailbox" },
    { value: "", label: "Global Rules", icon: "globe" },
    ...mailboxes.value.map((mb) => ({
      value: mb.id,
      label: mb.address,
      icon: "mail" as const,
    })),
  ];

  return (
    <div class="adr-page">
      {/* Topbar: Toggle, Mailbox Dropdown, Search, Refresh icon, Add Rule all in one div */}
      <div class="page-topbar">
        <div class="category-toggle-container" role="tablist" aria-label="Direction filter">
          <button
            type="button"
            class={`toggle-tab-btn ${directionFilter.value === "all" ? "active" : ""}`}
            onClick$={() => { directionFilter.value = "all"; }}
          >
            <LuLayers style="width:13px;height:13px;" />
            All
          </button>
          <button
            type="button"
            class={`toggle-tab-btn ${directionFilter.value === "in" ? "active" : ""}`}
            onClick$={() => { directionFilter.value = "in"; }}
          >
            <LuArrowDownLeft style="width:13px;height:13px;" />
            Inbound
          </button>
          <button
            type="button"
            class={`toggle-tab-btn ${directionFilter.value === "out" ? "active" : ""}`}
            onClick$={() => { directionFilter.value = "out"; }}
          >
            <LuArrowUpRight style="width:13px;height:13px;" />
            Outbound
          </button>
        </div>

        <div class="mailbox-select-slot">
          <InboxSelectPopover
            fullWidth
            value={mailboxFilter.value}
            options={mailboxOptions}
            ariaLabel="Filter by mailbox"
            onChange$={(val) => { mailboxFilter.value = val; }}
          />
        </div>

        <div class="search-wrap">
          <LuSearch class="search-icon" stroke-width="1.25" />
          <input
            type="text"
            class="search-input"
            placeholder="Search patterns, e.g. *@domain.com or sender…"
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

        <button
          type="button"
          class="btn-action btn-refresh-icon"
          title="Refresh address rules"
          aria-label="Refresh address rules"
          onClick$={() => loadData(true)}
        >
          <LuRefreshCw
            style="width:0.875rem;height:0.875rem;flex-shrink:0;display:block;"
            class={loading.value ? "spin" : ""}
            stroke-width="1.5"
          />
        </button>

        <button
          type="button"
          class="btn-action btn-add-rule"
          onClick$={() => { formOpen.value = true; }}
        >
          <LuPlus style="width:0.85rem;height:0.85rem;flex-shrink:0;" stroke-width="1.5" />
          Add Rule
        </button>
      </div>

      {/* Body */}
      <div class="page-body">
        <aside class="folders-sidebar">
          <div class="sidebar-section-label">Action</div>
          <button
            type="button"
            class="folder-btn"
            data-active={actionTab.value === "all" ? "true" : "false"}
            onClick$={() => { actionTab.value = "all"; }}
          >
            <span class="folder-left">
              <LuShieldCheck style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
              <span class="folder-label">All Rules</span>
            </span>
            <span class="folder-count">{actionCounts.value.all}</span>
          </button>
          <button
            type="button"
            class="folder-btn"
            data-active={actionTab.value === "allow" ? "true" : "false"}
            onClick$={() => { actionTab.value = "allow"; }}
          >
            <span class="folder-left">
              <span class="state-dot" style="background: var(--success);" />
              <span class="folder-label">Allowed</span>
            </span>
            <span class="folder-count">{actionCounts.value.allow}</span>
          </button>
          <button
            type="button"
            class="folder-btn"
            data-active={actionTab.value === "block" ? "true" : "false"}
            onClick$={() => { actionTab.value = "block"; }}
          >
            <span class="folder-left">
              <span class="state-dot" style="background: var(--error);" />
              <span class="folder-label">Blocked</span>
            </span>
            <span class="folder-count">{actionCounts.value.block}</span>
          </button>

          <div class="sidebar-section-label">Direction</div>
          <button
            type="button"
            class="folder-btn"
            data-active={directionFilter.value === "all" ? "true" : "false"}
            onClick$={() => { directionFilter.value = "all"; }}
          >
            <span class="folder-left"><span class="folder-label">Any Direction</span></span>
            <span class="folder-count">{rules.value.length}</span>
          </button>
          <button
            type="button"
            class="folder-btn"
            data-active={directionFilter.value === "in" ? "true" : "false"}
            onClick$={() => { directionFilter.value = "in"; }}
          >
            <span class="folder-left">
              <LuArrowDownLeft style="width:0.82rem;height:0.82rem;" stroke-width="1.25" />
              <span class="folder-label">Inbound</span>
            </span>
            <span class="folder-count">{dirCounts.value.in}</span>
          </button>
          <button
            type="button"
            class="folder-btn"
            data-active={directionFilter.value === "out" ? "true" : "false"}
            onClick$={() => { directionFilter.value = "out"; }}
          >
            <span class="folder-left">
              <LuArrowUpRight style="width:0.82rem;height:0.82rem;" stroke-width="1.25" />
              <span class="folder-label">Outbound</span>
            </span>
            <span class="folder-count">{dirCounts.value.out}</span>
          </button>

          <div class="sidebar-section-label">Reason</div>
          {(["all", "manual", "policy", "bounce", "complaint"] as ReasonFilter[]).map((rs) => (
            <button
              key={rs}
              type="button"
              class="folder-btn"
              data-active={reasonFilter.value === rs ? "true" : "false"}
              onClick$={() => { reasonFilter.value = rs; }}
            >
              <span class="folder-left">
                <span class="folder-label" style="text-transform:capitalize;">{rs === "all" ? "All Reasons" : rs}</span>
              </span>
            </button>
          ))}
        </aside>

        <section class="main-panel">
          <div class="tabs-bar">
            <div class="tabs">
              {(
                [
                  { key: "all", label: "All Rules", count: actionCounts.value.all },
                  { key: "allow", label: "Allowlist", count: actionCounts.value.allow },
                  { key: "block", label: "Blocklist", count: actionCounts.value.block },
                ] as { key: ActionTab; label: string; count: number }[]
              ).map((tb) => (
                <button
                  key={tb.key}
                  type="button"
                  class="tab"
                  data-active={actionTab.value === tb.key ? "true" : "false"}
                  onClick$={() => { actionTab.value = tb.key; }}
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

          {!loading.value && filtered.value.length > 0 && (
            <div class="table-head">
              <span>Pattern</span>
              <span>Direction</span>
              <span>Action</span>
              <span>Reason</span>
              <span>Source</span>
              <span style="text-align:right;">Actions</span>
            </div>
          )}

          <div class="list-scroll">
            {loading.value ? (
              <div class="empty-state">Loading address rules…</div>
            ) : filtered.value.length === 0 ? (
              <div class="empty-state">
                <LuShieldCheck style="width:1.75rem;height:1.75rem;opacity:0.6;" stroke-width="1.25" />
                <h3>{rules.value.length === 0 ? "No address rules yet" : "No matching rules"}</h3>
                <span>
                  {rules.value.length === 0
                    ? "Allow trusted VIP domains or block spam patterns across inbound and outbound mail."
                    : "Try clearing your search or switching action/direction filters."}
                </span>
                {rules.value.length === 0 && (
                  <button
                    type="button"
                    class="btn-action"
                    style="margin-top:0.4rem;"
                    onClick$={() => { formOpen.value = true; }}
                  >
                    <LuPlus style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
                    Add Rule
                  </button>
                )}
              </div>
            ) : (
              filtered.value.map((rule) => {
                const scopeLabel = rule.mailbox_id
                  ? mailboxAddressMap.value[rule.mailbox_id] || rule.mailbox_id
                  : "Global";
                return (
                  <div key={rule.id} class="adr-row">
                    <div class="adr-pattern-col">
                      <span class="adr-pattern">{rule.pattern}</span>
                      <span class="chip">
                        {rule.mailbox_id ? <LuMailbox style="width:0.65rem;height:0.65rem;" /> : <LuGlobe style="width:0.65rem;height:0.65rem;" />}
                        {scopeLabel}
                      </span>
                    </div>

                    <div>
                      <span class="chip">
                        {rule.direction === "out" ? (
                          <LuArrowUpRight style="width:0.72rem;height:0.72rem;" />
                        ) : (
                          <LuArrowDownLeft style="width:0.72rem;height:0.72rem;" />
                        )}
                        {DIR_LABEL[rule.direction] ?? rule.direction}
                      </span>
                    </div>

                    <div>
                      <span class={`chip ${rule.action === "allow" ? "chip-allow" : "chip-block"}`}>
                        {rule.action}
                      </span>
                    </div>

                    <div>
                      <span class="chip">{rule.reason}</span>
                    </div>

                    <div>
                      <span class="chip">{rule.source}</span>
                    </div>

                    <div class="row-actions">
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
                          title="Remove rule"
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

      {/* Add Address Rule SlideOver */}
      <SlideOver
        open={formOpen}
        title="Add Address Rule"
        subtitle="Allow or block email addresses, domains, or wildcards"
        width="440px"
        icon="plus"
      >
        <div class="form-stack">
          <div class="field">
            <label class="field-label">Pattern</label>
            <input
              type="text"
              class="field-input"
              style="font-family: var(--font-mono);"
              placeholder="e.g. *@spam.com or alice@company.com"
              value={fPattern.value}
              onInput$={(e) => { fPattern.value = (e.target as HTMLInputElement).value; }}
            />
            <div class="hints-row">
              {PATTERN_HINTS.map((hint) => (
                <button
                  key={hint}
                  type="button"
                  class="hint-chip"
                  onClick$={() => { fPattern.value = hint; }}
                >
                  {hint}
                </button>
              ))}
            </div>
          </div>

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

          <div class="grid-2">
            <div class="field">
              <label class="field-label">Direction</label>
              <select
                class="field-select"
                value={fDirection.value}
                onChange$={(e) => { fDirection.value = (e.target as HTMLSelectElement).value as "in" | "out"; }}
              >
                <option value="in">Inbound</option>
                <option value="out">Outbound</option>
              </select>
            </div>
            <div class="field">
              <label class="field-label">Action</label>
              <select
                class="field-select"
                value={fAction.value}
                onChange$={(e) => { fAction.value = (e.target as HTMLSelectElement).value as "allow" | "block"; }}
              >
                <option value="block">Block</option>
                <option value="allow">Allow</option>
              </select>
            </div>
          </div>

          <div class="field">
            <label class="field-label">Reason</label>
            <select
              class="field-select"
              value={fReason.value}
              onChange$={(e) => { fReason.value = (e.target as HTMLSelectElement).value as typeof fReason.value; }}
            >
              <option value="manual">Manual</option>
              <option value="policy">Policy</option>
              <option value="bounce">Bounce</option>
              <option value="complaint">Complaint</option>
            </select>
          </div>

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
              disabled={saving.value || !fPattern.value.trim()}
              onClick$={handleCreate}
            >
              {saving.value ? "Saving…" : "Add Rule"}
            </button>
          </div>
        </div>
      </SlideOver>
    </div>
  );
});

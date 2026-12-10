// src/routes/dashboard/inbox/unsubscriber/index.tsx
//
// WHAT: Bulk Unsubscriber & Cold Email Blocker Preset Console.
//       - Grouped newsletter/promo senders with total emails, unread count, read rate %
//       - Safe one-click Unsubscribe + Archive (HTTPS-validated + remote Gmail/Outlook archive sync)
//       - Auto-Archive (`inbox_rules` preset), Keep, or Block (`inbox_address_rules`) per sender
//       - Cold Email Blocker configuration stored directly as an `inbox_rules` preset (NO auto-reply)
//       - Cold outreach audit feed with "Not Cold" recovery (restores INBOX locally & remotely)
//
// RULES: Pure Qwik SSG, useStylesScoped$, 2rem height controls, var(--surface-2) search fill.

import {
  component$,
  useSignal,
  useComputed$,
  useVisibleTask$,
  useStylesScoped$,
  $,
} from "@builder.io/qwik";
import {
  LuSearch,
  LuX,
  LuRefreshCw,
  LuMailMinus,
  LuShieldAlert,
  LuArchive,
  LuCheck,
  LuBan,
  LuExternalLink,
} from "@qwikest/icons/lucide";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useAppContext } from "~/lib/app-context";
import { safeInvoke } from "~/components/insights/types";
import { InboxSelectPopover, type InboxSelectOption } from "~/components/inbox";
import type {
  InboxColdBlockerConfig,
  InboxMailbox,
  InboxSubscriptionSender,
  InboxThread,
} from "~/lib/types";
import {
  inboxGetColdBlockerConfig,
  inboxListSubscriptions,
  inboxMarkNotCold,
  inboxSetSenderSubscriptionMode,
  inboxUnsubscribeSender,
  inboxUpsertColdBlockerConfig,
} from "~/lib/ipc";

type ViewMode = "subscriptions" | "cold";
type SubFilter = "all" | "low_read" | "auto_archive" | "kept" | "blocked";

const unsubCache: {
  subs: InboxSubscriptionSender[] | null;
  coldConfig: InboxColdBlockerConfig | null;
  coldThreads: InboxThread[] | null;
  mailboxes: InboxMailbox[] | null;
  profileId: string | null;
} = {
  subs: null,
  coldConfig: null,
  coldThreads: null,
  mailboxes: null,
  profileId: null,
};

const STYLES = `
  .unsub-page {
    display: flex;
    flex-direction: column;
    height: calc(100vh - 5rem);
    min-height: 520px;
    padding: 0;
    gap: 0.75rem;
    overflow: hidden;
  }

  .page-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    flex-wrap: wrap;
    flex-shrink: 0;
  }

  .topbar-left {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex: 1 1 auto;
    min-width: 0;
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

  .mailbox-slot {
    width: 14rem;
    flex-shrink: 0;
  }

  .search-wrap {
    position: relative;
    flex: 1 1 12rem;
    min-width: 8rem;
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
  }

  .topbar-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-shrink: 0;
  }

  .btn-action {
    height: 2rem;
    padding: 0 0.75rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.8125rem;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    box-sizing: border-box;
    white-space: nowrap;
  }
  .btn-action:hover:not(:disabled) {
    background: var(--field-fill);
    border-color: var(--text-secondary);
  }
  .btn-action:disabled { opacity: 0.55; cursor: not-allowed; }
  .btn-refresh-icon { width: 2rem; padding: 0; justify-content: center; }

  .page-body {
    display: flex;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    gap: 0.75rem;
  }

  .sidebar {
    width: 196px;
    min-width: 180px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    padding: 0.5rem;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    flex-shrink: 0;
  }
  .sidebar-label {
    font-size: 0.68rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-secondary);
    padding: 0.45rem 0.6rem 0.15rem;
  }
  .side-btn {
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
  }
  .side-btn[data-active="true"] {
    background: var(--field-fill);
    border-color: var(--border);
    color: var(--text-primary);
    font-weight: 600;
  }
  .count-pill {
    font-size: 0.7rem;
    padding: 0.05rem 0.4rem;
    border-radius: 999px;
    background: var(--surface-3);
    color: var(--text-secondary);
  }

  .main-panel {
    flex: 1;
    min-width: 0;
    min-height: 0;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.65rem 1rem;
    border-bottom: 1px solid var(--border);
    font-size: 0.8rem;
    color: var(--text-secondary);
    gap: 0.5rem;
  }

  .banner {
    padding: 0.5rem 0.85rem;
    border-bottom: 1px solid var(--border);
    background: var(--field-fill);
    font-size: 0.8rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .list-scroll {
    flex: 1;
    overflow-y: auto;
  }

  .sub-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.75rem 1rem;
    border-bottom: 1px solid var(--border);
  }
  .sub-row:last-child { border-bottom: none; }
  .sub-row:hover { background: var(--field-fill); }

  .sub-left {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    min-width: 0;
    flex: 1;
  }

  .sub-info {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    min-width: 0;
  }
  .sub-title-line {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    flex-wrap: wrap;
  }
  .sub-name {
    font-size: 0.84rem;
    font-weight: 600;
    color: var(--text-primary);
  }
  .sub-email {
    font-size: 0.76rem;
    color: var(--text-secondary);
    font-family: var(--font-mono);
  }
  .chip {
    display: inline-flex;
    align-items: center;
    padding: 0.08rem 0.45rem;
    border-radius: 999px;
    font-size: 0.68rem;
    border: 1px solid var(--border);
    background: var(--surface-3);
    color: var(--text-secondary);
  }

  .row-actions {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    flex-shrink: 0;
    flex-wrap: wrap;
  }
  .btn-row {
    height: 2rem;
    padding: 0 0.6rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.74rem;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    box-sizing: border-box;
    white-space: nowrap;
  }
  .btn-row:hover:not(:disabled) { border-color: var(--text-secondary); background: var(--field-fill); }
  .btn-row:disabled { opacity: 0.55; cursor: not-allowed; }
  .btn-row-danger { border-color: rgba(239, 68, 68, 0.35); color: var(--error); }

  .cold-card {
    padding: 1rem;
    border-bottom: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
  .cold-textarea {
    width: 100%;
    min-height: 4.5rem;
    padding: 0.55rem 0.7rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--field-fill);
    color: var(--text-primary);
    font-size: 0.8125rem;
    font-family: inherit;
    box-sizing: border-box;
    resize: vertical;
  }
  .toggle-check {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.8rem;
    color: var(--text-primary);
    cursor: pointer;
  }

  .empty-state {
    padding: 3rem 1.5rem;
    text-align: center;
    color: var(--text-secondary);
    font-size: 0.85rem;
  }

  @media (max-width: 960px) {
    .sidebar { display: none; }
    .sub-row { flex-direction: column; align-items: stretch; }
    .row-actions { justify-content: flex-start; }
  }
`;

export default component$(() => {
  useStylesScoped$(STYLES);
  const ctx = useAppContext();

  const viewMode = useSignal<ViewMode>("subscriptions");
  const subFilter = useSignal<SubFilter>("all");
  const mailboxId = useSignal("__all__");
  const searchQuery = useSignal("");

  const subs = useSignal<InboxSubscriptionSender[]>([]);
  const mailboxes = useSignal<InboxMailbox[]>([]);
  const coldConfig = useSignal<InboxColdBlockerConfig | null>(null);
  const coldThreads = useSignal<InboxThread[]>([]);
  const selectedSenders = useSignal<string[]>([]);

  const cEnabled = useSignal(false);
  const cArchive = useSignal(false);
  const cPrompt = useSignal("");

  const loading = useSignal(true);
  const busySender = useSignal<string | null>(null);
  const savingCold = useSignal(false);
  const notice = useSignal<string | null>(null);
  const error = useSignal<string | null>(null);

  const loadData = $(async (force = false) => {
    const pid = ctx.activeProfileId.value;
    if (!pid) return;

    if (!force && unsubCache.subs && unsubCache.profileId === pid) {
      subs.value = unsubCache.subs;
      mailboxes.value = unsubCache.mailboxes ?? [];
      coldConfig.value = unsubCache.coldConfig;
      coldThreads.value = unsubCache.coldThreads ?? [];
      if (coldConfig.value) {
        cEnabled.value = coldConfig.value.enabled;
        cArchive.value = coldConfig.value.archive_on_match;
        cPrompt.value = coldConfig.value.prompt;
      }
      loading.value = false;
      return;
    }

    loading.value = true;
    error.value = null;
    const [subRows, mbRows, coldCfg, threadRows] = await Promise.all([
      inboxListSubscriptions(mailboxId.value === "__all__" ? undefined : mailboxId.value, 120),
      safeInvoke<InboxMailbox[]>("inbox_list_mailboxes", undefined, [], 2500),
      inboxGetColdBlockerConfig(),
      safeInvoke<InboxThread[]>("inbox_list_threads", { mailboxId: null, stateFilter: null, limit: 150 }, [], 2500),
    ]);

    const coldOnly = (threadRows ?? []).filter((t) => t.category === "cold_email");
    unsubCache.subs = subRows;
    unsubCache.mailboxes = mbRows ?? [];
    unsubCache.coldConfig = coldCfg;
    unsubCache.coldThreads = coldOnly;
    unsubCache.profileId = pid;

    subs.value = subRows;
    mailboxes.value = mbRows ?? [];
    coldConfig.value = coldCfg;
    coldThreads.value = coldOnly;
    if (coldCfg) {
      cEnabled.value = coldCfg.enabled;
      cArchive.value = coldCfg.archive_on_match;
      cPrompt.value = coldCfg.prompt;
    }
    loading.value = false;
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const pid = track(() => ctx.activeProfileId.value);
    if (!pid) return;
    await loadData(false);
  });

  const filteredSubs = useComputed$(() => {
    const q = searchQuery.value.trim().toLowerCase();
    return subs.value.filter((s) => {
      if (subFilter.value === "low_read" && s.read_rate_pct > 20) return false;
      if (subFilter.value === "auto_archive" && s.status !== "auto_archive") return false;
      if (subFilter.value === "kept" && s.status !== "kept") return false;
      if (subFilter.value === "blocked" && s.status !== "blocked") return false;
      if (q) {
        const hay = `${s.sender_email} ${s.sender_name || ""} ${s.domain}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  const handleUnsubscribe = $(async (s: InboxSubscriptionSender) => {
    busySender.value = s.sender_email;
    error.value = null;
    notice.value = null;
    try {
      const res = await inboxUnsubscribeSender({
        senderEmail: s.sender_email,
        messageId: s.sample_message_id || undefined,
        alsoAutoArchive: true,
      });
      if (res.unsubscribe_url && res.method === "https_url") {
        try { await openUrl(res.unsubscribe_url); } catch { /* ignore */ }
      }
      notice.value = `Unsubscribed & archived ${res.archived_threads} thread(s) from ${s.sender_email} (${res.method}).`;
      await loadData(true);
    } catch (e: any) {
      error.value = typeof e === "string" ? e : (e?.message ?? "Failed to unsubscribe");
    } finally {
      busySender.value = null;
    }
  });

  const handleMode = $(async (senderEmail: string, mode: "auto_archive" | "keep" | "block") => {
    busySender.value = senderEmail;
    error.value = null;
    try {
      await inboxSetSenderSubscriptionMode(senderEmail, mode);
      notice.value = `Updated ${senderEmail} -> ${mode.replace("_", " ")}.`;
      await loadData(true);
    } catch (e: any) {
      error.value = typeof e === "string" ? e : (e?.message ?? "Failed to update sender mode");
    } finally {
      busySender.value = null;
    }
  });

  const handleBulkAutoArchive = $(async () => {
    if (selectedSenders.value.length === 0) return;
    error.value = null;
    for (const email of selectedSenders.value) {
      try {
        await inboxSetSenderSubscriptionMode(email, "auto_archive");
      } catch { /* continue */ }
    }
    notice.value = `Auto-archived ${selectedSenders.value.length} selected sender(s).`;
    selectedSenders.value = [];
    await loadData(true);
  });

  const handleSaveCold = $(async () => {
    savingCold.value = true;
    error.value = null;
    try {
      const saved = await inboxUpsertColdBlockerConfig({
        enabled: cEnabled.value,
        archiveOnMatch: cArchive.value,
        prompt: cPrompt.value,
        mailboxId: mailboxId.value === "__all__" ? undefined : mailboxId.value,
      });
      coldConfig.value = saved;
      notice.value = "Cold Email Blocker preset rule saved.";
    } catch (e: any) {
      error.value = typeof e === "string" ? e : (e?.message ?? "Failed to save Cold Email Blocker");
    } finally {
      savingCold.value = false;
    }
  });

  const handleNotCold = $(async (th: InboxThread) => {
    busySender.value = th.id;
    error.value = null;
    try {
      const res = await inboxMarkNotCold(th.id, false);
      notice.value = `Restored "${th.subject || th.id}" to Inbox (${res.sender_excluded} added to learned exclude).`;
      await loadData(true);
    } catch (e: any) {
      error.value = typeof e === "string" ? e : (e?.message ?? "Failed to mark Not Cold");
    } finally {
      busySender.value = null;
    }
  });

  const mbOptions: InboxSelectOption[] = [
    { value: "__all__", label: `All Mailboxes (${mailboxes.value.length})`, icon: "mailbox" },
    ...mailboxes.value.map((m) => ({ value: m.id, label: m.address, icon: "mail" as const })),
  ];

  return (
    <div class="unsub-page">
      <div class="page-topbar">
        <div class="topbar-left">
          <div class="view-toggle" role="tablist">
            <button
              type="button"
              class={`view-toggle-btn ${viewMode.value === "subscriptions" ? "active" : ""}`}
              onClick$={() => { viewMode.value = "subscriptions"; }}
            >
              <LuMailMinus style="width:0.8rem;height:0.8rem;" stroke-width="1.25" />
              Unsubscriber ({subs.value.length})
            </button>
            <button
              type="button"
              class={`view-toggle-btn ${viewMode.value === "cold" ? "active" : ""}`}
              onClick$={() => { viewMode.value = "cold"; }}
            >
              <LuShieldAlert style="width:0.8rem;height:0.8rem;" stroke-width="1.25" />
              Cold Blocker ({coldThreads.value.length})
            </button>
          </div>

          <div class="mailbox-slot">
            <InboxSelectPopover
              fullWidth
              value={mailboxId.value}
              options={mbOptions}
              ariaLabel="Filter by mailbox"
              onChange$={(val) => {
                mailboxId.value = val;
                loadData(true);
              }}
            />
          </div>

          <div class="search-wrap">
            <LuSearch class="search-icon" stroke-width="1.25" />
            <input
              type="text"
              class="search-input"
              placeholder="Search senders or domains…"
              value={searchQuery.value}
              onInput$={(e) => { searchQuery.value = (e.target as HTMLInputElement).value; }}
            />
            {searchQuery.value && (
              <button type="button" class="search-clear" onClick$={() => { searchQuery.value = ""; }}>
                <LuX style="width:0.85rem;height:0.85rem;" />
              </button>
            )}
          </div>
        </div>

        <div class="topbar-actions">
          {selectedSenders.value.length > 0 && viewMode.value === "subscriptions" && (
            <button type="button" class="btn-action" onClick$={handleBulkAutoArchive}>
              <LuArchive style="width:0.85rem;height:0.85rem;" />
              Auto-Archive ({selectedSenders.value.length})
            </button>
          )}
          <button type="button" class="btn-action btn-refresh-icon" title="Refresh" onClick$={() => loadData(true)}>
            <LuRefreshCw style="width:0.85rem;height:0.85rem;" stroke-width="1.5" />
          </button>
        </div>
      </div>

      <div class="page-body">
        <aside class="sidebar">
          <div class="sidebar-label">Senders</div>
          {(
            [
              { key: "all", label: "All Senders", count: subs.value.length },
              { key: "low_read", label: "Low Read (<=20%)", count: subs.value.filter((x) => x.read_rate_pct <= 20).length },
              { key: "auto_archive", label: "Auto-Archived", count: subs.value.filter((x) => x.status === "auto_archive").length },
              { key: "kept", label: "Kept", count: subs.value.filter((x) => x.status === "kept").length },
              { key: "blocked", label: "Blocked", count: subs.value.filter((x) => x.status === "blocked").length },
            ] as { key: SubFilter; label: string; count: number }[]
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              class="side-btn"
              data-active={viewMode.value === "subscriptions" && subFilter.value === item.key ? "true" : "false"}
              onClick$={() => {
                viewMode.value = "subscriptions";
                subFilter.value = item.key;
              }}
            >
              <span>{item.label}</span>
              <span class="count-pill">{item.count}</span>
            </button>
          ))}
        </aside>

        <section class="main-panel">
          {(error.value || notice.value) && (
            <div class="banner">
              <span style={error.value ? "color:var(--error);" : ""}>{error.value || notice.value}</span>
              <button
                type="button"
                class="search-clear"
                style="position:static;transform:none;"
                onClick$={() => { error.value = null; notice.value = null; }}
              >
                <LuX style="width:0.85rem;height:0.85rem;" />
              </button>
            </div>
          )}

          {viewMode.value === "subscriptions" ? (
            <>
              <div class="panel-head">
                <span>Grouped senders · HTTPS one-click unsubscribe with remote Gmail/Outlook archive sync</span>
                <span>{filteredSubs.value.length} senders</span>
              </div>
              <div class="list-scroll">
                {loading.value ? (
                  <div class="empty-state">Scanning senders…</div>
                ) : filteredSubs.value.length === 0 ? (
                  <div class="empty-state">No subscription or bulk senders found matching filters.</div>
                ) : (
                  filteredSubs.value.map((s) => {
                    const isChecked = selectedSenders.value.includes(s.sender_email);
                    const isBusy = busySender.value === s.sender_email;
                    return (
                      <div key={s.sender_email} class="sub-row">
                        <div class="sub-left">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange$={(e) => {
                              const checked = (e.target as HTMLInputElement).checked;
                              selectedSenders.value = checked
                                ? [...selectedSenders.value, s.sender_email]
                                : selectedSenders.value.filter((x) => x !== s.sender_email);
                            }}
                          />
                          <div class="sub-info">
                            <div class="sub-title-line">
                              <span class="sub-name">{s.sender_name || s.sender_email}</span>
                              <span class="sub-email">{s.sender_email}</span>
                              <span class="chip">{s.total_count} emails</span>
                              <span class="chip">{s.read_rate_pct}% read</span>
                              <span class="chip">{s.status}</span>
                            </div>
                          </div>
                        </div>

                        <div class="row-actions">
                          <button
                            type="button"
                            class="btn-row"
                            disabled={isBusy}
                            onClick$={() => handleUnsubscribe(s)}
                          >
                            <LuExternalLink style="width:0.75rem;height:0.75rem;" />
                            {s.unsubscribe_url ? "Unsubscribe & Archive" : "Archive All"}
                          </button>
                          <button
                            type="button"
                            class="btn-row"
                            disabled={isBusy}
                            onClick$={() => handleMode(s.sender_email, "auto_archive")}
                          >
                            <LuArchive style="width:0.75rem;height:0.75rem;" />
                            Auto-Archive
                          </button>
                          <button
                            type="button"
                            class="btn-row"
                            disabled={isBusy}
                            onClick$={() => handleMode(s.sender_email, "keep")}
                          >
                            <LuCheck style="width:0.75rem;height:0.75rem;" />
                            Keep
                          </button>
                          <button
                            type="button"
                            class="btn-row btn-row-danger"
                            disabled={isBusy}
                            onClick$={() => handleMode(s.sender_email, "block")}
                          >
                            <LuBan style="width:0.75rem;height:0.75rem;" />
                            Block
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <div class="list-scroll">
              <div class="cold-card">
                <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;">
                  <strong style="font-size:0.88rem;color:var(--text-primary);">
                    Cold Email Blocker (Preset on Rules Engine v2)
                  </strong>
                  <span class="chip">No auto-reply to sender · CRM contacts automatically bypassed</span>
                </div>
                <div style="display:flex;gap:1rem;flex-wrap:wrap;">
                  <label class="toggle-check">
                    <input
                      type="checkbox"
                      checked={cEnabled.value}
                      onChange$={(e) => { cEnabled.value = (e.target as HTMLInputElement).checked; }}
                    />
                    Enable Cold Email Blocker rule
                  </label>
                  <label class="toggle-check">
                    <input
                      type="checkbox"
                      checked={cArchive.value}
                      onChange$={(e) => { cArchive.value = (e.target as HTMLInputElement).checked; }}
                    />
                    Auto-archive matched cold outreach (label &amp; remove from Inbox)
                  </label>
                </div>
                <textarea
                  class="cold-textarea"
                  value={cPrompt.value}
                  onInput$={(e) => { cPrompt.value = (e.target as HTMLTextAreaElement).value; }}
                />
                <div style="display:flex;justify-content:flex-end;">
                  <button type="button" class="btn-action" disabled={savingCold.value} onClick$={handleSaveCold}>
                    {savingCold.value ? "Saving…" : "Save Cold Blocker Preset"}
                  </button>
                </div>
              </div>

              <div class="panel-head">
                <span>Detected Cold Outreach ({coldThreads.value.length})</span>
                <span>&quot;Not Cold&quot; restores email to Inbox &amp; excludes sender</span>
              </div>

              {coldThreads.value.length === 0 ? (
                <div class="empty-state">No threads currently marked as Cold Email.</div>
              ) : (
                coldThreads.value.map((th) => (
                  <div key={th.id} class="sub-row">
                    <div class="sub-info" style="flex:1;">
                      <div class="sub-title-line">
                        <span class="sub-name">{th.subject || "(No subject)"}</span>
                        <span class="sub-email">{th.sender_email || ""}</span>
                      </div>
                      <span class="sub-email" style="font-family:inherit;">
                        {th.latest_snippet || ""}
                      </span>
                    </div>
                    <div class="row-actions">
                      <button
                        type="button"
                        class="btn-row"
                        disabled={busySender.value === th.id}
                        onClick$={() => handleNotCold(th)}
                      >
                        <LuCheck style="width:0.75rem;height:0.75rem;" />
                        Not Cold (Restore to Inbox)
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
});

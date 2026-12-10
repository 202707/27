// src/routes/dashboard/agents/notifications/index.tsx
//
// WHAT:  Agent Notifications & Human-in-the-Loop Approvals page (/dashboard/agents/notifications/).
// HOW:   Reads unified items from `agent_tasks` (+ legacy `crm_activities` pending approvals)
//        via `listAgentNotifications`. Supports inline Approve/Reject and Mark-Read without
//        creating a separate awaiting_approval table.
// FLOW:  AppTopbar Bell / AgentTabs Notifications -> resolveAgentApproval / markAgentNotificationRead.

import { component$, $, useSignal, useStylesScoped$, useVisibleTask$ } from "@builder.io/qwik";
import { type DocumentHead, Link } from "@builder.io/qwik-city";
import {
  LuBell,
  LuCheck,
  LuX,
  LuCheckCheck,
  LuRefreshCw,
  LuExternalLink,
  LuSearch,
} from "@qwikest/icons/lucide";
import { useAppContext } from "~/lib/app-context";
import {
  listAgentNotifications,
  markAgentNotificationRead,
  rejectAllAgentApprovals,
  resolveAgentApproval,
} from "~/lib/ipc";
import { formatNotificationOutput, formatSendErrorWarning } from "~/lib/send-warning";
import type { AgentNotificationItem } from "~/lib/types";

const STYLES = `
  .an-page {
    flex: 1;
    width: 100%;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
  .an-search-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    height: 2.25rem;
    padding: 0 0.75rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    box-sizing: border-box;
    transition: border-color 0.15s ease;
  }
  .an-search-row:focus-within {
    border-color: var(--text-secondary);
  }
  .an-search-input {
    flex: 1;
    min-width: 0;
    border: none;
    outline: none;
    background: transparent;
    color: var(--text-primary);
    font-size: 0.8125rem;
    line-height: 1.4;
  }
  .an-search-input::placeholder {
    color: var(--text-secondary);
  }
  .an-search-clear {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.35rem;
    height: 1.35rem;
    border: none;
    border-radius: 0.3rem;
    background: transparent;
    color: var(--text-secondary);
    cursor: pointer;
    flex-shrink: 0;
  }
  .an-search-clear:hover {
    color: var(--text-primary);
    background: var(--surface-1);
  }
  .an-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.75rem;
  }
  .an-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
    flex-shrink: 0;
  }
  .an-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    height: 2.125rem;
    padding: 0 0.875rem;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.8125rem;
    font-weight: 500;
    cursor: pointer;
    transition: border-color 0.15s ease, color 0.15s ease;
  }
  .an-btn:hover:not(:disabled) { border-color: var(--text-secondary); }
  .an-btn:disabled { opacity: 0.55; cursor: not-allowed; }
  .an-btn.is-secondary {
    color: var(--text-secondary);
  }
  .an-btn.is-secondary:hover:not(:disabled) {
    color: var(--text-primary);
  }
  .an-tabs {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    -ms-overflow-style: none;
    -webkit-overflow-scrolling: touch;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    padding: 2px;
    width: fit-content;
    max-width: 100%;
    box-sizing: border-box;
  }
  .an-tabs::-webkit-scrollbar {
    display: none;
  }
  .an-tab {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    height: 1.875rem;
    padding: 0 0.75rem;
    border-radius: 0.375rem;
    border: none;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.78rem;
    font-weight: 500;
    cursor: pointer;
    flex-shrink: 0;
    white-space: nowrap;
    transition: background 0.15s ease, color 0.15s ease;
  }
  .an-tab:hover {
    color: var(--text-primary);
  }
  .an-tab.is-active {
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    font-weight: 600;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  }
  .an-list {
    display: flex;
    flex-direction: column;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    overflow: hidden;
  }
  .an-card {
    background: var(--surface-2);
    border-bottom: 1px solid var(--border);
    padding: 0.75rem 1rem;
    display: flex;
    flex-direction: row;
    align-items: stretch;
    justify-content: space-between;
    gap: 1rem;
  }
  .an-card:last-child {
    border-bottom: none;
  }
  .an-card-main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .an-card-side {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    justify-content: space-between;
    gap: 0.5rem;
    flex-shrink: 0;
  }
  .an-meta {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.72rem;
    color: var(--text-secondary);
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .an-dot {
    width: 5px;
    height: 5px;
    border-radius: 1.5px;
    background: var(--button-primary-bg);
    flex-shrink: 0;
  }
  .an-time {
    font-size: 0.72rem;
    color: var(--text-secondary);
    flex-shrink: 0;
    line-height: 1.2;
  }
  .an-card-title {
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--text-primary);
    line-height: 1.35;
    min-width: 0;
    word-break: break-word;
    overflow-wrap: anywhere;
  }
  .an-card.is-unread .an-card-title {
    font-weight: 600;
  }
  .an-reason {
    font-size: 0.78rem;
    color: var(--text-secondary);
    line-height: 1.4;
    white-space: pre-line;
    word-break: break-word;
    overflow-wrap: anywhere;
  }
  .an-item-error {
    font-size: 0.76rem;
    color: #ef4444;
    line-height: 1.4;
    word-break: break-word;
    overflow-wrap: anywhere;
  }
  .an-sources {
    display: flex;
    flex-wrap: nowrap;
    overflow-x: auto;
    max-width: 100%;
    scrollbar-width: none;
    -ms-overflow-style: none;
    -webkit-overflow-scrolling: touch;
    align-items: center;
    gap: 0.35rem;
    margin-top: 0.15rem;
  }
  .an-sources::-webkit-scrollbar {
    display: none;
  }
  .an-source-chip {
    font-size: 0.6875rem;
    line-height: 1.2;
    padding: 0.16rem 0.45rem;
    border-radius: 0.25rem;
    background: transparent;
    border: 1px solid var(--border);
    color: var(--text-secondary);
    flex-shrink: 0;
    white-space: nowrap;
  }
  .an-sources :global(.an-crm-link) {
    display: inline-flex;
    flex-direction: row;
    align-items: center;
    gap: 0.25rem;
    padding: 0.16rem 0.45rem;
    border-radius: 0.25rem;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-secondary);
    font-size: 0.6875rem;
    font-weight: 500;
    line-height: 1.2;
    text-decoration: none;
    white-space: nowrap;
    flex-shrink: 0;
    transition: border-color 0.15s ease, color 0.15s ease;
  }
  .an-sources :global(.an-crm-link:hover) {
    color: var(--text-primary);
    border-color: var(--text-secondary);
  }
  .an-card-actions {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    flex-wrap: nowrap;
    margin-top: auto;
  }
  @media (max-width: 640px) {
    .an-card {
      flex-direction: column;
      align-items: stretch;
      padding: 0.75rem 0.85rem;
      gap: 0.55rem;
    }
    .an-card-side {
      width: 100%;
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
    .an-card-actions {
      margin-top: 0;
    }
  }
  .btn-approve {
    display: inline-flex;
    align-items: center;
    gap: 0.28rem;
    padding: 0.3rem 0.65rem;
    border-radius: 0.35rem;
    border: none;
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    font-size: 0.75rem;
    font-weight: 600;
    cursor: pointer;
  }
  .btn-reject {
    display: inline-flex;
    align-items: center;
    gap: 0.28rem;
    padding: 0.3rem 0.65rem;
    border-radius: 0.35rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-secondary);
    font-size: 0.75rem;
    font-weight: 500;
    cursor: pointer;
  }
  .btn-reject:hover:not(:disabled) {
    color: var(--text-primary);
    border-color: var(--text-secondary);
  }
  .btn-approve:disabled, .btn-reject:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  .an-empty {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    padding: 3.5rem 1.5rem;
    text-align: center;
    color: var(--text-secondary);
    font-size: 0.875rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.65rem;
  }
  .an-error {
    padding: 0.65rem 0.9rem;
    border-radius: 0.5rem;
    background: rgba(239, 68, 68, 0.12);
    border: 1px solid rgba(239, 68, 68, 0.3);
    color: #ef4444;
    font-size: 0.8125rem;
  }
`;

function formatRelTime(ts: number): string {
  if (!ts) return "";
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - ts);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function formatTimestamp(ts: number): string {
  if (!ts) return "";
  try {
    return new Date(ts * 1000).toLocaleString();
  } catch {
    return "";
  }
}

export default component$(() => {
  useStylesScoped$(STYLES);
  const ctx = useAppContext();

  const activeFilter = useSignal<"all" | "approvals" | "unread" | "completed" | "failed">("all");
  const searchQuery = useSignal("");
  const loading = useSignal(true);
  const busyId = useSignal<string | null>(null);
  const rejectingAll = useSignal(false);
  const errMsg = useSignal("");
  const unreadCount = useSignal(0);
  const pendingApprovals = useSignal(0);
  const items = useSignal<AgentNotificationItem[]>([]);

  const loadData = $(async (filterVal?: string) => {
    loading.value = true;
    errMsg.value = "";
    try {
      const f = filterVal || activeFilter.value;
      const res = await listAgentNotifications(f, 100);
      if (res) {
        unreadCount.value = res.unreadCount ?? 0;
        pendingApprovals.value = res.pendingApprovalsCount ?? 0;
        items.value = Array.isArray(res.items) ? res.items : [];
      }
    } catch (e: any) {
      errMsg.value = e?.message || String(e);
    } finally {
      loading.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track, cleanup }) => {
    track(() => ctx.activeProfileId.value);
    if (!ctx.activeProfileId.value) return;
    loadData();

    const onSync = () => loadData();
    window.addEventListener("agent-notifications-updated", onSync);
    cleanup(() => window.removeEventListener("agent-notifications-updated", onSync));
  });

  const handleFilterClick = $(async (_e: Event, el: HTMLButtonElement) => {
    const f = (el.getAttribute("data-filter") || "all") as
      | "all"
      | "approvals"
      | "unread"
      | "completed"
      | "failed";
    activeFilter.value = f;
    await loadData(f);
  });

  const handleMarkAllRead = $(async () => {
    await markAgentNotificationRead({ markAll: true });
    await loadData();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("agent-notifications-updated"));
    }
  });

  const handleRejectAll = $(async () => {
    if (rejectingAll.value || busyId.value || pendingApprovals.value === 0) return;
    rejectingAll.value = true;
    errMsg.value = "";
    try {
      await rejectAllAgentApprovals();
      await loadData();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("agent-notifications-updated"));
        window.dispatchEvent(new CustomEvent("crm-today-refresh"));
      }
    } catch (e: any) {
      errMsg.value = e?.message || String(e);
    } finally {
      rejectingAll.value = false;
    }
  });

  const handleMarkOneRead = $(async (_e: Event, el: HTMLButtonElement) => {
    const id = el.getAttribute("data-read-id") || "";
    if (!id) return;
    await markAgentNotificationRead({ notificationId: id });
    await loadData();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("agent-notifications-updated"));
    }
  });

  const handleResolve = $(async (_e: Event, el: HTMLButtonElement) => {
    const id = el.getAttribute("data-id") || "";
    const approve = el.getAttribute("data-approve") === "true";
    if (!id || busyId.value || rejectingAll.value) return;

    busyId.value = id;
    errMsg.value = "";
    try {
      await resolveAgentApproval(id, approve);
      await loadData();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("agent-notifications-updated"));
        window.dispatchEvent(new CustomEvent("crm-today-refresh"));
      }
    } catch (e: any) {
      errMsg.value = e?.message || String(e);
    } finally {
      busyId.value = null;
    }
  });

  const q = searchQuery.value.trim().toLowerCase();
  const filteredItems = q
    ? items.value.filter((item) => {
        const outText = formatNotificationOutput(item.output, item.title) || "";
        const rText = formatSendErrorWarning(item.reason) || "";
        const eText = formatSendErrorWarning(item.error) || "";
        const haystack = [
          item.title,
          item.agentId,
          item.status,
          item.taskType || "",
          item.action || "",
          rText,
          outText,
          eText,
          ...(item.sources || []),
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      })
    : items.value;

  return (
    <div class="an-page">
      <div class="an-search-row">
        <LuSearch style="width:0.875rem;height:0.875rem;color:var(--text-secondary);flex-shrink:0;" />
        <input
          type="text"
          value={searchQuery.value}
          onInput$={(_e, el) => {
            searchQuery.value = el.value;
          }}
          placeholder="Search notifications by title, agent, summary, or source..."
          aria-label="Search notifications"
          class="an-search-input"
        />
        {searchQuery.value && (
          <button
            type="button"
            onClick$={() => {
              searchQuery.value = "";
            }}
            aria-label="Clear search"
            class="an-search-clear"
          >
            <LuX style="width:0.8rem;height:0.8rem;" />
          </button>
        )}
      </div>

      <div class="an-toolbar">
        <div class="an-tabs">
          <button
            type="button"
            data-filter="all"
            onClick$={handleFilterClick}
            class={`an-tab ${activeFilter.value === "all" ? "is-active" : ""}`}
          >
            All
          </button>
          <button
            type="button"
            data-filter="approvals"
            onClick$={handleFilterClick}
            class={`an-tab ${activeFilter.value === "approvals" ? "is-active" : ""}`}
          >
            Needs Approval ({pendingApprovals.value})
          </button>
          <button
            type="button"
            data-filter="unread"
            onClick$={handleFilterClick}
            class={`an-tab ${activeFilter.value === "unread" ? "is-active" : ""}`}
          >
            Unread ({unreadCount.value})
          </button>
          <button
            type="button"
            data-filter="completed"
            onClick$={handleFilterClick}
            class={`an-tab ${activeFilter.value === "completed" ? "is-active" : ""}`}
          >
            Completed
          </button>
          <button
            type="button"
            data-filter="failed"
            onClick$={handleFilterClick}
            class={`an-tab ${activeFilter.value === "failed" ? "is-active" : ""}`}
          >
            Failed / Rejected
          </button>
        </div>

        <div class="an-actions">
          <button
            type="button"
            disabled={loading.value}
            onClick$={() => loadData()}
            class="an-btn"
          >
            <LuRefreshCw
              style={`width:0.875rem;height:0.875rem;${loading.value ? "animation:spin 1s linear infinite;" : ""}`}
            />
            Refresh
          </button>
          {pendingApprovals.value > 0 && (
            <button
              type="button"
              disabled={rejectingAll.value || !!busyId.value}
              onClick$={handleRejectAll}
              class="an-btn is-secondary"
            >
              <LuX style="width:0.875rem;height:0.875rem;" />
              {rejectingAll.value
                ? "Rejecting…"
                : `Reject all (${pendingApprovals.value})`}
            </button>
          )}
          <button
            type="button"
            disabled={unreadCount.value === 0}
            onClick$={handleMarkAllRead}
            class="an-btn"
          >
            <LuCheckCheck style="width:0.875rem;height:0.875rem;" />
            Mark all read
          </button>
        </div>
      </div>

      {errMsg.value && <div class="an-error">{errMsg.value}</div>}

      {loading.value && items.value.length === 0 ? (
        <div class="an-empty">Loading notifications…</div>
      ) : items.value.length === 0 ? (
        <div class="an-empty">
          <LuBell style="width:1.75rem;height:1.75rem;opacity:0.65;" />
          <div>Nothing here yet — agent proposals and workflow alerts will appear here.</div>
        </div>
      ) : filteredItems.length === 0 ? (
        <div class="an-empty">
          <LuSearch style="width:1.5rem;height:1.5rem;opacity:0.65;" />
          <div>No notifications match "{searchQuery.value.trim()}".</div>
          <button
            type="button"
            onClick$={() => {
              searchQuery.value = "";
            }}
            class="an-btn"
          >
            Clear search
          </button>
        </div>
      ) : (
        <div class="an-list">
          {filteredItems.map((item) => {
            const isApproval = item.status === "awaiting_approval";
            const isFailed = item.status === "failed" || item.status === "rejected";
            const isUnreadOrPending = !item.isRead || isApproval;
            const isBusy = busyId.value === item.id || rejectingAll.value;
            const statusLabel = isApproval ? "Needs approval" : item.status;

            return (
              <div
                key={item.id}
                class={`an-card ${isUnreadOrPending ? "is-unread" : ""}`}
              >
                <div class="an-card-main">
                  <span class="an-meta">
                    {(isUnreadOrPending || isFailed) && <span class="an-dot" />}
                    <span>
                      {item.agentId || "Agent"} · {statusLabel}
                      {item.action ? ` · ${item.action}` : ""}
                    </span>
                  </span>

                  <div class="an-card-title">{item.title}</div>

                  {(() => {
                    const rText = formatSendErrorWarning(item.reason);
                    const oText = formatNotificationOutput(item.output, item.title);
                    return (
                      <>
                        {rText ? <div class="an-reason">{rText}</div> : null}
                        {oText && oText !== rText ? <div class="an-reason">{oText}</div> : null}
                      </>
                    );
                  })()}
                  {(() => {
                    const eText = formatSendErrorWarning(item.error);
                    return eText ? <div class="an-item-error">{eText}</div> : null;
                  })()}

                  {(item.sources.length > 0 ||
                    item.agentId === "crm" ||
                    (item.agentId === "inbox" &&
                      (item.taskType === "digest" ||
                        item.title.toLowerCase().includes("digest")))) && (
                    <div class="an-sources">
                      {item.agentId === "crm" && (
                        <Link
                          href="/dashboard/crm/today/"
                          class="an-crm-link"
                          style={{
                            display: "inline-flex",
                            flexDirection: "row",
                            alignItems: "center",
                            gap: "0.25rem",
                            background: "var(--surface-1)",
                            color: "var(--text-secondary)",
                            fontSize: "0.6875rem",
                            textDecoration: "none",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <LuExternalLink style="width:0.65rem;height:0.65rem;flex-shrink:0;" />
                          <span>Open CRM Today</span>
                        </Link>
                      )}
                      {item.agentId === "inbox" &&
                        (item.taskType === "digest" ||
                          item.title.toLowerCase().includes("digest")) && (
                          <Link
                            href="/dashboard/inbox/review/"
                            class="an-crm-link"
                            style={{
                              display: "inline-flex",
                              flexDirection: "row",
                              alignItems: "center",
                              gap: "0.25rem",
                              background: "var(--surface-1)",
                              color: "var(--text-secondary)",
                              fontSize: "0.6875rem",
                              textDecoration: "none",
                              whiteSpace: "nowrap",
                            }}
                          >
                            <LuExternalLink style="width:0.65rem;height:0.65rem;flex-shrink:0;" />
                            <span>Open Inbox Review</span>
                          </Link>
                        )}
                      {item.sources.map((src) => (
                        <span key={src} class="an-source-chip">
                          {src}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div class="an-card-side">
                  <span class="an-time" title={formatTimestamp(item.createdAt)}>
                    {formatRelTime(item.createdAt)}
                  </span>

                  {isApproval ? (
                    <div class="an-card-actions">
                      <button
                        type="button"
                        data-id={item.id}
                        data-approve="true"
                        disabled={isBusy}
                        onClick$={handleResolve}
                        class="btn-approve"
                      >
                        <LuCheck style="width:0.75rem;height:0.75rem;" />
                        {busyId.value === item.id ? "Applying…" : "Approve"}
                      </button>
                      <button
                        type="button"
                        data-id={item.id}
                        data-approve="false"
                        disabled={isBusy}
                        onClick$={handleResolve}
                        class="btn-reject"
                      >
                        <LuX style="width:0.75rem;height:0.75rem;" />
                        Reject
                      </button>
                    </div>
                  ) : !item.isRead ? (
                    <div class="an-card-actions">
                      <button
                        type="button"
                        data-read-id={item.id}
                        onClick$={handleMarkOneRead}
                        class="btn-reject"
                      >
                        Mark read
                      </button>
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

export const head: DocumentHead = {
  title: "Agent Notifications & Approvals — BusinessKit",
  meta: [
    {
      name: "description",
      content: "Review human-in-the-loop agent approvals, workflow run status, and alerts.",
    },
  ],
};

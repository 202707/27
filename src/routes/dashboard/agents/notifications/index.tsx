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
  LuShieldAlert,
  LuExternalLink,
} from "@qwikest/icons/lucide";
import { useAppContext } from "~/lib/app-context";
import {
  listAgentNotifications,
  markAgentNotificationRead,
  resolveAgentApproval,
} from "~/lib/ipc";
import type { AgentNotificationItem } from "~/lib/types";

const STYLES = `
  .an-page {
    flex: 1;
    width: 100%;
    max-width: 1080px;
    margin: 0 auto;
    padding: 2rem;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
  }
  .an-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 1rem;
  }
  .an-title {
    font-size: 1.375rem;
    font-weight: 700;
    color: var(--text-primary);
    margin: 0;
  }
  .an-sub {
    font-size: 0.8125rem;
    color: var(--text-secondary);
    margin-top: 0.25rem;
  }
  .an-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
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
  }
  .an-btn:hover:not(:disabled) { border-color: var(--text-secondary); }
  .an-btn:disabled { opacity: 0.55; cursor: not-allowed; }
  .an-tabs {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    flex-wrap: wrap;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    padding: 0.3rem;
    width: fit-content;
    max-width: 100%;
  }
  .an-tab {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    height: 1.875rem;
    padding: 0 0.75rem;
    border-radius: 0.425rem;
    border: none;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.8rem;
    font-weight: 500;
    cursor: pointer;
  }
  .an-tab.is-active {
    background: var(--surface-1);
    color: var(--text-primary);
    font-weight: 600;
  }
  .an-list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
  .an-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 1rem 1.125rem;
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
  }
  .an-card.is-approval {
    border-color: rgba(245, 158, 11, 0.4);
  }
  .an-card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    flex-wrap: wrap;
  }
  .an-badges {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    flex-wrap: wrap;
  }
  .an-badge {
    font-size: 0.7rem;
    font-weight: 600;
    padding: 0.14rem 0.5rem;
    border-radius: 0.3rem;
    background: var(--surface-3);
    border: 1px solid var(--border);
    color: var(--text-secondary);
    text-transform: uppercase;
  }
  .an-badge.approval {
    background: rgba(245, 158, 11, 0.14);
    border-color: rgba(245, 158, 11, 0.35);
    color: #f59e0b;
  }
  .an-badge.failed {
    background: rgba(239, 68, 68, 0.14);
    border-color: rgba(239, 68, 68, 0.35);
    color: #ef4444;
  }
  .an-badge.done {
    background: rgba(16, 185, 129, 0.14);
    border-color: rgba(16, 185, 129, 0.35);
    color: #10b981;
  }
  .an-time {
    font-size: 0.75rem;
    color: var(--text-secondary);
  }
  .an-card-title {
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--text-primary);
  }
  .an-reason {
    font-size: 0.83rem;
    color: var(--text-secondary);
    line-height: 1.45;
  }
  .an-sources {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
  }
  .an-source-chip {
    font-size: 0.72rem;
    padding: 0.125rem 0.45rem;
    border-radius: 0.25rem;
    background: var(--surface-3);
    border: 1px solid var(--border);
    color: var(--text-secondary);
  }
  .an-card-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
    margin-top: 0.2rem;
  }
  .btn-approve {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.38rem 0.85rem;
    border-radius: 0.45rem;
    border: none;
    background: var(--text-primary);
    color: var(--surface-1);
    font-size: 0.8rem;
    font-weight: 600;
    cursor: pointer;
  }
  .btn-reject {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.38rem 0.85rem;
    border-radius: 0.45rem;
    border: 1px solid var(--border);
    background: var(--surface-3);
    color: var(--text-secondary);
    font-size: 0.8rem;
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
    border-radius: 0.75rem;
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
  @media (max-width: 768px) {
    .an-page { padding: 1.25rem; }
  }
`;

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
  const loading = useSignal(true);
  const busyId = useSignal<string | null>(null);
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
    if (!id || busyId.value) return;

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

  return (
    <div class="an-page">
      <div class="an-header">
        <div>
          <h1 class="an-title">Notifications &amp; Approvals</h1>
          <p class="an-sub">
            Human-in-the-loop approval gates, completed runs, and workflow alerts from{" "}
            <code>agent_tasks</code>.
          </p>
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

      {errMsg.value && <div class="an-error">{errMsg.value}</div>}

      {loading.value && items.value.length === 0 ? (
        <div class="an-empty">Loading notifications…</div>
      ) : items.value.length === 0 ? (
        <div class="an-empty">
          <LuBell style="width:1.75rem;height:1.75rem;opacity:0.65;" />
          <div>Nothing here yet — agent proposals and workflow alerts will appear here.</div>
        </div>
      ) : (
        <div class="an-list">
          {items.value.map((item) => {
            const isApproval = item.status === "awaiting_approval";
            const isFailed = item.status === "failed" || item.status === "rejected";
            const isDone = item.status === "completed" || item.status === "approved";
            const isBusy = busyId.value === item.id;

            return (
              <div key={item.id} class={`an-card ${isApproval ? "is-approval" : ""}`}>
                <div class="an-card-top">
                  <div class="an-badges">
                    <span class="an-badge">{item.agentId || "agent"}</span>
                    {item.action && <span class="an-badge">{item.action}</span>}
                    <span
                      class={`an-badge ${isApproval ? "approval" : isFailed ? "failed" : isDone ? "done" : ""}`}
                    >
                      {isApproval ? "awaiting approval" : item.status}
                    </span>
                    {!item.isRead && !isApproval && <span class="an-badge approval">Unread</span>}
                  </div>
                  <span class="an-time">{formatTimestamp(item.createdAt)}</span>
                </div>

                <div class="an-card-title">{item.title}</div>

                {item.reason && <div class="an-reason">{item.reason}</div>}
                {item.error && <div class="an-error">{item.error}</div>}

                {item.sources.length > 0 && (
                  <div class="an-sources">
                    {item.sources.map((src) => (
                      <span key={src} class="an-source-chip">
                        {src}
                      </span>
                    ))}
                  </div>
                )}

                <div class="an-card-actions">
                  {isApproval && (
                    <>
                      <button
                        type="button"
                        data-id={item.id}
                        data-approve="true"
                        disabled={isBusy}
                        onClick$={handleResolve}
                        class="btn-approve"
                      >
                        <LuCheck style="width:0.85rem;height:0.85rem;" />
                        {isBusy ? "Applying…" : "Approve"}
                      </button>
                      <button
                        type="button"
                        data-id={item.id}
                        data-approve="false"
                        disabled={isBusy}
                        onClick$={handleResolve}
                        class="btn-reject"
                      >
                        <LuX style="width:0.85rem;height:0.85rem;" />
                        Reject
                      </button>
                    </>
                  )}
                  {!isApproval && !item.isRead && (
                    <button
                      type="button"
                      data-read-id={item.id}
                      onClick$={handleMarkOneRead}
                      class="btn-reject"
                    >
                      <LuShieldAlert style="width:0.8rem;height:0.8rem;" />
                      Mark read
                    </button>
                  )}
                  {item.agentId === "crm" && (
                    <Link href="/dashboard/crm/today/" class="btn-reject" style={{ textDecoration: "none" }}>
                      <LuExternalLink style="width:0.8rem;height:0.8rem;" />
                      Open CRM Today
                    </Link>
                  )}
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

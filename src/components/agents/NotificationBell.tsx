// src/components/agents/NotificationBell.tsx
//
// WHAT:  Topbar agent notification & approval-gate bell icon + dropdown popover.
// HOW:   Reads `agent_tasks` notifications + pending CRM approvals via `listAgentNotifications`.
//        Supports inline Approve / Reject for `awaiting_approval` items and Mark-All-Read.
// FLOW:  AppTopbar -> NotificationBell -> dropdown -> resolveAgentApproval / View all (/dashboard/agents/notifications/).

import { component$, $, useSignal, useStylesScoped$, useVisibleTask$ } from "@builder.io/qwik";
import { Link } from "@builder.io/qwik-city";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { LuBell, LuCheck, LuX, LuArrowRight, LuShieldAlert, LuCheckCheck, LuLoader } from "@qwikest/icons/lucide";
import { useAppContext } from "~/lib/app-context";
import { safeInvoke } from "~/components/insights/types";
import {
  inboxGetToday,
  inboxReleaseHeld,
  inboxResolveApproval,
  listAgentNotifications,
  markAgentNotificationRead,
  resolveAgentApproval,
} from "~/lib/ipc";
import type { AgentNotificationItem, InboxMessage, InboxTodayPayload } from "~/lib/types";

const STYLES = `
  .nb-wrap {
    position: relative;
    display: inline-flex;
    align-items: center;
  }
  .nb-btn {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-secondary);
    cursor: pointer;
    padding: 0;
    transition: all 0.15s ease;
    flex-shrink: 0;
  }
  .nb-btn:hover, .nb-btn.is-open {
    color: var(--text-primary);
    border-color: var(--text-secondary);
    background: var(--surface-2);
  }
  .nb-badge {
    position: absolute;
    top: -4px;
    right: -4px;
    min-width: 1rem;
    height: 1rem;
    padding: 0 0.25rem;
    border-radius: 999px;
    background: #ef4444;
    color: #ffffff;
    font-size: 0.65rem;
    font-weight: 700;
    line-height: 1rem;
    text-align: center;
    box-sizing: border-box;
    pointer-events: none;
  }
  .nb-badge.is-pending {
    background: #f59e0b;
    color: #111827;
  }
  .nb-popover {
    position: absolute;
    top: calc(100% + 0.5rem);
    right: 0;
    width: 390px;
    max-width: calc(100vw - 1.5rem);
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    box-shadow: 0 14px 36px rgba(0, 0, 0, 0.28);
    z-index: 1200;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .nb-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.75rem 0.9rem;
    border-bottom: 1px solid var(--border);
    background: var(--surface-1);
  }
  .nb-head-title {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--text-primary);
  }
  .nb-pill {
    font-size: 0.6875rem;
    font-weight: 600;
    padding: 0.1rem 0.45rem;
    border-radius: 999px;
    background: rgba(245, 158, 11, 0.16);
    color: #f59e0b;
  }
  .nb-mark-all {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    background: transparent;
    border: none;
    color: var(--text-secondary);
    font-size: 0.75rem;
    font-weight: 500;
    cursor: pointer;
    padding: 0.2rem 0.4rem;
    border-radius: 0.35rem;
  }
  .nb-mark-all:hover {
    color: var(--text-primary);
    background: var(--surface-3);
  }
  .nb-list {
    max-height: 380px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0.625rem;
  }
  .nb-item {
    background: var(--surface-3);
    border: 1px solid var(--border);
    border-radius: 0.55rem;
    padding: 0.65rem 0.75rem;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }
  .nb-item.is-unread {
    border-color: rgba(99, 102, 241, 0.35);
  }
  .nb-item-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
  }
  .nb-meta {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.6875rem;
    color: var(--text-secondary);
  }
  .nb-tag {
    padding: 0.08rem 0.4rem;
    border-radius: 0.25rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    font-weight: 600;
    text-transform: uppercase;
    font-size: 0.625rem;
    color: var(--text-secondary);
  }
  .nb-tag.is-approval {
    background: rgba(245, 158, 11, 0.14);
    border-color: rgba(245, 158, 11, 0.35);
    color: #f59e0b;
  }
  .nb-tag.is-failed {
    background: rgba(239, 68, 68, 0.14);
    border-color: rgba(239, 68, 68, 0.35);
    color: #ef4444;
  }
  .nb-item-title {
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--text-primary);
    line-height: 1.35;
  }
  .nb-item-reason {
    font-size: 0.75rem;
    color: var(--text-secondary);
    line-height: 1.35;
  }
  .nb-actions {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin-top: 0.15rem;
  }
  .nb-approve {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.25rem 0.6rem;
    border-radius: 0.375rem;
    border: none;
    background: var(--text-primary);
    color: var(--surface-1);
    font-size: 0.72rem;
    font-weight: 600;
    cursor: pointer;
  }
  .nb-reject {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.25rem 0.6rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-secondary);
    font-size: 0.72rem;
    font-weight: 500;
    cursor: pointer;
  }
  .nb-approve:disabled, .nb-reject:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  .nb-empty {
    padding: 2rem 1rem;
    text-align: center;
    font-size: 0.8125rem;
    color: var(--text-secondary);
  }
  .nb-footer {
    border-top: 1px solid var(--border);
    background: var(--surface-1);
    padding: 0.55rem 0.9rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .nb-footer-link {
    width: 100%;
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--text-primary);
    text-decoration: none;
  }
  .nb-footer-link:hover {
    text-decoration: underline;
  }
  .nb-tabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    border-bottom: 1px solid var(--border);
    background: var(--surface-1);
  }
  .nb-tab {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    padding: 0.5rem 0.6rem;
    border: none;
    border-bottom: 2px solid transparent;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.78rem;
    font-weight: 600;
    cursor: pointer;
    transition: color 0.15s ease, border-color 0.15s ease;
  }
  .nb-tab:hover {
    color: var(--text-primary);
  }
  .nb-tab.is-active {
    color: var(--text-primary);
    border-bottom-color: var(--accent);
  }
  .nb-tab-count {
    font-size: 0.65rem;
    font-weight: 700;
    padding: 0.05rem 0.4rem;
    border-radius: 999px;
    background: var(--surface-3);
    color: var(--text-secondary);
  }
  .nb-tab.is-active .nb-tab-count {
    background: var(--accent);
    color: #ffffff;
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

export const NotificationBell = component$(() => {
  useStylesScoped$(STYLES);
  const ctx = useAppContext();

  const isOpen = useSignal(false);
  const activeTab = useSignal<"agents" | "inbox">("agents");
  const loading = useSignal(false);
  const busyId = useSignal<string | null>(null);
  const unreadCount = useSignal(0);
  const pendingApprovals = useSignal(0);
  const items = useSignal<AgentNotificationItem[]>([]);
  const inboxToday = useSignal<InboxTodayPayload | null>(null);

  const loadNotifications = $(async () => {
    if (!ctx.activeProfileId.value) return;
    try {
      const [res, inboxRes] = await Promise.all([
        listAgentNotifications("all", 15).catch(() => null),
        inboxGetToday().catch(() => null),
      ]);
      if (res) {
        unreadCount.value = res.unreadCount ?? 0;
        pendingApprovals.value = res.pendingApprovalsCount ?? 0;
        items.value = Array.isArray(res.items) ? res.items : [];
      }
      if (inboxRes) {
        inboxToday.value = inboxRes;
      }
    } catch {
      // silent in topbar
    } finally {
      loading.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track, cleanup }) => {
    track(() => ctx.activeProfileId.value);
    if (!ctx.activeProfileId.value) return;
    loadNotifications();

    const onRefresh = () => {
      loadNotifications();
    };
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-notif-popover]") || target?.closest("[data-notif-trigger]")) {
        return;
      }
      isOpen.value = false;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") isOpen.value = false;
    };

    window.addEventListener("agent-notifications-updated", onRefresh);
    window.addEventListener("crm-today-refresh", onRefresh);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    let unlistenInbox: UnlistenFn | undefined;
    listen("inbox-new-mail", () => {
      loadNotifications();
    }).then((fn) => { unlistenInbox = fn; }).catch(() => {});

    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        loadNotifications();
      }
    }, 60_000);

    cleanup(() => {
      clearInterval(timer);
      unlistenInbox?.();
      window.removeEventListener("agent-notifications-updated", onRefresh);
      window.removeEventListener("crm-today-refresh", onRefresh);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    });
  });

  const toggleOpen = $(async () => {
    isOpen.value = !isOpen.value;
    if (isOpen.value) {
      loading.value = items.value.length === 0;
      await loadNotifications();
    }
  });

  const handleMarkAllRead = $(async () => {
    await markAgentNotificationRead({ markAll: true });
    await loadNotifications();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("agent-notifications-updated"));
    }
  });

  const handleMarkOneRead = $(async (_e: Event, el: HTMLElement) => {
    const id = el.getAttribute("data-read-id") || "";
    if (!id) return;
    await markAgentNotificationRead({ notificationId: id });
    await loadNotifications();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("agent-notifications-updated"));
    }
  });

  const handleResolve = $(async (_e: Event, el: HTMLButtonElement) => {
    const id = el.getAttribute("data-id") || "";
    const approve = el.getAttribute("data-approve") === "true";
    if (!id || busyId.value) return;

    busyId.value = id;
    try {
      await resolveAgentApproval(id, approve);
      await loadNotifications();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("agent-notifications-updated"));
        window.dispatchEvent(new CustomEvent("crm-today-refresh"));
      }
    } finally {
      busyId.value = null;
    }
  });

  const handleInboxDraftAction = $(async (id: string, approve: boolean) => {
    if (busyId.value) return;
    busyId.value = id;
    try {
      if (approve) {
        await safeInvoke("inbox_approve_draft", { messageId: id }, undefined, 5000);
        await safeInvoke<InboxMessage>("inbox_send", { draftId: id }, undefined as any, 20000);
      } else {
        await safeInvoke("inbox_reject_draft", { messageId: id }, undefined, 5000);
      }
      await loadNotifications();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("agent-notifications-updated"));
      }
    } finally {
      busyId.value = null;
    }
  });

  const handleInboxApprovalAction = $(async (id: string, approve: boolean) => {
    if (busyId.value) return;
    busyId.value = id;
    try {
      await inboxResolveApproval(id, approve, approve ? undefined : "Rejected in notification bell");
      await loadNotifications();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("agent-notifications-updated"));
      }
    } finally {
      busyId.value = null;
    }
  });

  const handleInboxRelease = $(async (messageId: string) => {
    if (busyId.value) return;
    busyId.value = messageId;
    try {
      await inboxReleaseHeld(messageId);
      await loadNotifications();
    } finally {
      busyId.value = null;
    }
  });

  const inboxDrafts = inboxToday.value?.agent_drafts ?? [];
  const inboxApprovals = inboxToday.value?.pending_approvals ?? [];
  const inboxHeld = inboxToday.value?.held_messages ?? [];
  const inboxTotal = inboxToday.value?.total_pending_review ?? 0;
  const totalBadge = unreadCount.value + inboxTotal;
  const totalPending = pendingApprovals.value + inboxTotal;

  return (
    <div class="nb-wrap">
      <button
        type="button"
        data-notif-trigger="true"
        onClick$={toggleOpen}
        title={
          totalPending > 0
            ? `${totalPending} pending approval(s), ${totalBadge} unread`
            : "Agent & Inbox Notifications"
        }
        class={`nb-btn ${isOpen.value ? "is-open" : ""}`}
      >
        <LuBell style="width:1rem;height:1rem;" />
        {totalBadge > 0 && (
          <span class={`nb-badge ${totalPending > 0 ? "is-pending" : ""}`}>
            {totalBadge > 99 ? "99+" : totalBadge}
          </span>
        )}
      </button>

      {isOpen.value && (
        <div data-notif-popover="true" class="nb-popover">
          <div class="nb-head">
            <span class="nb-head-title">
              <LuShieldAlert style="width:0.9rem;height:0.9rem;color:#f59e0b;" />
              <span>Notifications</span>
              {totalPending > 0 && (
                <span class="nb-pill">{totalPending} pending</span>
              )}
            </span>
            {activeTab.value === "agents" && unreadCount.value > 0 && (
              <button type="button" onClick$={handleMarkAllRead} class="nb-mark-all">
                <LuCheckCheck style="width:0.8rem;height:0.8rem;" />
                Mark read
              </button>
            )}
          </div>

          <div class="nb-tabs">
            <button
              type="button"
              class={`nb-tab ${activeTab.value === "agents" ? "is-active" : ""}`}
              onClick$={() => { activeTab.value = "agents"; }}
            >
              <span>Agents</span>
              {unreadCount.value > 0 && <span class="nb-tab-count">{unreadCount.value}</span>}
            </button>
            <button
              type="button"
              class={`nb-tab ${activeTab.value === "inbox" ? "is-active" : ""}`}
              onClick$={() => { activeTab.value = "inbox"; }}
            >
              <span>Inbox</span>
              {inboxTotal > 0 && <span class="nb-tab-count">{inboxTotal}</span>}
            </button>
          </div>

          <div class="nb-list">
            {activeTab.value === "inbox" ? (
              inboxTotal === 0 ? (
                <div class="nb-empty">Reply Zero clear — no Inbox drafts, approvals, or held items.</div>
              ) : (
                <>
                  {inboxDrafts.slice(0, 5).map((d) => {
                    const isBusy = busyId.value === d.id;
                    return (
                      <div key={d.id} class="nb-item is-unread">
                        <div class="nb-item-top">
                          <div class="nb-meta">
                            <span class="nb-tag">draft</span>
                            <span class="nb-tag is-approval">Reply Zero</span>
                          </div>
                          <span class="nb-meta">{formatRelTime(d.created_at)}</span>
                        </div>
                        <div class="nb-item-title">{d.subject || d.thread_subject || "(AI Draft)"}</div>
                        <div class="nb-item-reason">To: {d.to_addrs}</div>
                        <div class="nb-actions">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick$={() => handleInboxDraftAction(d.id, true)}
                            class="nb-approve"
                          >
                            <LuCheck style="width:0.75rem;height:0.75rem;" />
                            Approve &amp; Send
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick$={() => handleInboxDraftAction(d.id, false)}
                            class="nb-reject"
                          >
                            <LuX style="width:0.75rem;height:0.75rem;" />
                            Reject
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {inboxApprovals.slice(0, 5).map((a) => {
                    const isBusy = busyId.value === a.id;
                    return (
                      <div key={a.id} class="nb-item is-unread">
                        <div class="nb-item-top">
                          <div class="nb-meta">
                            <span class="nb-tag">inbox</span>
                            <span class="nb-tag is-approval">Approval</span>
                          </div>
                          <span class="nb-meta">{formatRelTime(a.created_at)}</span>
                        </div>
                        <div class="nb-item-title">{a.title}</div>
                        <div class="nb-actions">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick$={() => handleInboxApprovalAction(a.id, true)}
                            class="nb-approve"
                          >
                            <LuCheck style="width:0.75rem;height:0.75rem;" />
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick$={() => handleInboxApprovalAction(a.id, false)}
                            class="nb-reject"
                          >
                            <LuX style="width:0.75rem;height:0.75rem;" />
                            Reject
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {inboxHeld.slice(0, 5).map((h) => {
                    const isBusy = busyId.value === h.id;
                    return (
                      <div key={h.id} class="nb-item is-unread">
                        <div class="nb-item-top">
                          <div class="nb-meta">
                            <span class="nb-tag is-failed">{h.screen_status}</span>
                            <span class="nb-tag">held</span>
                          </div>
                          <span class="nb-meta">{formatRelTime(h.received_at)}</span>
                        </div>
                        <div class="nb-item-title">{h.subject || "(No subject)"}</div>
                        <div class="nb-item-reason">From: {h.from_addr}</div>
                        <div class="nb-actions">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick$={() => handleInboxRelease(h.id)}
                            class="nb-reject"
                          >
                            Release
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </>
              )
            ) : loading.value && items.value.length === 0 ? (
              <div class="nb-empty">
                <LuLoader style="width:1rem;height:1rem;animation:spin 1s linear infinite;" />
              </div>
            ) : items.value.length === 0 ? (
              <div class="nb-empty">No agent notifications or pending approvals.</div>
            ) : (
              items.value.slice(0, 10).map((item) => {
                const isApproval = item.status === "awaiting_approval";
                const isFailed = item.status === "failed" || item.status === "rejected";
                const isBusy = busyId.value === item.id;

                return (
                  <div
                    key={item.id}
                    class={`nb-item ${!item.isRead || isApproval ? "is-unread" : ""}`}
                  >
                    <div class="nb-item-top">
                      <div class="nb-meta">
                        <span class="nb-tag">{item.agentId || "agent"}</span>
                        <span class={`nb-tag ${isApproval ? "is-approval" : isFailed ? "is-failed" : ""}`}>
                          {isApproval ? "Approval" : item.status}
                        </span>
                      </div>
                      <span class="nb-meta">{formatRelTime(item.createdAt)}</span>
                    </div>

                    <div class="nb-item-title">{item.title}</div>

                    {(item.reason || item.error) && (
                      <div class="nb-item-reason">{item.reason || item.error}</div>
                    )}

                    {isApproval ? (
                      <div class="nb-actions">
                        <button
                          type="button"
                          data-id={item.id}
                          data-approve="true"
                          disabled={isBusy}
                          onClick$={handleResolve}
                          class="nb-approve"
                        >
                          <LuCheck style="width:0.75rem;height:0.75rem;" />
                          Approve
                        </button>
                        <button
                          type="button"
                          data-id={item.id}
                          data-approve="false"
                          disabled={isBusy}
                          onClick$={handleResolve}
                          class="nb-reject"
                        >
                          <LuX style="width:0.75rem;height:0.75rem;" />
                          Reject
                        </button>
                      </div>
                    ) : !item.isRead ? (
                      <div class="nb-actions">
                        <button
                          type="button"
                          data-read-id={item.id}
                          onClick$={handleMarkOneRead}
                          class="nb-reject"
                        >
                          Mark read
                        </button>
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>

          <div class="nb-footer">
            <Link
              href={activeTab.value === "inbox" ? "/dashboard/inbox/review/" : "/dashboard/agents/notifications/"}
              onClick$={() => {
                isOpen.value = false;
              }}
              class="nb-footer-link"
            >
              <span>
                {activeTab.value === "inbox" ? "Open Reply Zero review" : "View all notifications"}
              </span>
              <LuArrowRight style="width:0.85rem;height:0.85rem;" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
});

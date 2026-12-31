// src/components/agents/NotificationBell.tsx
//
// WHAT:  Topbar agent notification & approval-gate bell icon + dropdown popover.
// HOW:   Reads `agent_tasks` notifications + pending CRM approvals via `listAgentNotifications`.
//        Supports inline Approve / Reject for `awaiting_approval` items and Mark-All-Read.
// FLOW:  AppTopbar -> NotificationBell -> dropdown -> resolveAgentApproval / View all (/dashboard/agents/notifications/).

import { component$, $, useSignal, useStylesScoped$, useVisibleTask$ } from "@builder.io/qwik";
import { Link } from "@builder.io/qwik-city";
import { type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { LuBell, LuCheck, LuX, LuArrowRight, LuCheckCheck, LuLoader, LuExternalLink } from "@qwikest/icons/lucide";
import { useAppContext } from "~/lib/app-context";
import {
  inboxApproveDraft,
  inboxGetToday,
  inboxRejectDraft,
  inboxReleaseHeld,
  inboxResolveApproval,
  inboxSend,
  listAgentNotifications,
  markAgentNotificationRead,
  resolveAgentApproval,
} from "~/lib/ipc";
import { getBlogCmsLinkInfo } from "~/lib/blog-preview";
import type { AgentNotificationItem, InboxTodayPayload } from "~/lib/types";
import { formatNotificationOutput, formatSendErrorWarning } from "~/lib/send-warning";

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
    background: var(--surface-2);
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
    border-radius: 0.25rem;
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    border: 1px solid var(--border);
    font-size: 0.65rem;
    font-weight: 700;
    line-height: 0.9rem;
    text-align: center;
    box-sizing: border-box;
    pointer-events: none;
  }
  .nb-badge.is-pending {
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
  }
  .nb-popover {
    position: absolute;
    top: calc(100% + 0.45rem);
    right: 0;
    width: 352px;
    max-width: calc(100vw - var(--agent-panel-width, 0px) - 7.5rem);
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.14);
    z-index: 1200;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    box-sizing: border-box;
  }
  .nb-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.5rem;
    padding: 0.65rem 0.85rem;
    border-bottom: 1px solid var(--border);
    background: var(--surface-2);
  }
  .nb-head-title {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-width: 0;
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--text-primary);
  }
  .nb-head-sub {
    font-size: 0.72rem;
    font-weight: 500;
    color: var(--text-secondary);
  }
  .nb-mark-all {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    background: var(--surface-2);
    border: none;
    color: var(--text-secondary);
    font-size: 0.72rem;
    font-weight: 500;
    cursor: pointer;
    padding: 0.2rem 0.35rem;
    border-radius: 0.3rem;
  }
  .nb-mark-all:hover {
    color: var(--text-primary);
  }
  .nb-tabs-wrap {
    padding: 0.45rem 0.85rem;
    border-bottom: 1px solid var(--border);
    background: var(--surface-2);
  }
  .nb-tabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.25rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    padding: 2px;
    border-radius: 0.5rem;
    height: 32px;
    box-sizing: border-box;
    align-items: center;
  }
  .nb-tab {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    height: 100%;
    padding: 0 0.75rem;
    border: none;
    border-radius: 0.375rem;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.78rem;
    font-weight: 500;
    cursor: pointer;
    box-sizing: border-box;
    transition: background 0.15s ease, color 0.15s ease;
  }
  .nb-tab:hover {
    color: var(--text-primary);
  }
  .nb-tab.is-active {
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  }
  .nb-tab-count {
    font-size: 0.65rem;
    font-weight: 600;
    padding: 0 0.3rem;
    border-radius: 0.25rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    color: var(--text-secondary);
    line-height: 1.3;
  }
  .nb-tab.is-active .nb-tab-count {
    background: transparent;
    border: 1px solid currentColor;
    color: var(--button-primary-text);
    opacity: 0.85;
  }
  .nb-list {
    max-height: 360px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    background: var(--surface-2);
  }
  .nb-item {
    background: var(--surface-2);
    border-bottom: 1px solid var(--border);
    padding: 0.7rem 0.85rem;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .nb-item:last-child {
    border-bottom: none;
  }
  .nb-item-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }
  .nb-meta {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.7rem;
    color: var(--text-secondary);
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .nb-dot {
    width: 5px;
    height: 5px;
    border-radius: 1.5px;
    background: var(--button-primary-bg);
    flex-shrink: 0;
  }
  .nb-dot.is-alert {
    background: var(--button-primary-bg);
  }
  .nb-dot.is-err {
    background: var(--button-primary-bg);
  }
  .nb-item-title {
    font-size: 0.8rem;
    font-weight: 500;
    color: var(--text-primary);
    line-height: 1.35;
    min-width: 0;
    word-break: break-word;
    overflow-wrap: anywhere;
  }
  .nb-item.is-unread .nb-item-title {
    font-weight: 600;
  }
  .nb-item-reason {
    font-size: 0.74rem;
    color: var(--text-secondary);
    line-height: 1.35;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    min-width: 0;
    word-break: break-word;
    overflow-wrap: anywhere;
  }
  .nb-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 0.4rem;
    margin-top: 0.25rem;
  }
  .nb-approve {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    height: 1.65rem;
    padding: 0 0.55rem;
    border-radius: 0.35rem;
    border: 1px solid var(--border);
    background: transparent;
    color: var(--text-primary);
    font-size: 0.72rem;
    font-weight: 500;
    cursor: pointer;
  }
  .nb-approve:hover:not(:disabled) {
    border-color: var(--text-primary);
  }
  .nb-reject {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    height: 1.65rem;
    padding: 0 0.55rem;
    border-radius: 0.35rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-secondary);
    font-size: 0.72rem;
    font-weight: 500;
    cursor: pointer;
  }
  .nb-reject:hover:not(:disabled) {
    color: var(--text-primary);
    border-color: var(--text-secondary);
  }
  .nb-approve:disabled, .nb-reject:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  .nb-empty {
    padding: 2rem 1rem;
    text-align: center;
    font-size: 0.78rem;
    color: var(--text-secondary);
  }
  .nb-footer {
    border-top: 1px solid var(--border);
    background: var(--surface-2);
    padding: 0.5rem 0.85rem;
    display: flex;
    align-items: center;
  }
  .nb-footer-link {
    width: 100%;
    color: var(--text-secondary);
    text-decoration: none;
  }
  .nb-footer-link:hover {
    color: var(--text-primary);
  }
  @media (max-width: 768px) {
    .nb-popover {
      position: fixed;
      top: calc(var(--header-box-height, 3.4rem) + env(safe-area-inset-top, 0px) + 0.45rem);
      left: 0.75rem;
      right: 0.75rem;
      width: auto;
      max-width: none;
      max-height: calc(80dvh - var(--header-box-height, 3.4rem) - env(safe-area-inset-top, 0px) - 0.45rem);
    }
    .nb-list {
      max-height: none;
      flex: 1;
      min-height: 0;
    }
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

function getBellOpenLinks(item: AgentNotificationItem): Array<{ href: string; label: string }> {
  const links: Array<{ href: string; label: string }> = [];
  const blogLink = getBlogCmsLinkInfo(item.action, item.payload);

  if (item.sourceKind === "inbox_draft" || item.agentId === "inbox") {
    links.push({ href: "/dashboard/inbox/review/", label: "Open in Inbox" });
  } else if (item.agentId === "social") {
    const postId = typeof item.payload?.post_id === "string" ? item.payload.post_id.trim() : "";
    if (item.taskType === "social_post_approval" && postId) {
      links.push({ href: `/dashboard/social/posts/?edit=${encodeURIComponent(postId)}`, label: "Open in Social" });
    } else if (item.taskType === "social_post_approval" || item.action?.includes("post")) {
      links.push({ href: "/dashboard/social/posts/?approval=pending", label: "Open in Social" });
    } else if (
      item.taskType?.includes("reply") ||
      item.taskType?.includes("comment") ||
      item.taskType?.includes("message")
    ) {
      links.push({ href: "/dashboard/social/inbox/", label: "Open in Social" });
    } else {
      links.push({ href: "/dashboard/social/", label: "Open in Social" });
    }
  } else if (item.agentId === "crm" || item.sourceKind === "crm_activity") {
    links.push({ href: "/dashboard/crm/today/", label: "Open in CRM" });
  } else if (item.agentId === "pages") {
    links.push({ href: "/dashboard/pages/", label: "Open in Pages" });
  } else if (item.agentId === "content") {
    links.push({ href: blogLink?.href || "/dashboard/content/", label: blogLink?.label || "Open in Content" });
  } else if (item.agentId === "artifacts") {
    links.push({ href: "/dashboard/artifacts/", label: "Open in Artifacts" });
  }

  if (item.taskType === "bot_approval") {
    links.push({ href: "/dashboard/agents/bots/", label: "Open in Bots" });
    if (blogLink && !links.some((l) => l.href === blogLink.href)) {
      links.push({ href: blogLink.href, label: blogLink.label });
    }
  }

  return links;
}

export const NotificationBell = component$(() => {
  useStylesScoped$(STYLES);
  const ctx = useAppContext();

  const isOpen = useSignal(false);
  const activeTab = useSignal<"agents" | "inbox">("agents");
  const loading = useSignal(false);
  const busyId = useSignal<string | null>(null);
  const actionError = useSignal<string | null>(null);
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
    const onPointerDown = (e: Event) => {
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
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    let unlistenInbox: UnlistenFn | undefined;
    getCurrentWebviewWindow().listen("inbox-new-mail", () => {
      loadNotifications();
    }).then((fn) => { unlistenInbox = fn; }).catch(() => {});

    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        loadNotifications();
      }
    }, 300_000);

    cleanup(() => {
      clearInterval(timer);
      unlistenInbox?.();
      window.removeEventListener("agent-notifications-updated", onRefresh);
      window.removeEventListener("crm-today-refresh", onRefresh);
      document.removeEventListener("pointerdown", onPointerDown);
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
    actionError.value = null;
    try {
      if (approve) {
        await inboxApproveDraft(id);
        await inboxSend(id);
      } else {
        await inboxRejectDraft(id);
      }
      await loadNotifications();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("agent-notifications-updated"));
      }
    } catch (err: any) {
      actionError.value = typeof err === "string" ? err : err?.message || "Failed to process draft action.";
    } finally {
      busyId.value = null;
    }
  });

  const handleInboxApprovalAction = $(async (id: string, approve: boolean) => {
    if (busyId.value) return;
    busyId.value = id;
    actionError.value = null;
    try {
      await inboxResolveApproval(id, approve, approve ? undefined : "Rejected in notification bell");
      await loadNotifications();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("agent-notifications-updated"));
      }
    } catch (err: any) {
      actionError.value = typeof err === "string" ? err : err?.message || "Failed to resolve approval.";
    } finally {
      busyId.value = null;
    }
  });

  const handleInboxRelease = $(async (messageId: string) => {
    if (busyId.value) return;
    busyId.value = messageId;
    actionError.value = null;
    try {
      await inboxReleaseHeld(messageId);
      await loadNotifications();
    } catch (err: any) {
      actionError.value = typeof err === "string" ? err : err?.message || "Failed to release held message.";
    } finally {
      busyId.value = null;
    }
  });

  const inboxDrafts = inboxToday.value?.agent_drafts ?? [];
  const inboxApprovals = inboxToday.value?.pending_approvals ?? [];
  const inboxHeld = inboxToday.value?.held_messages ?? [];
  const inboxTotal = inboxToday.value?.total_pending_review ?? 0;
  const inboxApprovalSourceIds = new Set(
    inboxApprovals.map((a) => a.source_id).filter((s): s is string => Boolean(s)),
  );
  const standaloneInboxDraftCount = inboxDrafts.filter((d) => !inboxApprovalSourceIds.has(d.id)).length;
  const inboxOverlapWithNotifications = inboxApprovals.length + standaloneInboxDraftCount;
  const agentsTabItems = items.value.filter((item) => item.sourceKind !== "inbox_draft");
  const agentsTabUnread = Math.max(0, unreadCount.value - inboxOverlapWithNotifications);
  const totalBadge = Math.max(0, unreadCount.value + inboxHeld.length);
  const totalPending = Math.max(0, pendingApprovals.value + inboxHeld.length);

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
              <span>Notifications</span>
              {totalPending > 0 && (
                <span class="nb-head-sub">· {totalPending} pending</span>
              )}
            </span>
            {activeTab.value === "agents" && unreadCount.value > 0 && (
              <button type="button" onClick$={handleMarkAllRead} class="nb-mark-all">
                <LuCheckCheck style="width:0.75rem;height:0.75rem;" />
                Mark read
              </button>
            )}
          </div>

          <div class="nb-tabs-wrap">
            <div class="nb-tabs">
              <button
                type="button"
                class={`nb-tab ${activeTab.value === "agents" ? "is-active" : ""}`}
                onClick$={() => { activeTab.value = "agents"; }}
              >
                <span>Agents</span>
                {agentsTabUnread > 0 && <span class="nb-tab-count">{agentsTabUnread}</span>}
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
          </div>

          <div class="nb-list">
            {actionError.value && (
              <div style="margin:0.5rem 0.65rem 0;padding:0.45rem 0.6rem;border-radius:0.375rem;border:1px solid rgba(239,68,68,0.35);background:rgba(239,68,68,0.08);color:#ef4444;font-size:0.72rem;line-height:1.35;">
                {actionError.value}
              </div>
            )}
            {activeTab.value === "inbox" ? (
              inboxTotal === 0 ? (
                <div class="nb-empty">No pending Inbox drafts, approvals, or held items.</div>
              ) : (
                <>
                  {inboxDrafts.slice(0, 5).map((d) => {
                    const isBusy = busyId.value === d.id;
                    return (
                      <div key={d.id} class="nb-item is-unread">
                        <div class="nb-item-top">
                          <span class="nb-meta">
                            <span class="nb-dot is-alert" />
                            <span>Reply Zero · Draft</span>
                          </span>
                          <span class="nb-meta" style="flex-shrink:0;">{formatRelTime(d.created_at)}</span>
                        </div>
                        <div class="nb-item-title">{d.subject || d.thread_subject || "(AI Draft)"}</div>
                        <div class="nb-item-reason">To: {d.to_addrs}</div>
                        <div class="nb-actions">
                          <Link
                            href="/dashboard/inbox/review/"
                            onClick$={() => {
                              isOpen.value = false;
                            }}
                            style="display:inline-flex;flex-direction:row;align-items:center;gap:0.25rem;height:1.65rem;padding:0 0.55rem;border-radius:0.35rem;border:1px solid var(--border);background:var(--surface-2);color:var(--text-secondary);font-size:0.72rem;font-weight:500;text-decoration:none;white-space:nowrap;box-sizing:border-box;"
                          >
                            <LuExternalLink style="width:0.68rem;height:0.68rem;flex-shrink:0;" />
                            <span>Open in Inbox</span>
                          </Link>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick$={() => handleInboxDraftAction(d.id, true)}
                            class="nb-approve"
                          >
                            <LuCheck style="width:0.7rem;height:0.7rem;" />
                            Approve &amp; Send
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick$={() => handleInboxDraftAction(d.id, false)}
                            class="nb-reject"
                          >
                            <LuX style="width:0.7rem;height:0.7rem;" />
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
                          <span class="nb-meta">
                            <span class="nb-dot is-alert" />
                            <span>Inbox · Approval</span>
                          </span>
                          <span class="nb-meta" style="flex-shrink:0;">{formatRelTime(a.created_at)}</span>
                        </div>
                        <div class="nb-item-title">{a.title}</div>
                        <div class="nb-actions">
                          <Link
                            href="/dashboard/inbox/review/"
                            onClick$={() => {
                              isOpen.value = false;
                            }}
                            style="display:inline-flex;flex-direction:row;align-items:center;gap:0.25rem;height:1.65rem;padding:0 0.55rem;border-radius:0.35rem;border:1px solid var(--border);background:var(--surface-2);color:var(--text-secondary);font-size:0.72rem;font-weight:500;text-decoration:none;white-space:nowrap;box-sizing:border-box;"
                          >
                            <LuExternalLink style="width:0.68rem;height:0.68rem;flex-shrink:0;" />
                            <span>Open in Inbox</span>
                          </Link>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick$={() => handleInboxApprovalAction(a.id, true)}
                            class="nb-approve"
                          >
                            <LuCheck style="width:0.7rem;height:0.7rem;" />
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick$={() => handleInboxApprovalAction(a.id, false)}
                            class="nb-reject"
                          >
                            <LuX style="width:0.7rem;height:0.7rem;" />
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
                          <span class="nb-meta">
                            <span class="nb-dot is-err" />
                            <span>Held · {h.screen_status}</span>
                          </span>
                          <span class="nb-meta" style="flex-shrink:0;">{formatRelTime(h.received_at)}</span>
                        </div>
                        <div class="nb-item-title">{h.subject || "(No subject)"}</div>
                        <div class="nb-item-reason">From: {h.from_addr}</div>
                        <div class="nb-actions">
                          <Link
                            href="/dashboard/inbox/review/"
                            onClick$={() => {
                              isOpen.value = false;
                            }}
                            style="display:inline-flex;flex-direction:row;align-items:center;gap:0.25rem;height:1.65rem;padding:0 0.55rem;border-radius:0.35rem;border:1px solid var(--border);background:var(--surface-2);color:var(--text-secondary);font-size:0.72rem;font-weight:500;text-decoration:none;white-space:nowrap;box-sizing:border-box;"
                          >
                            <LuExternalLink style="width:0.68rem;height:0.68rem;flex-shrink:0;" />
                            <span>Open in Inbox</span>
                          </Link>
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
            ) : loading.value && agentsTabItems.length === 0 ? (
              <div class="nb-empty">
                <LuLoader style="width:0.9rem;height:0.9rem;animation:spin 1s linear infinite;" />
              </div>
            ) : agentsTabItems.length === 0 ? (
              <div class="nb-empty">All caught up.</div>
            ) : (
              agentsTabItems.slice(0, 10).map((item) => {
                const isApproval = item.status === "awaiting_approval";
                const isFailed = item.status === "failed" || item.status === "rejected";
                const isBusy = busyId.value === item.id;
                const statusLabel = isApproval ? "Needs approval" : item.status;
                const openLinks = getBellOpenLinks(item);

                return (
                  <div
                    key={item.id}
                    class={`nb-item ${!item.isRead || isApproval ? "is-unread" : ""}`}
                  >
                    <div class="nb-item-top">
                      <span class="nb-meta">
                        {(!item.isRead || isApproval || isFailed) && (
                          <span
                            class={`nb-dot ${isApproval ? "is-alert" : isFailed ? "is-err" : ""}`}
                          />
                        )}
                        <span>{item.agentId || "Agent"} · {statusLabel}</span>
                      </span>
                      <span class="nb-meta" style="flex-shrink:0;">{formatRelTime(item.createdAt)}</span>
                    </div>

                    <div class="nb-item-title">{item.title}</div>

                    {(item.contentVersion || item.shortSha256 || item.approvedBy) && (
                      <div class="nb-meta" style="gap:0.35rem;flex-wrap:wrap;">
                        {item.contentVersion ? <span>v{item.contentVersion}</span> : null}
                        {item.shortSha256 ? <span style="font-family:monospace;">#{item.shortSha256}</span> : null}
                        {item.approvedBy ? <span>by {item.approvedBy}</span> : null}
                      </div>
                    )}

                    {(() => {
                      const raw =
                        item.reason ||
                        formatNotificationOutput(item.output, item.title) ||
                        item.error;
                      const formatted = formatSendErrorWarning(raw);
                      return formatted ? <div class="nb-item-reason">{formatted}</div> : null;
                    })()}

                    {(isApproval || !item.isRead || openLinks.length > 0) ? (
                      <div class="nb-actions">
                        {openLinks.map((openLink) => (
                          <Link
                            key={`${item.id}:${openLink.href}`}
                            href={openLink.href}
                            onClick$={() => {
                              isOpen.value = false;
                            }}
                            style="display:inline-flex;flex-direction:row;align-items:center;gap:0.25rem;height:1.65rem;padding:0 0.55rem;border-radius:0.35rem;border:1px solid var(--border);background:var(--surface-2);color:var(--text-secondary);font-size:0.72rem;font-weight:500;text-decoration:none;white-space:nowrap;box-sizing:border-box;"
                          >
                            <LuExternalLink style="width:0.68rem;height:0.68rem;flex-shrink:0;" />
                            <span>{openLink.label}</span>
                          </Link>
                        ))}
                        {isApproval ? (
                          <>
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
                          </>
                        ) : !item.isRead ? (
                          <button
                            type="button"
                            data-read-id={item.id}
                            onClick$={handleMarkOneRead}
                            class="nb-reject"
                          >
                            Mark read
                          </button>
                        ) : null}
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
              style="width:100%;display:block;text-decoration:none;color:var(--text-secondary);"
            >
              <span style="display:flex;align-items:center;justify-content:space-between;gap:0.4rem;width:100%;font-size:0.72rem;font-weight:500;">
                <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                  {activeTab.value === "inbox" ? "Open Reply Zero review" : "View all notifications"}
                </span>
                <LuArrowRight style="width:0.78rem;height:0.78rem;flex-shrink:0;" />
              </span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
});

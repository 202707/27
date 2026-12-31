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
  LuEye,
  LuX,
  LuCheckCheck,
  LuRefreshCw,
  LuExternalLink,
  LuSearch,
  LuDownload,
  LuCopy,
  LuHistory,
  LuChevronDown,
  LuFilter,
  LuClock,
  LuCheckCircle2,
} from "@qwikest/icons/lucide";
import { useAppContext } from "~/lib/app-context";
import {
  exportApprovalHistory,
  getApprovalRetentionDays,
  inboxApproveDraft,
  inboxRejectDraft,
  inboxSend,
  listAgentNotifications,
  listApprovalHistory,
  markAgentNotificationRead,
  rejectAllAgentApprovals,
  resolveAgentApproval,
  setApprovalRetentionDays,
} from "~/lib/ipc";
import { formatNotificationOutput, formatSendErrorWarning } from "~/lib/send-warning";
import { ArticleModal } from "~/components/ArticleModal";
import {
  buildContentPreviewFromArgs,
  canPreviewContentArgs,
  getBlogCmsLinkInfo,
} from "~/lib/blog-preview";
import type { AgentNotificationItem, ApprovalHistoryRow, ContentRow } from "~/lib/types";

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
    height: 2rem;
    padding: 0 0.55rem;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.75rem;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    gap: 0.3rem;
    transition: all 0.15s ease;
  }
  .an-btn :global(svg) { color: var(--text-secondary); flex-shrink: 0; }
  .an-btn:hover:not(:disabled) {
    background: var(--surface-3);
    border-color: var(--border-hover, var(--border));
  }
  .an-btn.is-icon {
    width: 2rem;
    padding: 0;
    justify-content: center;
  }
  .an-search-inline {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    height: 2rem;
    padding: 0 0.55rem;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    width: 210px;
    max-width: 100%;
    box-sizing: border-box;
  }
  .an-search-inline:focus-within { border-color: var(--accent, #3b82f6); }
  .an-search-inline input {
    border: none;
    background: transparent;
    color: var(--text-primary);
    font-size: 0.75rem;
    outline: none;
    width: 100%;
    min-width: 0;
  }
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
  .an-hist-controls {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  .an-select {
    height: 2rem;
    padding: 0 0.55rem;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.75rem;
    font-weight: 500;
    cursor: pointer;
    outline: none;
    transition: all 0.15s ease;
  }
  .an-select:hover {
    background: var(--surface-3);
    border-color: var(--border-hover, var(--border));
  }
  .pb-filter-btn {
    position: relative;
    display: inline-flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    flex-wrap: nowrap;
    height: 2rem;
    padding: 0 0.55rem;
    border-radius: 0.5rem;
    font-size: 0.75rem;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.15s ease;
    background: var(--surface-2);
    color: var(--text-primary);
    border: 1px solid var(--border);
    gap: 0.3rem;
    min-width: 0;
    width: auto;
    overflow: hidden;
    box-sizing: border-box;
  }
  .pb-filter-btn:hover {
    background: var(--surface-3);
    border-color: var(--border-hover, var(--border));
  }
  .pb-filter-btn.active {
    border-color: var(--accent, #3b82f6);
  }
  .pb-filter-btn :global(svg) {
    color: var(--text-secondary);
    flex-shrink: 0;
  }
  .pb-filter-btn-label {
    display: inline-block;
    font-size: 0.75rem;
    color: var(--text-primary);
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
    line-height: 1.2;
  }
  .pb-filter-chevron {
    margin-left: 0.1rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    color: var(--text-secondary);
    line-height: 1;
  }
  .pb-filter-overlay-select {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
    z-index: 2;
  }
  .an-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    padding: 0.1rem 0.4rem;
    border-radius: 0.5rem;
    font-size: 0.65rem;
    font-weight: 600;
    line-height: 1.3;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-primary);
    max-width: 9.5rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .an-actor-email {
    color: var(--text-secondary);
    font-weight: 400;
    font-size: 0.76rem;
  }
  .an-badge.is-approved, .an-badge.is-executed {
    background: rgba(16, 185, 129, 0.12);
    border-color: rgba(16, 185, 129, 0.3);
    color: #10b981;
  }
  .an-badge.is-rejected, .an-badge.is-blocked_mismatch {
    background: rgba(239, 68, 68, 0.12);
    border-color: rgba(239, 68, 68, 0.3);
    color: #ef4444;
  }
  .an-badge.is-invalidated {
    background: rgba(245, 158, 11, 0.12);
    border-color: rgba(245, 158, 11, 0.3);
    color: #d97706;
  }
  .an-snapshot-pre {
    margin-top: 0.5rem;
    padding: 0.65rem;
    border-radius: 0.45rem;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-primary);
    font-family: monospace;
    font-size: 0.72rem;
    white-space: pre-wrap;
    word-break: break-word;
    max-height: 220px;
    overflow: auto;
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

function getEntityHref(entityTable: string): { href: string; label: string } | null {
  switch (entityTable) {
    case "inbox_messages":
      return { href: "/dashboard/inbox/", label: "Open Inbox" };
    case "social_posts":
      return { href: "/dashboard/social/posts/", label: "Open Social Posts" };
    case "social_messages":
      return { href: "/dashboard/social/inbox/", label: "Open Social Inbox" };
    case "social_broadcasts":
      return { href: "/dashboard/social/sequences/", label: "Open Broadcasts" };
    case "pages":
      return { href: "/dashboard/pages/", label: "Open Pages" };
    case "content":
    case "collections":
      return { href: "/dashboard/content/", label: "Open Content" };
    case "artifacts":
      return { href: "/dashboard/artifacts/", label: "Open Artifacts" };
    case "crm_deals":
    case "crm_contacts":
    case "crm_activities":
      return { href: "/dashboard/crm/", label: "Open CRM" };
    case "bot_tools":
    case "agent_tasks":
      return { href: "/dashboard/agents/bots/", label: "Open Bots" };
    default:
      return null;
  }
}

function getNotificationOpenLinks(item: AgentNotificationItem): Array<{ href: string; label: string }> {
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
    links.push({ href: "/dashboard/crm/today/", label: "Open CRM Today" });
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

const notificationsSessionCache: {
  profileId: string | null;
  items: AgentNotificationItem[];
  unreadCount: number;
  pendingApprovals: number;
  historyRows: ApprovalHistoryRow[];
  retentionDays: number;
  hasItems: boolean;
  hasHistory: boolean;
} = {
  profileId: null,
  items: [],
  unreadCount: 0,
  pendingApprovals: 0,
  historyRows: [],
  retentionDays: 365,
  hasItems: false,
  hasHistory: false,
};

const HISTORY_TYPE_LABELS: Record<string, string> = {
  all: "Type",
  email_send: "Email send",
  email_scheduled_send: "Scheduled email",
  social_post: "Social post",
  social_reply: "Social reply",
  social_broadcast: "Social broadcast",
  page_publish: "Page publish",
  content_publish: "Content publish",
  artifact_publish: "Artifact publish",
  content_delete: "Content delete",
  collection_delete: "Collection delete",
  crm_approval: "CRM proposal",
  crm_activity: "CRM activity",
  bot_tool: "Bot tool",
  automation_approval: "Automation gate",
};

const HISTORY_DECISION_LABELS: Record<string, string> = {
  all: "Decision",
  requested: "Requested",
  approved: "Approved",
  rejected: "Rejected",
  invalidated: "Invalidated",
  blocked_mismatch: "Blocked",
  executed: "Executed",
};

const RETENTION_LABELS: Record<string, string> = {
  "180": "180d",
  "365": "365d",
  "730": "2y",
  "1095": "3y",
  "0": "Forever",
};

export default component$(() => {
  useStylesScoped$(STYLES);
  const ctx = useAppContext();

  const initPid = ctx.activeProfileId.value || null;
  const cacheHit = Boolean(initPid && notificationsSessionCache.profileId === initPid);

  const activeFilter = useSignal<"all" | "approvals" | "unread" | "completed" | "failed" | "history">("all");
  const searchQuery = useSignal("");
  const loading = useSignal(!(cacheHit && notificationsSessionCache.hasItems));
  const busyId = useSignal<string | null>(null);
  const rejectingAll = useSignal(false);
  const errMsg = useSignal("");
  const unreadCount = useSignal(cacheHit ? notificationsSessionCache.unreadCount : 0);
  const pendingApprovals = useSignal(cacheHit ? notificationsSessionCache.pendingApprovals : 0);
  const items = useSignal<AgentNotificationItem[]>(cacheHit ? notificationsSessionCache.items : []);
  const historyRows = useSignal<ApprovalHistoryRow[]>(cacheHit ? notificationsSessionCache.historyRows : []);
  const visibleLimit = useSignal(30);
  const historyVisibleLimit = useSignal(30);
  const historyType = useSignal("all");
  const historyDecision = useSignal("all");
  const retentionDays = useSignal(cacheHit ? notificationsSessionCache.retentionDays : 365);
  const expandedHistoryId = useSignal<string | null>(null);
  const copiedHashId = useSignal<string | null>(null);
  const exporting = useSignal(false);
  const previewModalOpen = useSignal(false);
  const previewArticle = useSignal<ContentRow | null>(null);
  const previewCmsMeta = useSignal<{ slug: string; title: string }>({ slug: "blog", title: "Blog" });

  const loadHistory = $(async () => {
    const pid = ctx.activeProfileId.value || null;
    const isWarm = Boolean(pid && notificationsSessionCache.profileId === pid && notificationsSessionCache.hasHistory);
    if (!isWarm) loading.value = true;
    errMsg.value = "";
    try {
      const [rows, ret] = await Promise.all([
        listApprovalHistory({
          approval_type: historyType.value,
          decision: historyDecision.value,
          query: searchQuery.value.trim() || undefined,
          limit: 300,
        }),
        getApprovalRetentionDays(),
      ]);
      const nextRows = Array.isArray(rows) ? rows : [];
      historyRows.value = nextRows;
      if (typeof ret === "number") retentionDays.value = ret;
      if (pid) {
        if (notificationsSessionCache.profileId !== pid) {
          notificationsSessionCache.profileId = pid;
          notificationsSessionCache.items = [];
          notificationsSessionCache.hasItems = false;
        }
        notificationsSessionCache.historyRows = nextRows;
        notificationsSessionCache.retentionDays = retentionDays.value;
        notificationsSessionCache.hasHistory = true;
      }
    } catch (e: any) {
      errMsg.value = e?.message || String(e);
    } finally {
      loading.value = false;
    }
  });

  const loadData = $(async (filterVal?: string) => {
    const f = filterVal || activeFilter.value;
    if (f === "history") {
      await loadHistory();
      return;
    }
    const pid = ctx.activeProfileId.value || null;
    const isWarm = Boolean(pid && notificationsSessionCache.profileId === pid && notificationsSessionCache.hasItems);
    if (!isWarm) loading.value = true;
    errMsg.value = "";
    try {
      const res = await listAgentNotifications(f, 100);
      if (res) {
        const nextItems = Array.isArray(res.items) ? res.items : [];
        unreadCount.value = res.unreadCount ?? 0;
        pendingApprovals.value = res.pendingApprovalsCount ?? 0;
        items.value = nextItems;
        if (pid) {
          if (notificationsSessionCache.profileId !== pid) {
            notificationsSessionCache.profileId = pid;
            notificationsSessionCache.historyRows = [];
            notificationsSessionCache.hasHistory = false;
          }
          notificationsSessionCache.items = nextItems;
          notificationsSessionCache.unreadCount = unreadCount.value;
          notificationsSessionCache.pendingApprovals = pendingApprovals.value;
          notificationsSessionCache.hasItems = true;
        }
      }
    } catch (e: any) {
      errMsg.value = e?.message || String(e);
    } finally {
      loading.value = false;
    }
  });

  const handleExport = $(async (format: "csv" | "json") => {
    exporting.value = true;
    errMsg.value = "";
    try {
      const res = await exportApprovalHistory(format, {
        approval_type: historyType.value,
        decision: historyDecision.value,
        query: searchQuery.value.trim() || undefined,
        limit: 2000,
      });
      if (!res) {
        errMsg.value = "Failed to export approval history.";
        return;
      }
      const mime = format === "json" ? "application/json" : "text/csv";
      const blob = new Blob([res.content], { type: `${mime};charset=utf-8` });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e: any) {
      errMsg.value = e?.message || String(e);
    } finally {
      exporting.value = false;
    }
  });

  const handleRetentionChange = $(async (days: number) => {
    try {
      const saved = await setApprovalRetentionDays(days);
      retentionDays.value = saved;
    } catch (e: any) {
      errMsg.value = e?.message || String(e);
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
    visibleLimit.value = 30;
    historyVisibleLimit.value = 30;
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
      const pendingList = await listAgentNotifications("approvals", 200);
      const pendingDrafts = (pendingList?.items || []).filter((i) => i.sourceKind === "inbox_draft");
      for (const draft of pendingDrafts) {
        await inboxRejectDraft(draft.id, "Rejected by human (Reject all)");
      }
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
    const sourceKind = el.getAttribute("data-source-kind") || "";
    if (!id || busyId.value || rejectingAll.value) return;

    busyId.value = id;
    errMsg.value = "";
    try {
      if (sourceKind === "inbox_draft") {
        if (approve) {
          await inboxApproveDraft(id);
          await inboxSend(id);
        } else {
          await inboxRejectDraft(id, "Rejected by human");
        }
      } else {
        await resolveAgentApproval(id, approve);
      }
      await loadData();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("agent-notifications-updated"));
        window.dispatchEvent(new CustomEvent("crm-today-refresh"));
      }
    } catch (e: any) {
      errMsg.value = typeof e === "string" ? e : e?.message || String(e);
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
          <button
            type="button"
            data-filter="history"
            onClick$={handleFilterClick}
            class={`an-tab ${activeFilter.value === "history" ? "is-active" : ""}`}
          >
            <LuHistory style="width:0.8rem;height:0.8rem;margin-right:0.25rem;vertical-align:-1px;" />
            History
          </button>
        </div>

        <div class="an-actions">
          <div class="an-search-inline">
            <LuSearch style="width:0.8rem;height:0.8rem;color:var(--text-secondary);flex-shrink:0;" />
            <input
              type="text"
              value={searchQuery.value}
              onInput$={(_e, el) => {
                searchQuery.value = el.value;
              }}
              placeholder="Search…"
              aria-label="Search notifications and history"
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
                <LuX style="width:0.75rem;height:0.75rem;" />
              </button>
            )}
          </div>
          <button
            type="button"
            disabled={loading.value}
            onClick$={() => loadData()}
            class="an-btn is-icon"
            title="Refresh"
            aria-label="Refresh"
          >
            <LuRefreshCw
              style={`width:0.85rem;height:0.85rem;${loading.value ? "animation:spin 1s linear infinite;" : ""}`}
            />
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

      {activeFilter.value === "history" ? (
        <>
          <div class="an-hist-controls" style="justify-content:flex-end; width:100%;">
            <div class={`pb-filter-btn ${historyType.value !== "all" ? "active" : ""}`}>
              <LuFilter style={{ width: "0.8rem", height: "0.8rem" }} />
              <span class="pb-filter-btn-label">{HISTORY_TYPE_LABELS[historyType.value] || "Type"}</span>
              <span class="pb-filter-chevron">
                <LuChevronDown style={{ width: "0.75rem", height: "0.75rem" }} />
              </span>
              <select
                class="pb-filter-overlay-select"
                value={historyType.value}
                onChange$={async (_e, el) => {
                  historyType.value = el.value;
                  await loadHistory();
                }}
                aria-label="Filter by approval type"
              >
                <option value="all">All types</option>
                <option value="email_send">Email send</option>
                <option value="email_scheduled_send">Scheduled email</option>
                <option value="social_post">Social post</option>
                <option value="social_reply">Social reply</option>
                <option value="social_broadcast">Social broadcast</option>
                <option value="page_publish">Page publish</option>
                <option value="content_publish">Content publish</option>
                <option value="artifact_publish">Artifact publish</option>
                <option value="content_delete">Content delete</option>
                <option value="collection_delete">Collection delete</option>
                <option value="crm_approval">CRM proposal</option>
                <option value="crm_activity">CRM activity</option>
                <option value="bot_tool">Bot tool</option>
                <option value="automation_approval">Automation gate</option>
              </select>
            </div>

            <div class={`pb-filter-btn ${historyDecision.value !== "all" ? "active" : ""}`}>
              <LuCheckCircle2 style={{ width: "0.8rem", height: "0.8rem" }} />
              <span class="pb-filter-btn-label">{HISTORY_DECISION_LABELS[historyDecision.value] || "Decision"}</span>
              <span class="pb-filter-chevron">
                <LuChevronDown style={{ width: "0.75rem", height: "0.75rem" }} />
              </span>
              <select
                class="pb-filter-overlay-select"
                value={historyDecision.value}
                onChange$={async (_e, el) => {
                  historyDecision.value = el.value;
                  await loadHistory();
                }}
                aria-label="Filter by decision"
              >
                <option value="all">All decisions</option>
                <option value="requested">Requested</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="invalidated">Invalidated</option>
                <option value="blocked_mismatch">Blocked (changed)</option>
                <option value="executed">Executed</option>
              </select>
            </div>

            <div class="pb-filter-btn" title="How long to retain approval history">
              <LuClock style={{ width: "0.8rem", height: "0.8rem" }} />
              <span class="pb-filter-btn-label">Keep {RETENTION_LABELS[String(retentionDays.value)] || `${retentionDays.value}d`}</span>
              <span class="pb-filter-chevron">
                <LuChevronDown style={{ width: "0.75rem", height: "0.75rem" }} />
              </span>
              <select
                class="pb-filter-overlay-select"
                value={String(retentionDays.value)}
                onChange$={async (_e, el) => {
                  await handleRetentionChange(Number(el.value));
                }}
                aria-label="Approval history retention"
              >
                <option value="180">Keep 180 days</option>
                <option value="365">Keep 365 days (Default)</option>
                <option value="730">Keep 2 years</option>
                <option value="1095">Keep 3 years</option>
                <option value="0">Keep forever</option>
              </select>
            </div>

            <button
              type="button"
              disabled={exporting.value}
              onClick$={() => handleExport("csv")}
              class="pb-filter-btn"
            >
              <LuDownload style={{ width: "0.8rem", height: "0.8rem" }} />
              <span class="pb-filter-btn-label">CSV</span>
            </button>
            <button
              type="button"
              disabled={exporting.value}
              onClick$={() => handleExport("json")}
              class="pb-filter-btn"
            >
              <LuDownload style={{ width: "0.8rem", height: "0.8rem" }} />
              <span class="pb-filter-btn-label">JSON</span>
            </button>
          </div>

          {loading.value && historyRows.value.length === 0 ? (
            <div class="an-empty">Loading approval history…</div>
          ) : historyRows.value.length === 0 ? (
            <div class="an-empty">
              <LuHistory style="width:1.75rem;height:1.75rem;opacity:0.65;" />
              <div>No approval history records yet.</div>
            </div>
          ) : (() => {
            const matchedHistory = historyRows.value.filter((row) => {
              if (!q) return true;
              const hay = [
                row.approval_type,
                row.decision,
                row.actor_name || "",
                row.actor_email || "",
                row.actor_user_id || "",
                row.entity_table,
                row.entity_id,
                row.content_sha256,
                row.reason || "",
                `v${row.content_version}`,
              ]
                .join(" ")
                .toLowerCase();
              return hay.includes(q);
            });
            const shownHistory = matchedHistory.slice(0, historyVisibleLimit.value);
            return (
            <>
            <div class="an-list">
              {shownHistory.map((row) => {
                const who = row.actor_name || row.actor_email || row.actor_user_id || "system";
                const shortSha = row.content_sha256 ? row.content_sha256.slice(0, 8) : "—";
                const isExpanded = expandedHistoryId.value === row.id;
                let prettySnapshot = row.snapshot_json;
                if (isExpanded) {
                  try {
                    prettySnapshot = JSON.stringify(JSON.parse(row.snapshot_json), null, 2);
                  } catch {
                    prettySnapshot = row.snapshot_json;
                  }
                }
                return (
                  <div key={row.id} class="an-card">
                    <div class="an-card-main">
                      <div class="an-hist-controls">
                        <span class={`an-badge is-${row.decision}`}>{row.decision}</span>
                        <span class="an-badge">{row.approval_type}</span>
                        <span class="an-badge">v{row.content_version}</span>
                        <span class="an-badge" style="font-family:monospace;" title={row.content_sha256}>
                          #{shortSha}
                        </span>
                      </div>
                      {row.reason && <div class="an-card-title" style="font-size:0.83rem;">{row.reason}</div>}
                      <div class="an-actor-email" style="font-size:0.74rem;">
                        by {who}
                        {row.actor_email && row.actor_name ? ` · ${row.actor_email}` : ""}
                      </div>
                      {isExpanded && (() => {
                        const target = getEntityHref(row.entity_table);
                        return (
                        <div>
                          <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;flex-wrap:wrap;margin-top:0.4rem;font-size:0.72rem;color:var(--text-secondary);">
                            <span style="font-family:monospace;word-break:break-all;">SHA-256: {row.content_sha256}</span>
                            <div style="display:flex;align-items:center;gap:0.35rem;">
                              {target && (
                                <Link
                                  href={target.href}
                                  style="display:inline-flex;flex-direction:row;align-items:center;justify-content:center;gap:0.3rem;height:1.75rem;padding:0 0.55rem;border-radius:0.5rem;border:1px solid var(--border);background:var(--surface-2);color:var(--text-primary);font-size:0.72rem;font-weight:500;text-decoration:none;white-space:nowrap;box-sizing:border-box;"
                                >
                                  <LuExternalLink style="width:0.72rem;height:0.72rem;color:var(--text-secondary);flex-shrink:0;" />
                                  <span>{target.label}</span>
                                </Link>
                              )}
                              <button
                                type="button"
                                class="an-btn"
                                style="height:1.75rem;padding:0 0.55rem;font-size:0.72rem;"
                                onClick$={() => {
                                  navigator.clipboard?.writeText(row.content_sha256);
                                  copiedHashId.value = row.id;
                                  setTimeout(() => {
                                    if (copiedHashId.value === row.id) copiedHashId.value = null;
                                  }, 1500);
                                }}
                              >
                                <LuCopy style="width:0.72rem;height:0.72rem;" />
                                {copiedHashId.value === row.id ? "Copied" : "Copy hash"}
                              </button>
                            </div>
                          </div>
                          <div style="margin-top:0.3rem;font-size:0.7rem;color:var(--text-secondary);font-family:monospace;">
                            {row.entity_table}:{row.entity_id}
                          </div>
                          <pre class="an-snapshot-pre">{prettySnapshot}</pre>
                        </div>
                        );
                      })()}
                    </div>
                    <div class="an-card-side">
                      <span class="an-time" title={formatTimestamp(row.decided_at)}>
                        {formatRelTime(row.decided_at)}
                      </span>
                      <button
                        type="button"
                        class="btn-reject"
                        onClick$={() => {
                          expandedHistoryId.value = isExpanded ? null : row.id;
                        }}
                      >
                        {isExpanded ? "Hide snapshot" : "View snapshot"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            {matchedHistory.length > historyVisibleLimit.value && (
              <div style="display:flex;justify-content:center;padding:0.75rem 0;">
                <button
                  type="button"
                  class="an-btn"
                  onClick$={() => {
                    historyVisibleLimit.value += 30;
                  }}
                >
                  Load more ({matchedHistory.length - historyVisibleLimit.value} remaining)
                </button>
              </div>
            )}
            </>
            );
          })()}
        </>
      ) : loading.value && items.value.length === 0 ? (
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
        <>
        <div class="an-list">
          {filteredItems.slice(0, visibleLimit.value).map((item) => {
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

                  {(item.contentVersion || item.shortSha256 || item.approvedBy) && (
                    <div class="an-hist-controls" style="margin-top:0.2rem;">
                      {item.contentVersion ? <span class="an-badge">v{item.contentVersion}</span> : null}
                      {item.shortSha256 ? (
                        <span class="an-badge" style="font-family:monospace;">#{item.shortSha256}</span>
                      ) : null}
                      {item.approvedBy ? <span class="an-badge">by {item.approvedBy}</span> : null}
                    </div>
                  )}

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

                  {(() => {
                    const openLinks = getNotificationOpenLinks(item);
                    if (openLinks.length === 0 && item.sources.length === 0) return null;
                    return (
                      <div class="an-sources">
                        {openLinks.map((openLink) => (
                          <Link
                            key={`${item.id}:${openLink.href}`}
                            href={openLink.href}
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
                            <span>{openLink.label}</span>
                          </Link>
                        ))}
                        {item.sources.map((src) => (
                          <span key={src} class="an-source-chip">
                            {src}
                          </span>
                        ))}
                      </div>
                    );
                  })()}
                </div>

                <div class="an-card-side">
                  <span class="an-time" title={formatTimestamp(item.createdAt)}>
                    {formatRelTime(item.createdAt)}
                  </span>

                  {isApproval ? (
                    <div class="an-card-actions">
                      {canPreviewContentArgs(item.action, item.payload) && (
                        <button
                          type="button"
                          onClick$={() => {
                            const built = buildContentPreviewFromArgs(item.action, item.payload, item.id);
                            if (built) {
                              previewArticle.value = built.article;
                              previewCmsMeta.value = { slug: built.cmsSlug, title: built.cmsTitle };
                              previewModalOpen.value = true;
                            }
                          }}
                          class="btn-reject"
                        >
                          <LuEye style="width:0.75rem;height:0.75rem;" />
                          View
                        </button>
                      )}
                      <button
                        type="button"
                        data-id={item.id}
                        data-source-kind={item.sourceKind}
                        data-approve="true"
                        disabled={isBusy}
                        onClick$={handleResolve}
                        class="btn-approve"
                      >
                        <LuCheck style="width:0.75rem;height:0.75rem;" />
                        {busyId.value === item.id
                          ? "Applying…"
                          : item.sourceKind === "inbox_draft" || item.taskType === "inbox_propose_send"
                          ? "Approve & Send"
                          : "Approve"}
                      </button>
                      <button
                        type="button"
                        data-id={item.id}
                        data-source-kind={item.sourceKind}
                        data-approve="false"
                        disabled={isBusy}
                        onClick$={handleResolve}
                        class="btn-reject"
                      >
                        <LuX style="width:0.75rem;height:0.75rem;" />
                        Reject
                      </button>
                    </div>
                  ) : !item.isRead || canPreviewContentArgs(item.action, item.payload) ? (
                    <div class="an-card-actions">
                      {canPreviewContentArgs(item.action, item.payload) && (
                        <button
                          type="button"
                          onClick$={() => {
                            const built = buildContentPreviewFromArgs(item.action, item.payload, item.id);
                            if (built) {
                              previewArticle.value = built.article;
                              previewCmsMeta.value = { slug: built.cmsSlug, title: built.cmsTitle };
                              previewModalOpen.value = true;
                            }
                          }}
                          class="btn-reject"
                        >
                          <LuEye style="width:0.75rem;height:0.75rem;" />
                          View
                        </button>
                      )}
                      {!item.isRead && (
                        <button
                          type="button"
                          data-read-id={item.id}
                          onClick$={handleMarkOneRead}
                          class="btn-reject"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
        {filteredItems.length > visibleLimit.value && (
          <div style="display:flex;justify-content:center;padding:0.75rem 0;">
            <button
              type="button"
              class="an-btn"
              onClick$={() => {
                visibleLimit.value += 30;
              }}
            >
              Load more ({filteredItems.length - visibleLimit.value} remaining)
            </button>
          </div>
        )}
        </>
      )}
      <ArticleModal
        open={previewModalOpen}
        article={previewArticle}
        cmsTitle={previewCmsMeta.value.title}
        cmsSlug={previewCmsMeta.value.slug}
        readOnly={true}
      />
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

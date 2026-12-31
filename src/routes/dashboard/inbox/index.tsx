// src/routes/dashboard/inbox/index.tsx
//
// WHAT: Main Inbox route — agent-first multi-mailbox email hub.
//       Topbar (no extra outer padding): Mailbox dropdown | Search emails | Actions.
//       Body: ThreadList (with sender name/email/avatar) | Right Contacts Sidebar | ThreadSlideOver.
//       Contacts sidebar merges email participants with crm_contacts (name, pic, email).
//       Clicking a contact filters the email list to show only that person's emails.
//
// HOW:  Pure Qwik SSG — useVisibleTask$ for mailboxes, threads, and CRM contacts.
//       Module-level caches to survive tab switches.
//       safeInvoke with timeout on all IPC calls.
//
// RULES: No routeLoader$, no server$, no fetch(). SPA nav via useNavigate().

import {
  component$,
  useSignal,
  useComputed$,
  useVisibleTask$,
  useStylesScoped$,
  $,
} from "@builder.io/qwik";
import { useNavigate } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import { type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import {
  beginSwrSync,
  getSwrActiveProfileId,
  getTabUiState,
  setTabUiState,
  subscribeSwrInvalidate,
} from "~/lib/app-swr-cache";
import {
  LuSearch,
  LuX,
  LuRefreshCw,
  LuPlus,
  LuSend,
  LuSlidersHorizontal,
  LuUsers,
  LuExternalLink,
  LuInbox,
  LuFileText,
  LuAlertOctagon,
  LuTrash2,
  LuMail,
  LuSparkles,
} from "@qwikest/icons/lucide";
import { useAppContext } from "~/lib/app-context";
import { safeInvoke } from "~/components/insights/types";
import { inboxGetToday, inboxListThreadAttachments } from "~/lib/ipc";
import type { DraftAttachment } from "~/components/inbox/EmailRichEditor";
import {
  ThreadList,
  ThreadSlideOver,
  ComposeModal,
  RulesSlideOver,
  MailboxSetupWizard,
  InboxSelectPopover,
  type InboxSelectOption,
} from "~/components/inbox";
import type { CategoryTabKey, DropTarget, MoveCategoryPrompt } from "~/components/inbox/ThreadList";
import type {
  InboxMailbox,
  InboxThread,
  InboxMessage,
  InboxRule,
  ContactRow,
} from "~/lib/types";

// ── Module-level session caches (survive tab switches) ────────────────────────

const inboxSessionCache = {
  mailboxes: null as InboxMailbox[] | null,
  threads: new Map<string, InboxThread[]>(),
  contacts: null as ContactRow[] | null,
  rules: null as InboxRule[] | null,
  profileId: null as string | null,
};

function clearCaches() {
  inboxSessionCache.mailboxes = null;
  inboxSessionCache.threads.clear();
  inboxSessionCache.contacts = null;
  inboxSessionCache.rules = null;
}

type FolderKey = "inbox" | "sent" | "drafts" | "spam" | "trash" | "all";
type StateFilterKey = "all" | "unread" | "needs_reply" | "awaiting" | "done" | "snoozed" | "held" | "scheduled";

const CATEGORY_LABEL_MAP: Record<Exclude<CategoryTabKey, "all">, { label: string; title: string }> = {
  primary:    { label: "CATEGORY_PERSONAL",   title: "Primary" },
  promotions: { label: "CATEGORY_PROMOTIONS", title: "Promotions" },
  social:     { label: "CATEGORY_SOCIAL",     title: "Social" },
  updates:    { label: "CATEGORY_UPDATES",    title: "Updates" },
  forums:     { label: "CATEGORY_FORUMS",     title: "Forums" },
};

const STATE_SIDEBAR_ITEMS: { key: StateFilterKey; label: string; dotColor?: string }[] = [
  { key: "all",         label: "All States" },
  { key: "unread",      label: "Unread",      dotColor: "var(--accent)" },
  { key: "needs_reply", label: "Needs Reply", dotColor: "#EF4444" },
  { key: "awaiting",    label: "Awaiting",    dotColor: "#F59E0B" },
  { key: "done",        label: "Done",        dotColor: "#10B981" },
  { key: "snoozed",     label: "Snoozed",     dotColor: "#6366F1" },
  { key: "held",        label: "Held",        dotColor: "#F97316" },
  { key: "scheduled",   label: "Scheduled",   dotColor: "#0A7BC7" },
];

function replaceCategoryLabel(labelsJson: string | undefined, targetLabel: string): string {
  const existing = parseThreadLabels(labelsJson);
  const arr = existing.filter((l) => !l.startsWith("CATEGORY_"));
  // Preserve Inbox placement if thread was untagged or previously in Inbox
  if (
    !arr.includes("INBOX") &&
    !arr.includes("SENT") &&
    !arr.includes("DRAFT") &&
    !arr.includes("SPAM") &&
    !arr.includes("JUNK") &&
    !arr.includes("TRASH")
  ) {
    arr.push("INBOX");
  }
  if (targetLabel) arr.push(targetLabel);
  return JSON.stringify(arr);
}

function setFolderLabels(labelsJson: string | undefined, targetFolder: "inbox" | "spam" | "trash"): string {
  const arr = parseThreadLabels(labelsJson).filter((l) => l !== "SPAM" && l !== "JUNK" && l !== "TRASH");
  if (targetFolder === "spam") {
    const out = arr.filter((l) => l !== "INBOX");
    out.push("SPAM");
    return JSON.stringify(out);
  }
  if (targetFolder === "trash") {
    const out = arr.filter((l) => l !== "INBOX");
    out.push("TRASH");
    return JSON.stringify(out);
  }
  if (!arr.includes("INBOX")) arr.push("INBOX");
  return JSON.stringify(arr);
}

function matchesStateFilter(th: InboxThread, st: StateFilterKey): boolean {
  if (st === "all") return true;
  if (st === "unread") return Boolean(th.is_unread);
  if (st === "held") {
    return th.latest_screen_status === "suspicious" || th.latest_screen_status === "blocked";
  }
  if (st === "scheduled") return th.latest_send_status === "scheduled";
  return th.state === st;
}

function parseThreadLabels(labelsJson?: string): string[] {
  if (!labelsJson) return [];
  try {
    const arr = JSON.parse(labelsJson);
    return Array.isArray(arr) ? arr.map((x) => String(x).toUpperCase()) : [];
  } catch {
    return [];
  }
}

function matchesFolder(th: InboxThread, folder: FolderKey): boolean {
  const labels = parseThreadLabels(th.labels_json);
  const isSpam =
    labels.includes("SPAM") ||
    labels.includes("JUNK") ||
    th.latest_screen_status === "blocked";
  const isTrash = labels.includes("TRASH");

  if (folder === "spam") return isSpam;
  if (folder === "trash") return isTrash;
  if (isSpam || isTrash) return false;

  if (folder === "sent") {
    return labels.includes("SENT") || th.latest_send_status === "sent";
  }
  if (folder === "drafts") {
    return labels.includes("DRAFT") || th.latest_send_status === "draft";
  }
  if (folder === "all") return true;
  // inbox: explicit INBOX label, inbound reply needing action on a sent thread,
  // or threads without folder/send tags (ignore category & flag labels)
  const folderOnlyLabels = labels.filter(
    (l) => !l.startsWith("CATEGORY_") && l !== "UNREAD" && l !== "IMPORTANT" && l !== "STARRED"
  );
  return (
    labels.includes("INBOX") ||
    (th.state === "needs_reply" && th.latest_send_status !== "draft") ||
    (folderOnlyLabels.length === 0 && th.latest_send_status !== "draft" && th.latest_send_status !== "sent")
  );
}

interface SidebarContact {
  key: string; // lowercase email or `crm:<id>`
  name: string;
  email: string;
  avatarUrl: string | null;
  crmContactId: string | null;
  threadCount: number;
  unreadCount: number;
  lastTs: number;
}

// ── Styles ────────────────────────────────────────────────────────────────────

const STYLES = `
  .inbox-page {
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
    gap: 0.75rem;
  }
  .inbox-page[data-dragging="true"] {
    user-select: none;
    -webkit-user-select: none;
    cursor: grabbing;
  }

  .inbox-topbar {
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

  .mailbox-select {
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
    max-width: 16rem;
    text-overflow: ellipsis;
  }
  .mailbox-select:focus { border-color: var(--accent); }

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
    padding: 0 2rem 0 2rem;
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
    padding: 0;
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

  .inbox-body {
    display: flex;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    gap: 0.75rem;
  }

  /* Left Folders Sidebar (Inbox / Sent / Drafts / Spam / Trash / All) */
  .folders-sidebar {
    width: 176px;
    min-width: 160px;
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
  .folder-btn[data-drop-hover="true"] {
    background: var(--field-fill);
    border-color: var(--accent);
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

  .sidebar-section-label {
    font-size: 0.68rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-secondary);
    padding: 0.5rem 0.625rem 0.125rem;
  }

  .state-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .inbox-main {
    flex: 1;
    min-width: 0;
    display: flex;
    overflow: hidden;
  }

  /* Right Contacts Sidebar */
  .contacts-sidebar {
    width: 280px;
    min-width: 240px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    flex-shrink: 0;
  }

  .contacts-header {
    padding: 0.65rem 0.875rem;
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    flex-shrink: 0;
  }

  .contacts-title {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-secondary);
  }

  .contacts-clear-btn {
    background: none;
    border: none;
    color: var(--text-primary);
    font-size: 0.72rem;
    font-weight: 500;
    cursor: pointer;
    padding: 0;
    text-decoration: underline;
  }

  .contacts-search-box {
    padding: 0.5rem 0.75rem;
    flex-shrink: 0;
  }

  .contacts-search-input {
    width: 100%;
    height: 2rem;
    padding: 0 0.625rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    color: var(--text-primary);
    font-size: 0.78rem;
    outline: none;
    box-sizing: border-box;
  }
  .contacts-search-input:focus { border-color: var(--accent); }

  .contacts-list {
    flex: 1;
    overflow-y: auto;
    padding: 0.375rem;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .contact-item {
    width: 100%;
    text-align: left;
    border: 1px solid transparent;
    border-radius: 0.375rem;
    background: transparent;
    padding: 0.5rem 0.625rem;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 0.875rem;
    transition: background 120ms ease, border-color 120ms ease;
    box-sizing: border-box;
  }
  .contact-item:hover {
    background: var(--field-fill);
  }
  .contact-item[data-selected="true"] {
    background: var(--border);
    border-color: var(--border);
  }

  .contact-avatar-wrap {
    position: relative;
    width: 2.125rem;
    height: 2.125rem;
    flex-shrink: 0;
  }

  .contact-avatar {
    width: 100%;
    height: 100%;
    border-radius: 999px;
    object-fit: cover;
    background: var(--field-fill);
    border: 1px solid var(--border);
    color: var(--text-secondary);
    font-size: 0.75rem;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .contact-item[data-selected="true"] .contact-avatar {
    background: var(--surface-2);
  }

  .contact-avatar-chip {
    position: absolute;
    bottom: -3px;
    right: -4px;
    min-width: 1rem;
    height: 1rem;
    padding: 0 0.25rem;
    border-radius: 999px;
    background: var(--field-fill);
    border: 1px solid var(--border);
    color: var(--text-primary);
    font-size: 0.625rem;
    font-weight: 700;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
  }
  .contact-avatar-chip[data-unread="true"] {
    background: var(--field-fill);
    color: var(--text-primary);
    border-color: var(--text-secondary);
  }

  .contact-info {
    flex: 1;
    min-width: 0;
  }
  .contact-name {
    font-size: 0.8125rem;
    font-weight: 500;
    color: var(--text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .contact-email {
    font-size: 0.72rem;
    color: var(--text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    margin-top: 0.05rem;
  }

  .contact-crm-btn {
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 0.375rem;
    border: 1px solid transparent;
    background: transparent;
    color: var(--text-secondary);
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    transition: background 120ms ease, color 120ms ease, border-color 120ms ease;
  }
  .contact-crm-btn:hover {
    background: var(--surface-2);
    border-color: var(--border);
    color: var(--text-primary);
  }

  .contacts-empty {
    padding: 1.5rem 1rem;
    text-align: center;
    color: var(--text-secondary);
    font-size: 0.78rem;
  }

  .no-mailbox {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.75rem;
    color: var(--text-secondary);
    font-size: 0.9rem;
    padding: 3rem 2rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
  }
  .no-mailbox h2 {
    color: var(--text-primary);
    margin: 0;
    font-size: 1.05rem;
  }

  .error-banner {
    padding: 0.65rem 0.9rem;
    background: rgba(239, 68, 68, 0.08);
    border: 1px solid rgba(239, 68, 68, 0.25);
    border-radius: 0.375rem;
    color: var(--error);
    font-size: 0.8rem;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .mobile-only {
    display: none;
  }

  .mobile-primary-select-wrap {
    display: contents;
  }

  .mobile-secondary-row {
    display: none;
  }

  .btn-icon-mobile {
    height: 2rem;
    width: 2rem;
    padding: 0;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    cursor: pointer;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    transition: background 150ms ease, border-color 150ms ease;
  }
  .btn-icon-mobile[data-active="true"] {
    border-color: var(--accent);
    background: var(--field-fill);
  }

  .contacts-close-btn {
    display: none;
    background: none;
    border: none;
    color: var(--text-secondary);
    cursor: pointer;
    padding: 0.15rem;
    align-items: center;
    justify-content: center;
  }
  .contacts-close-btn:hover { color: var(--text-primary); }

  .contacts-backdrop {
    display: none;
  }

  .drag-ghost {
    position: fixed;
    z-index: 9999;
    pointer-events: none;
    transform: translate(12px, 12px);
    max-width: 260px;
    padding: 0.375rem 0.65rem;
    border-radius: 0.375rem;
    background: var(--surface-2);
    border: 1px solid var(--accent);
    color: var(--text-primary);
    font-size: 0.78rem;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);
  }

  @keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  .spin { animation: spin 0.9s linear infinite; }

  .mailbox-select-slot {
    min-width: 0;
    max-width: 16rem;
    flex: 0 1 auto;
  }

  .mobile-secondary-slot {
    flex: 1 1 0;
    min-width: 0;
  }

  @media (max-width: 960px) {
    .mobile-only {
      display: inline-flex;
    }
    .hide-on-mobile {
      display: none !important;
    }
    .inbox-topbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
    }
    .topbar-left {
      display: contents;
    }
    .mailbox-select-slot {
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
    .mobile-secondary-row {
      order: 4;
      display: flex;
      align-items: center;
      gap: 0.375rem;
      width: 100%;
      min-width: 0;
    }
    .inbox-body {
      flex-direction: column;
      overflow: hidden;
    }
    .folders-sidebar {
      display: none;
    }
    .contacts-sidebar {
      display: none;
    }
    .contacts-sidebar[data-mobile-open="true"] {
      display: flex;
      position: fixed;
      top: 4.5rem;
      right: 1rem;
      bottom: 1rem;
      width: min(320px, calc(100vw - 2rem));
      max-height: none;
      z-index: 60;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
    }
    .contacts-backdrop[data-open="true"] {
      display: block;
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.45);
      z-index: 55;
    }
    .contacts-close-btn {
      display: inline-flex;
    }
    .inbox-main {
      min-height: 0;
      flex: 1;
    }
  }
`;

// ── Component ─────────────────────────────────────────────────────────────────

const INBOX_UI_KEY = "inbox:ui";

export default component$(() => {
  useStylesScoped$(STYLES);
  const ctx = useAppContext();
  const nav = useNavigate();

  const initPid = ctx.activeProfileId.value || getSwrActiveProfileId();
  const cacheMatchesInit = Boolean(initPid && inboxSessionCache.profileId === initPid);
  const savedUi = getTabUiState<{
    selectedMailboxId: string;
    activeFolder: FolderKey;
    activeState: StateFilterKey;
    searchQuery: string;
    contactSearch: string;
  }>(INBOX_UI_KEY, initPid);
  const initMailboxId = savedUi.selectedMailboxId || "__all__";
  const initCachedThreads = cacheMatchesInit ? (inboxSessionCache.threads.get(initMailboxId) || []) : [];

  // Data signals
  const mailboxes = useSignal<InboxMailbox[]>(cacheMatchesInit && inboxSessionCache.mailboxes ? inboxSessionCache.mailboxes : []);
  const threads = useSignal<InboxThread[]>(initCachedThreads);
  const crmContacts = useSignal<ContactRow[]>(cacheMatchesInit && inboxSessionCache.contacts ? inboxSessionCache.contacts : []);
  const messages = useSignal<InboxMessage[]>([]);
  const rules = useSignal<InboxRule[]>(cacheMatchesInit && inboxSessionCache.rules ? inboxSessionCache.rules : []);

  // Selection & filter signals
  const selectedMailboxId = useSignal<string>(initMailboxId); // "__all__" or mailbox.id
  const activeFolder = useSignal<FolderKey>(savedUi.activeFolder || "inbox");
  const activeState = useSignal<StateFilterKey>(savedUi.activeState || "all");
  const selectedThreadId = useSignal<string | null>(null);
  const selectedThread = useSignal<InboxThread | null>(null);
  const searchQuery = useSignal(savedUi.searchQuery || "");
  const contactSearch = useSignal(savedUi.contactSearch || "");
  const selectedContactKey = useSignal<string | null>(null);
  const movePrompt = useSignal<MoveCategoryPrompt | null>(null);
  const creatingCrmForKey = useSignal<string | null>(null);
  const mobileContactsOpen = useSignal(false);
  const dragState = useSignal<{
    threadId: string;
    label: string;
    startX: number;
    startY: number;
    x: number;
    y: number;
    active: boolean;
  } | null>(null);
  const dropTarget = useSignal<DropTarget | null>(null);
  const suppressClickUntil = useSignal(0);

  // UI state
  const loading = useSignal(false);
  const syncingMailbox = useSignal(false);
  const loadingMessages = useSignal(false);
  const loadingRules = useSignal(false);
  const error = useSignal<string | null>(null);
  const showCompose = useSignal(false);
  const composeDraftId = useSignal<string | undefined>(undefined);
  const composeDraftMailboxId = useSignal<string | undefined>(undefined);
  const composeReplyTo = useSignal<string | undefined>(undefined);
  const composeInitialCc = useSignal<string | undefined>(undefined);
  const composeReplySubject = useSignal<string | undefined>(undefined);
  const composeReplyThreadId = useSignal<string | undefined>(undefined);
  const composeInitialHtml = useSignal<string | undefined>(undefined);
  const composeInitialAttachments = useSignal<DraftAttachment[] | undefined>(undefined);
  const showRules = useSignal(false);
  const showWizard = useSignal(false);
  const showThread = useSignal(false);
  const pendingReviewCount = useSignal(0);

  const refreshReviewCount = $(async () => {
    const today = await inboxGetToday();
    if (today) {
      pendingReviewCount.value = today.total_pending_review;
    }
  });

  // ── Load mailboxes & CRM contacts on profile change ───────────────────────

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track, cleanup }) => {
    const profileId = track(() => ctx.activeProfileId.value);
    if (!profileId) return;

    if (inboxSessionCache.profileId !== profileId) {
      clearCaches();
      inboxSessionCache.profileId = profileId;
    }

    if (inboxSessionCache.contacts) {
      crmContacts.value = inboxSessionCache.contacts;
      safeInvoke<ContactRow[]>("list_contacts", { opts: { limit: 250 } }, inboxSessionCache.contacts, 2500).then((rows) => {
        if (Array.isArray(rows)) {
          inboxSessionCache.contacts = rows;
          crmContacts.value = rows;
        }
      });
    } else {
      safeInvoke<ContactRow[]>("list_contacts", { opts: { limit: 250 } }, [], 2000).then((rows) => {
        const list = Array.isArray(rows) ? rows : [];
        inboxSessionCache.contacts = list;
        crmContacts.value = list;
      });
    }

    if (inboxSessionCache.mailboxes) {
      mailboxes.value = inboxSessionCache.mailboxes;
      if (
        selectedMailboxId.value !== "__all__" &&
        !inboxSessionCache.mailboxes.some((m) => m.id === selectedMailboxId.value)
      ) {
        selectedMailboxId.value = "__all__";
      }
      // Soft background refresh of mailboxes on revisit without blanking UI
      const endMbSync = beginSwrSync("inbox:mailboxes");
      invoke<InboxMailbox[]>("inbox_list_mailboxes")
        .then((result) => {
          const list = result ?? [];
          inboxSessionCache.mailboxes = list;
          mailboxes.value = list;
        })
        .catch(() => {})
        .finally(() => endMbSync());
    } else {
      loading.value = true;
      error.value = null;
      try {
        const result = await invoke<InboxMailbox[]>("inbox_list_mailboxes");
        inboxSessionCache.mailboxes = result ?? [];
        mailboxes.value = inboxSessionCache.mailboxes;
      } catch (e: any) {
        error.value = typeof e === "string" ? e : (e?.message ?? "Failed to load mailboxes");
      } finally {
        loading.value = false;
      }
    }

    const softRefreshInbox = () => {
      const endSync = beginSwrSync("inbox:soft");
      const curMb = selectedMailboxId.value;
      Promise.all([
        safeInvoke<InboxThread[]>(
          "inbox_list_threads",
          { mailboxId: curMb === "__all__" ? null : curMb, stateFilter: null, limit: 150, offset: 0 },
          threads.value,
          3000
        ).then((list) => {
          if (Array.isArray(list)) {
            inboxSessionCache.threads.set(curMb, list);
            threads.value = list;
          }
        }),
        safeInvoke<ContactRow[]>("list_contacts", { opts: { limit: 250 } }, crmContacts.value, 2500).then((rows) => {
          if (Array.isArray(rows)) {
            inboxSessionCache.contacts = rows;
            crmContacts.value = rows;
          }
        }),
      ]).finally(() => {
        endSync();
      });
      refreshReviewCount();
    };

    const unsubSwr = subscribeSwrInvalidate(["inbox", "crm"], () => {
      inboxSessionCache.threads.clear();
      softRefreshInbox();
    });

    let unlisten: UnlistenFn | undefined;
    try {
      unlisten = await getCurrentWebviewWindow().listen("inbox-new-mail", () => {
        inboxSessionCache.threads.clear();
        inboxSessionCache.contacts = null;
        const curMb = selectedMailboxId.value;
        safeInvoke<InboxThread[]>(
          "inbox_list_threads",
          { mailboxId: curMb === "__all__" ? null : curMb, stateFilter: null, limit: 150, offset: 0 },
          threads.value,
          2500
        ).then((list) => {
          if (Array.isArray(list)) {
            inboxSessionCache.threads.set(curMb, list);
            threads.value = list;
          }
        });
        refreshReviewCount();
      });
    } catch {
      // Ignore outside Tauri runtime
    }

    const flushQueues = () => {
      safeInvoke<number>("inbox_flush_scheduled", undefined, 0, 5000).then(() =>
        safeInvoke<number>("inbox_flush_send_auto", undefined, 0, 5000)
      );
      refreshReviewCount();
    };
    flushQueues();
    safeInvoke<number>("inbox_tick_warmup", undefined, 0, 1500);

    // Sync active mailboxes automatically on open and periodically while viewing Inbox
    let autoSyncInFlight = false;
    const runAutoSync = (refreshWhenEmpty = false) => {
      if (autoSyncInFlight) return;
      const activeNonAlias = mailboxes.value.filter((m) => m.is_active && m.kind !== "alias");
      if (activeNonAlias.length === 0) return;
      autoSyncInFlight = true;
      Promise.allSettled(
        activeNonAlias.map((mb) => safeInvoke<number>("inbox_sync_mailbox", { mailboxId: mb.id }, 0, 45000))
      )
        .then((results) => {
          const syncedNew = results.some((r) => r.status === "fulfilled" && (r.value ?? 0) > 0);
          if (syncedNew || (refreshWhenEmpty && threads.value.length === 0)) {
            inboxSessionCache.threads.clear();
            const curMb = selectedMailboxId.value;
            invoke<InboxThread[]>(
              "inbox_list_threads",
              { mailboxId: curMb === "__all__" ? null : curMb, stateFilter: null, limit: 150, offset: 0 },
            )
              .then((list) => {
                if (Array.isArray(list)) {
                  inboxSessionCache.threads.set(curMb, list);
                  threads.value = list;
                }
              })
              .catch(() => {});
            refreshReviewCount();
          }
        })
        .finally(() => {
          autoSyncInFlight = false;
        });
    };
    runAutoSync(true);

    const flushTimer = setInterval(flushQueues, 60_000);
    const syncTimer = setInterval(() => {
      if (typeof document === "undefined" || document.visibilityState === "visible") {
        runAutoSync(false);
      }
    }, 30_000);

    cleanup(() => {
      clearInterval(flushTimer);
      clearInterval(syncTimer);
      unlisten?.();
      unsubSwr();
      setTabUiState(INBOX_UI_KEY, {
        selectedMailboxId: selectedMailboxId.value,
        activeFolder: activeFolder.value,
        activeState: activeState.value,
        searchQuery: searchQuery.value,
        contactSearch: contactSearch.value,
      }, profileId);
    });
  });

  // ── Load threads when mailbox selection changes ───────────────────────────

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const mbId = track(() => selectedMailboxId.value);
    const mbCount = track(() => mailboxes.value.length);
    const _folder = track(() => activeFolder.value);
    if (!mbId || mbCount === 0) {
      threads.value = [];
      return;
    }

    const cacheKey = mbId;
    const cached = inboxSessionCache.threads.get(cacheKey);
    const hasWarm = Boolean(cached && cached.length > 0);
    if (hasWarm && _folder !== "drafts") {
      threads.value = cached!;
      loading.value = false;
    } else if (!hasWarm) {
      loading.value = true;
    }

    const endSync = hasWarm ? beginSwrSync("inbox:threads") : null;
    try {
      const result = await invoke<InboxThread[]>(
        "inbox_list_threads",
        { mailboxId: mbId === "__all__" ? null : mbId, stateFilter: null, limit: 150, offset: 0 },
      );
      const list = Array.isArray(result) ? result : [];
      inboxSessionCache.threads.set(cacheKey, list);
      threads.value = list;
    } catch (e: any) {
      if (!hasWarm) {
        error.value = typeof e === "string" ? e : (e?.message ?? "Failed to load threads");
      }
    } finally {
      loading.value = false;
      endSync?.();
    }
  });

  // ── Load messages when thread selection changes ───────────────────────────

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const threadId = track(() => selectedThreadId.value);
    if (!threadId) return;

    loadingMessages.value = true;
    messages.value = [];
    try {
      const result = await safeInvoke<InboxMessage[]>(
        "inbox_list_messages",
        { threadId },
        [],
        1500
      );
      messages.value = result ?? [];
    } catch (e: any) {
      error.value = e?.message ?? "Failed to load messages";
    } finally {
      loadingMessages.value = false;
    }
  });

  // ── Build unified contacts list (email participants + crm_contacts) ───────

  const sidebarContacts = useComputed$(() => {
    const map = new Map<string, SidebarContact>();

    // Seed with CRM contacts that have an email address
    for (const c of crmContacts.value) {
      const email = (c.email || "").trim().toLowerCase();
      if (!email) continue;
      const fullName = `${c.first_name || ""} ${c.last_name || ""}`.trim() || email;
      map.set(email, {
        key: email,
        name: fullName,
        email,
        avatarUrl: c.avatar_url || null,
        crmContactId: c.id,
        threadCount: 0,
        unreadCount: 0,
        lastTs: 0,
      });
    }

    // Fold in threads from the active mailbox view
    for (const th of threads.value) {
      const primaryEmail = (th.sender_email || "").trim().toLowerCase();
      const emails = new Set<string>();
      if (primaryEmail) emails.add(primaryEmail);
      for (const p of th.participant_emails ?? []) {
        const pe = p.trim().toLowerCase();
        if (pe) emails.add(pe);
      }

      if (emails.size === 0 && th.crm_contact_id) {
        const key = `crm:${th.crm_contact_id}`;
        const existing = map.get(key);
        if (existing) {
          existing.threadCount += 1;
          if (th.is_unread) existing.unreadCount += 1;
          if (th.last_message_at > existing.lastTs) existing.lastTs = th.last_message_at;
        } else {
          map.set(key, {
            key,
            name: th.crm_contact_name || th.sender_name || "Contact",
            email: "",
            avatarUrl: th.sender_avatar_url || null,
            crmContactId: th.crm_contact_id,
            threadCount: 1,
            unreadCount: th.is_unread ? 1 : 0,
            lastTs: th.last_message_at || 0,
          });
        }
        continue;
      }

      for (const email of emails) {
        const existing = map.get(email);
        if (existing) {
          existing.threadCount += 1;
          if (th.is_unread) existing.unreadCount += 1;
          if (th.last_message_at > existing.lastTs) existing.lastTs = th.last_message_at;
          if (!existing.avatarUrl && th.sender_avatar_url && email === primaryEmail) {
            existing.avatarUrl = th.sender_avatar_url;
          }
        } else {
          const fallbackName =
            email === primaryEmail
              ? th.sender_name?.trim() || th.crm_contact_name?.trim() || email
              : email;
          map.set(email, {
            key: email,
            name: fallbackName,
            email,
            avatarUrl: email === primaryEmail ? th.sender_avatar_url ?? null : null,
            crmContactId: email === primaryEmail ? th.crm_contact_id ?? null : null,
            threadCount: 1,
            unreadCount: th.is_unread ? 1 : 0,
            lastTs: th.last_message_at || 0,
          });
        }
      }
    }

    const q = contactSearch.value.trim().toLowerCase();
    const list = Array.from(map.values()).filter((c) => {
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q);
    });

    // Sort: contacts with threads in current mailbox first (newest first), then CRM contacts alphabetically
    list.sort((a, b) => {
      if (a.threadCount > 0 && b.threadCount === 0) return -1;
      if (a.threadCount === 0 && b.threadCount > 0) return 1;
      if (a.lastTs !== b.lastTs) return b.lastTs - a.lastTs;
      return a.name.localeCompare(b.name);
    });

    return list;
  });

  const selectedContactObj = useComputed$(() => {
    if (!selectedContactKey.value) return null;
    return sidebarContacts.value.find((c) => c.key === selectedContactKey.value) ?? null;
  });

  const folderCounts = useComputed$(() => {
    const counts: Record<FolderKey, number> = {
      inbox: 0,
      sent: 0,
      drafts: 0,
      spam: 0,
      trash: 0,
      all: 0,
    };
    for (const th of threads.value) {
      if (matchesFolder(th, "inbox")) counts.inbox += 1;
      if (matchesFolder(th, "sent")) counts.sent += 1;
      if (matchesFolder(th, "drafts")) counts.drafts += 1;
      if (matchesFolder(th, "spam")) counts.spam += 1;
      if (matchesFolder(th, "trash")) counts.trash += 1;
      if (matchesFolder(th, "all")) counts.all += 1;
    }
    return counts;
  });

  const stateCounts = useComputed$(() => {
    const folder = activeFolder.value;
    const base = threads.value.filter((th) => matchesFolder(th, folder));
    const counts: Record<StateFilterKey, number> = {
      all: base.length,
      unread: 0,
      needs_reply: 0,
      awaiting: 0,
      done: 0,
      snoozed: 0,
      held: 0,
      scheduled: 0,
    };
    for (const th of base) {
      if (th.is_unread) counts.unread += 1;
      if (th.state === "needs_reply") counts.needs_reply += 1;
      if (th.state === "awaiting") counts.awaiting += 1;
      if (th.state === "done") counts.done += 1;
      if (th.state === "snoozed") counts.snoozed += 1;
      if (th.latest_screen_status === "suspicious" || th.latest_screen_status === "blocked") counts.held += 1;
      if (th.latest_send_status === "scheduled") counts.scheduled += 1;
    }
    return counts;
  });

  const filteredThreads = useComputed$(() => {
    const q = searchQuery.value.trim().toLowerCase();
    const contact = selectedContactObj.value;
    const folder = activeFolder.value;
    const st = activeState.value;

    return threads.value.filter((th) => {
      if (!matchesFolder(th, folder)) return false;
      if (!matchesStateFilter(th, st)) return false;

      if (contact) {
        const emailMatch =
          (th.sender_email && th.sender_email.toLowerCase() === contact.email) ||
          (th.participant_emails ?? []).some((p) => p.toLowerCase() === contact.email);
        const crmMatch =
          Boolean(contact.crmContactId) &&
          (th.crm_contact_id === contact.crmContactId || th.linked_entity_id === contact.crmContactId);
        if (!emailMatch && !crmMatch) return false;
      }

      if (q) {
        const haystack = [
          th.subject,
          th.sender_name,
          th.sender_email,
          th.crm_contact_name,
          th.latest_snippet,
          th.agent_summary,
          ...(th.participant_emails ?? []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  });

  // ── Handlers ──────────────────────────────────────────────────────────────

  const syncSelectedMailbox = $(async (mbIdOverride?: string) => {
    const targetId = mbIdOverride ?? selectedMailboxId.value;
    if (!targetId) return;
    syncingMailbox.value = true;
    error.value = null;
    try {
      if (targetId === "__all__") {
        for (const mb of mailboxes.value) {
          await safeInvoke<number>("inbox_sync_mailbox", { mailboxId: mb.id }, 0, 15000);
        }
      } else {
        await safeInvoke<number>("inbox_sync_mailbox", { mailboxId: targetId }, 0, 15000);
      }

      const [refreshed, contactsRows] = await Promise.all([
        safeInvoke<InboxThread[]>(
          "inbox_list_threads",
          { mailboxId: targetId === "__all__" ? null : targetId, stateFilter: null, limit: 150, offset: 0 },
          [],
          2500
        ),
        safeInvoke<ContactRow[]>("list_contacts", { opts: { limit: 250 } }, [], 2000),
      ]);
      const list = refreshed ?? [];
      inboxSessionCache.threads.set(targetId, list);
      if (selectedMailboxId.value === targetId) {
        threads.value = list;
      }
      if (Array.isArray(contactsRows)) {
        inboxSessionCache.contacts = contactsRows;
        crmContacts.value = contactsRows;
      }
    } catch (e: any) {
      error.value = e?.message ?? "Failed to sync mailbox";
    } finally {
      syncingMailbox.value = false;
    }
  });

  const refreshThreadsList = $(async () => {
    const mbKey = selectedMailboxId.value;
    inboxSessionCache.threads.clear();
    try {
      const list = await invoke<InboxThread[]>(
        "inbox_list_threads",
        { mailboxId: mbKey === "__all__" ? null : mbKey, stateFilter: null, limit: 150, offset: 0 },
      );
      if (Array.isArray(list)) {
        inboxSessionCache.threads.set(mbKey, list);
        if (selectedMailboxId.value === mbKey) {
          threads.value = list;
        }
      }
    } catch {
      // keep current threads on transient list refresh error
    }
  });

  const handleSelectMailbox = $((id: string) => {
    selectedMailboxId.value = id;
    selectedThreadId.value = null;
    selectedThread.value = null;
    selectedContactKey.value = null;
    showRules.value = false;
  });

  const handleSelectThread = $((threadId: string) => {
    if (Date.now() < suppressClickUntil.value) return;
    selectedThreadId.value = threadId;
    const th = threads.value.find((t) => t.id === threadId) ?? null;
    selectedThread.value = th;
    showRules.value = false;
    showThread.value = true;
  });

  const handleReply = $(async (payload: {
    text: string;
    html: string;
    mode: "send" | "draft" | "schedule";
    sendAfter?: number;
    attachments?: { filename: string; url: string; content_type?: string; size_bytes?: number }[];
  }) => {
    const mbId = selectedThread.value?.mailbox_id || (selectedMailboxId.value !== "__all__" ? selectedMailboxId.value : mailboxes.value[0]?.id);
    if (!selectedThreadId.value || !mbId) return;
    try {
      const rawSubj = (selectedThread.value?.subject ?? "").trim();
      const replySubject = rawSubj
        ? /^re:/i.test(rawSubj)
          ? rawSubj
          : `Re: ${rawSubj}`
        : "Re:";
      const latestInbound = [...messages.value].reverse().find((m) => m.direction === "in");
      const latestWithMid = [...messages.value]
        .reverse()
        .find((m) => Boolean(m.message_id_header && m.message_id_header.trim()));
      const fallbackOut = [...messages.value].reverse().find((m) => m.direction === "out");
      let replyToAddrs = selectedThread.value?.sender_email
        ? JSON.stringify([selectedThread.value.sender_email])
        : "[]";
      if (latestInbound?.from_addr) {
        replyToAddrs = JSON.stringify([latestInbound.from_addr]);
      } else if (fallbackOut?.to_addrs) {
        replyToAddrs = fallbackOut.to_addrs;
      }

      const draft = await invoke<InboxMessage>(
        "inbox_save_draft",
        {
          data: {
            thread_id: selectedThreadId.value,
            mailbox_id: mbId,
            subject: replySubject,
            in_reply_to: latestWithMid?.message_id_header ?? null,
            to_addrs: replyToAddrs,
            body_text: payload.text,
            body_html: payload.html || null,
            attachments: payload.attachments ?? null,
          },
        },
      );
      if (draft) {
        let finalMsg = draft;
        if (payload.mode === "schedule" && payload.sendAfter) {
          const sched = await invoke<InboxMessage>(
            "inbox_schedule_send",
            { messageId: draft.id, sendAfter: payload.sendAfter },
          );
          if (sched) finalMsg = sched;
        } else if (payload.mode === "send") {
          const sent = await invoke<InboxMessage>("inbox_send", { draftId: draft.id });
          if (sent) finalMsg = sent;
        }
        messages.value = [...messages.value, finalMsg];
        await refreshThreadsList();
      }
    } catch (e: any) {
      const msg = typeof e === "string" ? e : (e?.message ?? "Failed to send reply");
      error.value = msg;
      throw new Error(msg);
    }
  });

  const handleStateChange = $(async (state: string) => {
    if (!selectedThreadId.value) return;
    try {
      const updated = await safeInvoke<InboxThread>(
        "inbox_update_thread",
        { threadId: selectedThreadId.value, data: { state } },
        null as any,
        1500
      );
      if (updated) {
        const list = threads.value.map((t) => (t.id === updated.id ? updated : t));
        threads.value = list;
        inboxSessionCache.threads.set(selectedMailboxId.value, list);
        selectedThread.value = updated;
      }
    } catch (e: any) {
      error.value = e?.message ?? "Failed to update thread";
    }
  });

  const handleDropOnTarget = $(async (threadId: string, target: DropTarget) => {
    const th = threads.value.find((t) => t.id === threadId);
    if (!th) return;

    const prevThreads = threads.value;

    if (target.kind === "category") {
      const targetCategory = target.value as Exclude<CategoryTabKey, "all">;
      const cfg = CATEGORY_LABEL_MAP[targetCategory];
      if (!cfg) return;
      const nextLabels = replaceCategoryLabel(th.labels_json, cfg.label);

      const updatedList = threads.value.map((t) =>
        t.id === threadId ? { ...t, category: targetCategory as any, labels_json: nextLabels } : t
      );
      threads.value = updatedList;
      inboxSessionCache.threads.set(selectedMailboxId.value, updatedList);
      if (selectedThread.value?.id === threadId) {
        selectedThread.value = { ...selectedThread.value, category: targetCategory as any, labels_json: nextLabels };
      }

      try {
        const saved = await safeInvoke<InboxThread>(
          "inbox_update_thread",
          { threadId, data: { category: targetCategory, labels_json: nextLabels } },
          null as any,
          2000
        );
        if (saved) {
          const syncedList = threads.value.map((t) => (t.id === saved.id ? saved : t));
          threads.value = syncedList;
          inboxSessionCache.threads.set(selectedMailboxId.value, syncedList);
        }
        if (th.sender_email) {
          movePrompt.value = {
            threadId,
            senderEmail: th.sender_email.toLowerCase(),
            targetKind: "category",
            targetValue: targetCategory,
            targetLabel: cfg.title,
          };
        }
      } catch (e: any) {
        threads.value = prevThreads;
        inboxSessionCache.threads.set(selectedMailboxId.value, prevThreads);
        error.value = e?.message ?? "Failed to move conversation";
      }
      return;
    }

    if (target.kind === "folder") {
      const folderVal = target.value as "inbox" | "spam" | "trash";
      if (folderVal !== "inbox" && folderVal !== "spam" && folderVal !== "trash") return;
      const nextLabels = setFolderLabels(th.labels_json, folderVal);
      const updatedList = threads.value.map((t) =>
        t.id === threadId ? { ...t, labels_json: nextLabels } : t
      );
      threads.value = updatedList;
      inboxSessionCache.threads.set(selectedMailboxId.value, updatedList);
      if (selectedThread.value?.id === threadId) {
        selectedThread.value = { ...selectedThread.value, labels_json: nextLabels };
      }

      try {
        const saved = await safeInvoke<InboxThread>(
          "inbox_update_thread",
          { threadId, data: { labels_json: nextLabels } },
          null as any,
          2000
        );
        if (saved) {
          const syncedList = threads.value.map((t) => (t.id === saved.id ? saved : t));
          threads.value = syncedList;
          inboxSessionCache.threads.set(selectedMailboxId.value, syncedList);
        }
        if (th.sender_email && (folderVal === "spam" || folderVal === "trash")) {
          movePrompt.value = {
            threadId,
            senderEmail: th.sender_email.toLowerCase(),
            targetKind: "folder",
            targetValue: folderVal,
            targetLabel: folderVal === "spam" ? "Spam / Junk" : "Trash",
          };
        }
      } catch (e: any) {
        threads.value = prevThreads;
        inboxSessionCache.threads.set(selectedMailboxId.value, prevThreads);
        error.value = e?.message ?? "Failed to move conversation";
      }
      return;
    }

    if (target.kind === "state") {
      const stateVal = target.value;
      const patch =
        stateVal === "unread"
          ? { is_unread: 1 }
          : { state: stateVal };

      const updatedList = threads.value.map((t) =>
        t.id === threadId
          ? stateVal === "unread"
            ? { ...t, is_unread: 1 }
            : { ...t, state: stateVal as any }
          : t
      );
      threads.value = updatedList;
      inboxSessionCache.threads.set(selectedMailboxId.value, updatedList);
      if (selectedThread.value?.id === threadId) {
        selectedThread.value =
          stateVal === "unread"
            ? { ...selectedThread.value, is_unread: 1 }
            : { ...selectedThread.value, state: stateVal as any };
      }

      try {
        const saved = await safeInvoke<InboxThread>(
          "inbox_update_thread",
          { threadId, data: patch },
          null as any,
          2000
        );
        if (saved) {
          const syncedList = threads.value.map((t) => (t.id === saved.id ? saved : t));
          threads.value = syncedList;
          inboxSessionCache.threads.set(selectedMailboxId.value, syncedList);
        }
      } catch (e: any) {
        threads.value = prevThreads;
        inboxSessionCache.threads.set(selectedMailboxId.value, prevThreads);
        error.value = e?.message ?? "Failed to update conversation state";
      }
    }
  });

  const handleStartDrag = $((payload: { threadId: string; label: string; x: number; y: number }) => {
    dragState.value = {
      threadId: payload.threadId,
      label: payload.label,
      startX: payload.x,
      startY: payload.y,
      x: payload.x,
      y: payload.y,
      active: false,
    };
    dropTarget.value = null;
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    const onPointerMove = (e: PointerEvent) => {
      const cur = dragState.value;
      if (!cur) return;
      const dx = e.clientX - cur.startX;
      const dy = e.clientY - cur.startY;
      if (!cur.active && dx * dx + dy * dy < 36) return;

      dragState.value = { ...cur, x: e.clientX, y: e.clientY, active: true };

      const els = document.elementsFromPoint(e.clientX, e.clientY);
      let found: DropTarget | null = null;
      for (const el of els) {
        if (!(el instanceof HTMLElement)) continue;
        const targetEl = el.closest("[data-drop-kind][data-drop-value]") as HTMLElement | null;
        if (targetEl) {
          const kind = targetEl.dataset.dropKind as DropTarget["kind"] | undefined;
          const value = targetEl.dataset.dropValue;
          if (kind && value) {
            found = { kind, value };
            break;
          }
        }
      }
      dropTarget.value = found;
    };

    const onPointerUp = () => {
      const cur = dragState.value;
      const target = dropTarget.value;
      dragState.value = null;
      dropTarget.value = null;
      if (!cur || !cur.active) return;
      suppressClickUntil.value = Date.now() + 250;
      if (target) {
        void handleDropOnTarget(cur.threadId, target);
      }
    };

    const onCancel = () => {
      dragState.value = null;
      dropTarget.value = null;
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("blur", onCancel);
    cleanup(() => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("blur", onCancel);
    });
  });

  const handleSaveSenderRule = $(async (promptData: MoveCategoryPrompt) => {
    try {
      const mailboxScope = selectedMailboxId.value === "__all__" ? null : selectedMailboxId.value;

      if (promptData.targetKind === "category") {
        const targetCategory = promptData.targetValue as Exclude<CategoryTabKey, "all">;
        const cfg = CATEGORY_LABEL_MAP[targetCategory];
        const createdRule = await safeInvoke<InboxRule>(
          "inbox_create_rule",
          {
            data: {
              mailboxId: mailboxScope,
              name: `Category: ${promptData.senderEmail} → ${cfg.title}`,
              prompt: `Always categorize emails from ${promptData.senderEmail} as ${targetCategory}`,
              actionsJson: JSON.stringify({
                type: "sender_category",
                sender_email: promptData.senderEmail,
                category: targetCategory,
                label: cfg.label,
              }),
            },
          },
          null as any,
          2000
        );
        if (createdRule) {
          rules.value = [...rules.value, createdRule];
          inboxSessionCache.rules = rules.value;
        }

        const sameSender = threads.value.filter(
          (t) =>
            t.id !== promptData.threadId &&
            (t.sender_email || "").toLowerCase() === promptData.senderEmail
        );
        for (const t of sameSender) {
          const nextLabels = replaceCategoryLabel(t.labels_json, cfg.label);
          await safeInvoke<InboxThread>(
            "inbox_update_thread",
            { threadId: t.id, data: { category: targetCategory, labels_json: nextLabels } },
            null as any,
            1500
          );
        }
        if (sameSender.length > 0) {
          const nextList = threads.value.map((t) =>
            (t.sender_email || "").toLowerCase() === promptData.senderEmail
              ? { ...t, category: targetCategory as any, labels_json: replaceCategoryLabel(t.labels_json, cfg.label) }
              : t
          );
          threads.value = nextList;
          inboxSessionCache.threads.set(selectedMailboxId.value, nextList);
        }
      } else if (promptData.targetKind === "folder") {
        const folderVal = promptData.targetValue as "spam" | "trash";
        if (folderVal === "spam") {
          await safeInvoke(
            "inbox_add_address_rule",
            {
              data: {
                mailbox_id: mailboxScope,
                pattern: promptData.senderEmail,
                direction: "in",
                action: "block",
                reason: "Always move to Spam via drag & drop",
                source: "manual",
              },
            },
            null as any,
            2000
          );
        } else {
          const createdRule = await safeInvoke<InboxRule>(
            "inbox_create_rule",
            {
              data: {
                mailboxId: mailboxScope,
                name: `Folder: ${promptData.senderEmail} → ${promptData.targetLabel}`,
                prompt: `Always move emails from ${promptData.senderEmail} to ${promptData.targetLabel}`,
                actionsJson: JSON.stringify({
                  type: "sender_folder",
                  sender_email: promptData.senderEmail,
                  folder: folderVal,
                  label: "TRASH",
                }),
              },
            },
            null as any,
            2000
          );
          if (createdRule) {
            rules.value = [...rules.value, createdRule];
            inboxSessionCache.rules = rules.value;
          }
        }

        const sameSender = threads.value.filter(
          (t) =>
            t.id !== promptData.threadId &&
            (t.sender_email || "").toLowerCase() === promptData.senderEmail
        );
        for (const t of sameSender) {
          const nextLabels = setFolderLabels(t.labels_json, folderVal);
          await safeInvoke<InboxThread>(
            "inbox_update_thread",
            { threadId: t.id, data: { labels_json: nextLabels } },
            null as any,
            1500
          );
        }
        if (sameSender.length > 0) {
          const nextList = threads.value.map((t) =>
            (t.sender_email || "").toLowerCase() === promptData.senderEmail
              ? { ...t, labels_json: setFolderLabels(t.labels_json, folderVal) }
              : t
          );
          threads.value = nextList;
          inboxSessionCache.threads.set(selectedMailboxId.value, nextList);
        }
      }
    } catch (e: any) {
      error.value = e?.message ?? "Failed to save sender rule";
    } finally {
      movePrompt.value = null;
    }
  });

  const handleOpenOrCreateCrmContact = $(async (c: SidebarContact) => {
    if (c.crmContactId) {
      window.sessionStorage.setItem("__bk_view_contact_id", c.crmContactId);
      window.sessionStorage.setItem("__bk_last_view_contact_id", c.crmContactId);
      nav(`/dashboard/crm/default/?id=${encodeURIComponent(c.crmContactId)}`);
      return;
    }
    if (creatingCrmForKey.value === c.key) return;
    creatingCrmForKey.value = c.key;
    try {
      const cleanName = (c.name || "").trim();
      const parts = cleanName && !cleanName.includes("@") ? cleanName.split(/\s+/) : [];
      const firstName =
        parts[0] ||
        (c.email ? c.email.split("@")[0] : "") ||
        "Contact";
      const lastName = parts.length > 1 ? parts.slice(1).join(" ") : null;

      const created = await safeInvoke<ContactRow>(
        "create_contact",
        {
          data: {
            first_name: firstName,
            last_name: lastName,
            email: c.email || null,
            avatar_url: c.avatarUrl || null,
            source: "inbox",
          },
        },
        null as any,
        3000
      );
      if (!created?.id) {
        error.value = "Failed to add contact to CRM";
        return;
      }

      // Link matching threads in DB
      const matchingThreads = threads.value.filter(
        (th) =>
          !th.linked_entity_id &&
          ((th.sender_email && th.sender_email.toLowerCase() === c.email) ||
            (th.participant_emails ?? []).some((p) => p.toLowerCase() === c.email))
      );
      for (const th of matchingThreads) {
        await safeInvoke<void>(
          "inbox_link_entity",
          { threadId: th.id, entityType: "contact", entityId: created.id },
          undefined,
          1500
        );
      }

      crmContacts.value = [created, ...crmContacts.value];
      inboxSessionCache.contacts = crmContacts.value;
      threads.value = threads.value.map((th) =>
        (th.sender_email && th.sender_email.toLowerCase() === c.email) ||
        (th.participant_emails ?? []).some((p) => p.toLowerCase() === c.email)
          ? {
              ...th,
              crm_contact_id: created.id,
              crm_contact_name: `${created.first_name} ${created.last_name || ""}`.trim(),
              linked_entity_type: "contact",
              linked_entity_id: created.id,
            }
          : th
      );
      inboxSessionCache.threads.set(selectedMailboxId.value, threads.value);

      window.sessionStorage.setItem("__bk_view_contact_id", created.id);
      window.sessionStorage.setItem("__bk_last_view_contact_id", created.id);
      nav(`/dashboard/crm/default/?id=${encodeURIComponent(created.id)}`);
    } catch (e: any) {
      error.value = e?.message ?? "Failed to create CRM contact";
    } finally {
      creatingCrmForKey.value = null;
    }
  });

  const handleComposeSend = $(async (data: {
    mailboxId: string;
    to: string;
    cc?: string;
    subject: string;
    body: string;
    bodyHtml?: string;
    draftId?: string;
    threadId?: string;
    mode?: "send" | "draft" | "schedule";
    sendAfter?: number;
    attachments?: DraftAttachment[];
  }) => {
    error.value = null;
    try {
      const toList = (data.to || "")
        .split(/[,;]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const ccList = (data.cc || "")
        .split(/[,;]/)
        .map((s) => s.trim())
        .filter(Boolean);
      const draftPayload = {
        thread_id: data.threadId ?? null,
        mailbox_id: data.mailboxId,
        subject: data.subject,
        to_addrs: JSON.stringify(toList),
        cc_addrs: ccList.length > 0 ? JSON.stringify(ccList) : null,
        body_text: data.body,
        body_html: data.bodyHtml || null,
        attachments: data.attachments ?? null,
      };
      const draft = data.draftId
        ? await invoke<InboxMessage>("inbox_update_draft", {
            draftId: data.draftId,
            data: draftPayload,
          })
        : await invoke<InboxMessage>("inbox_save_draft", {
            data: draftPayload,
          });
      if (!draft?.id) {
        throw new Error("Draft could not be saved.");
      }
      if (data.mode === "schedule" && data.sendAfter) {
        await invoke<InboxMessage>(
          "inbox_schedule_send",
          { messageId: draft.id, sendAfter: data.sendAfter },
        );
      } else if (data.mode !== "draft") {
        await invoke<InboxMessage>("inbox_send", { draftId: draft.id });
      }
      const tid = data.threadId || draft.thread_id || selectedThreadId.value;
      if (tid && tid === selectedThreadId.value) {
        const refreshedMsgs = await invoke<InboxMessage[]>(
          "inbox_list_messages",
          { threadId: tid },
        );
        messages.value = refreshedMsgs;
      }
      showCompose.value = false;
      composeDraftId.value = undefined;
      composeDraftMailboxId.value = undefined;
      composeInitialCc.value = undefined;
      composeInitialAttachments.value = undefined;
      await refreshThreadsList();
    } catch (e: any) {
      const msg = typeof e === "string" ? e : (e?.message ?? "Failed to process email");
      error.value = msg;
      throw new Error(msg);
    }
  });

  const handleEditDraft = $(async (draft: InboxMessage) => {
    const parseAddrs = (raw?: string | null): string => {
      if (!raw) return "";
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.map((x) => String(x).trim()).filter(Boolean).join(", ");
        }
      } catch {
        // fallback raw string
      }
      return raw.trim();
    };
    let existingAtts: DraftAttachment[] = [];
    if (draft.thread_id) {
      try {
        const allAtts = await inboxListThreadAttachments(draft.thread_id);
        existingAtts = allAtts
          .filter((a) => a.message_id === draft.id && Boolean(a.r2_key))
          .map((a) => ({
            id: a.id,
            filename: a.filename,
            url: String(a.r2_key),
            content_type: a.content_type,
            size_bytes: a.size_bytes,
          }));
      } catch {
        existingAtts = [];
      }
    }
    const plainHtml = draft.body_text
      ? draft.body_text
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .split(/\n{2,}/)
          .map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`)
          .join("")
      : "";
    composeDraftId.value = draft.id;
    composeDraftMailboxId.value = draft.mailbox_id || undefined;
    composeReplyThreadId.value = draft.thread_id ?? undefined;
    composeReplyTo.value = parseAddrs(draft.to_addrs);
    composeInitialCc.value = parseAddrs(draft.cc_addrs) || undefined;
    composeReplySubject.value = draft.subject ?? selectedThread.value?.subject ?? "";
    composeInitialHtml.value = draft.body_html || plainHtml || "";
    composeInitialAttachments.value = existingAtts;
    showCompose.value = true;
  });

  const handleSendDraft = $(async (draft: InboxMessage) => {
    await invoke<InboxMessage>("inbox_send", { draftId: draft.id });
    if (selectedThreadId.value) {
      const refreshed = await invoke<InboxMessage[]>(
        "inbox_list_messages",
        { threadId: selectedThreadId.value },
      );
      messages.value = refreshed;
    }
    await refreshThreadsList();
    await refreshReviewCount();
  });

  const loadRules = $(async () => {
    if (inboxSessionCache.rules) { rules.value = inboxSessionCache.rules; return; }
    loadingRules.value = true;
    try {
      const result = await safeInvoke<InboxRule[]>(
        "inbox_list_rules",
        { mailboxId: selectedMailboxId.value === "__all__" ? null : selectedMailboxId.value },
        [],
        1500
      );
      inboxSessionCache.rules = result ?? [];
      rules.value = inboxSessionCache.rules;
    } catch (e: any) {
      error.value = e?.message ?? "Failed to load rules";
    } finally {
      loadingRules.value = false;
    }
  });

  const handleRuleToggle = $(async (ruleId: string, enabled: boolean) => {
    try {
      const updated = await safeInvoke<InboxRule>(
        "inbox_update_rule",
        { ruleId, data: { isEnabled: enabled ? 1 : 0 } },
        null as any,
        1500
      );
      if (updated) {
        const list = rules.value.map((r) => (r.id === updated.id ? updated : r));
        rules.value = list;
        inboxSessionCache.rules = list;
      }
    } catch (e: any) {
      error.value = e?.message ?? "Failed to toggle rule";
    }
  });

  const handleRuleDelete = $(async (ruleId: string) => {
    try {
      await safeInvoke<void>("inbox_delete_rule", { ruleId }, undefined, 1500);
      const list = rules.value.filter((r) => r.id !== ruleId);
      rules.value = list;
      inboxSessionCache.rules = list;
    } catch (e: any) {
      error.value = e?.message ?? "Failed to delete rule";
    }
  });

  const handleRuleAdd = $(async (data: {
    name: string;
    prompt: string;
    actionsJson: string;
  }) => {
    try {
      const created = await safeInvoke<InboxRule>(
        "inbox_create_rule",
        {
          data: {
            mailboxId: selectedMailboxId.value === "__all__" ? null : selectedMailboxId.value,
            name: data.name || null,
            prompt: data.prompt,
            actionsJson: data.actionsJson,
          },
        },
        null as any,
        1500
      );
      if (created) {
        const list = [...rules.value, created];
        rules.value = list;
        inboxSessionCache.rules = list;
      }
    } catch (e: any) {
      error.value = e?.message ?? "Failed to add rule";
    }
  });

  const composeDefaultMailboxId =
    selectedMailboxId.value !== "__all__"
      ? selectedMailboxId.value
      : mailboxes.value[0]?.id;

  // ── Render ────────────────────────────────────────────────────────────────

  const mailboxOptions: InboxSelectOption[] = [
    { value: "__all__", label: `All Mailboxes (${mailboxes.value.length})`, icon: "mailbox" },
    ...mailboxes.value.map((mb) => ({
      value: mb.id,
      label: `${mb.address} (${mb.kind})`,
      shortLabel: mb.address,
      icon: "mail" as const,
    })),
  ];

  const folderOptions: InboxSelectOption[] = [
    { value: "inbox", label: "Inbox", icon: "inbox" },
    { value: "sent", label: "Sent", icon: "send" },
    { value: "drafts", label: "Drafts", icon: "file" },
    { value: "spam", label: "Spam / Junk", icon: "spam" },
    { value: "trash", label: "Trash", icon: "trash" },
    { value: "all", label: "All Mail", icon: "mail" },
  ];

  const stateOptions: InboxSelectOption[] = STATE_SIDEBAR_ITEMS.map((st) => ({
    value: st.key,
    label: st.label,
    dotColor: st.dotColor,
    icon: st.dotColor ? undefined : "sliders",
  }));

  return (
    <div class="inbox-page" data-dragging={dragState.value?.active ? "true" : "false"}>
      {/* Top bar — zero outer padding */}
      <div class="inbox-topbar">
        <div class="topbar-left">
          <div class="mailbox-select-slot">
            <InboxSelectPopover
              fullWidth
              value={selectedMailboxId.value}
              options={mailboxOptions}
              ariaLabel="Select mailbox"
              onChange$={handleSelectMailbox}
            />
          </div>

          <div class="search-wrap">
            <LuSearch class="search-icon" stroke-width="1" />
            <input
              type="text"
              class="search-input"
              placeholder="Search emails by sender, email, or subject…"
              value={searchQuery.value}
              onInput$={(_, el) => { searchQuery.value = el.value; }}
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

          <div class="mobile-secondary-row mobile-only">
            <div class="mobile-secondary-slot">
              <InboxSelectPopover
                fullWidth
                value={activeFolder.value}
                options={folderOptions}
                ariaLabel="Select folder"
                onChange$={(val) => {
                  activeFolder.value = val as FolderKey;
                  activeState.value = "all";
                }}
              />
            </div>

            <div class="mobile-secondary-slot">
              <InboxSelectPopover
                fullWidth
                align="right"
                value={activeState.value}
                options={stateOptions}
                ariaLabel="Select state"
                onChange$={(val) => { activeState.value = val as StateFilterKey; }}
              />
            </div>

            <button
              type="button"
              class="btn-icon-mobile mobile-only"
              data-active={mobileContactsOpen.value ? "true" : "false"}
              title="Contacts"
              aria-label="Toggle contacts"
              onClick$={() => { mobileContactsOpen.value = !mobileContactsOpen.value; }}
            >
              <LuUsers style="width:0.95rem;height:0.95rem;" stroke-width="1.25" />
            </button>
          </div>
        </div>

        <div class="topbar-actions">
          {mailboxes.value.length > 0 && (
            <button
              type="button"
              class="btn-action"
              disabled={syncingMailbox.value}
              onClick$={() => syncSelectedMailbox()}
            >
              <LuRefreshCw style="width:0.85rem;height:0.85rem;" class={syncingMailbox.value ? "spin" : ""} stroke-width="1" />
              {syncingMailbox.value ? "Syncing…" : "Sync"}
            </button>
          )}
          <button
            type="button"
            class="btn-action hide-on-mobile"
            onClick$={() => nav("/dashboard/inbox/review/")}
          >
            <LuSparkles style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
            Review
            {pendingReviewCount.value > 0 && (
              <span
                style="margin-left:0.2rem;padding:0.05rem 0.4rem;border-radius:999px;background:var(--accent);color:var(--button-primary-text);font-size:0.7rem;font-weight:600;line-height:1.3;"
              >
                {pendingReviewCount.value}
              </span>
            )}
          </button>
          <button
            type="button"
            class="btn-action hide-on-mobile"
            onClick$={async () => {
              showRules.value = true;
              await loadRules();
            }}
          >
            <LuSlidersHorizontal style="width:0.85rem;height:0.85rem;" stroke-width="1" />
            Rules
          </button>
          <button
            type="button"
            class="btn-action hide-on-mobile"
            onClick$={() => { showWizard.value = true; }}
          >
            <LuPlus style="width:0.85rem;height:0.85rem;" stroke-width="1" />
            Mailbox
          </button>
          <button
            type="button"
            class="btn-action"
            onClick$={() => {
              composeDraftId.value = undefined;
              composeDraftMailboxId.value = undefined;
              composeReplyTo.value = undefined;
              composeInitialCc.value = undefined;
              composeReplySubject.value = undefined;
              composeReplyThreadId.value = undefined;
              composeInitialHtml.value = undefined;
              composeInitialAttachments.value = undefined;
              showCompose.value = true;
            }}
          >
            <LuSend style="width:0.8rem;height:0.8rem;" stroke-width="1.25" />
            Compose
          </button>
        </div>
      </div>

      {/* Error banner */}
      {error.value && (
        <div class="error-banner">
          <span>{error.value}</span>
          <button
            type="button"
            style="cursor:pointer;background:none;border:none;color:inherit;font-size:0.8rem;text-decoration:underline;"
            onClick$={() => { error.value = null; }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Body */}
      <div class="inbox-body">
        {/* Left Folders Sidebar */}
        <aside class="folders-sidebar">
          <button
            type="button"
            class="folder-btn"
            data-active={activeFolder.value === "inbox" ? "true" : "false"}
            data-drop-kind="folder"
            data-drop-value="inbox"
            data-drop-hover={dropTarget.value?.kind === "folder" && dropTarget.value?.value === "inbox" ? "true" : "false"}
            onClick$={() => { activeFolder.value = "inbox"; activeState.value = "all"; }}
          >
            <span class="folder-left">
              <LuInbox style="width:0.9rem;height:0.9rem;" stroke-width="1.25" />
              <span class="folder-label">Inbox</span>
            </span>
            {folderCounts.value.inbox > 0 && <span class="folder-count">{folderCounts.value.inbox}</span>}
          </button>

          <button
            type="button"
            class="folder-btn"
            data-active={activeFolder.value === "sent" ? "true" : "false"}
            onClick$={() => { activeFolder.value = "sent"; activeState.value = "all"; }}
          >
            <span class="folder-left">
              <LuSend style="width:0.9rem;height:0.9rem;" stroke-width="1.25" />
              <span class="folder-label">Sent</span>
            </span>
            {folderCounts.value.sent > 0 && <span class="folder-count">{folderCounts.value.sent}</span>}
          </button>

          <button
            type="button"
            class="folder-btn"
            data-active={activeFolder.value === "drafts" ? "true" : "false"}
            onClick$={() => { activeFolder.value = "drafts"; activeState.value = "all"; }}
          >
            <span class="folder-left">
              <LuFileText style="width:0.9rem;height:0.9rem;" stroke-width="1.25" />
              <span class="folder-label">Drafts</span>
            </span>
            {folderCounts.value.drafts > 0 && <span class="folder-count">{folderCounts.value.drafts}</span>}
          </button>

          <button
            type="button"
            class="folder-btn"
            data-active={activeFolder.value === "spam" ? "true" : "false"}
            data-drop-kind="folder"
            data-drop-value="spam"
            data-drop-hover={dropTarget.value?.kind === "folder" && dropTarget.value?.value === "spam" ? "true" : "false"}
            onClick$={() => { activeFolder.value = "spam"; activeState.value = "all"; }}
          >
            <span class="folder-left">
              <LuAlertOctagon style="width:0.9rem;height:0.9rem;" stroke-width="1.25" />
              <span class="folder-label">Spam / Junk</span>
            </span>
            {folderCounts.value.spam > 0 && <span class="folder-count">{folderCounts.value.spam}</span>}
          </button>

          <button
            type="button"
            class="folder-btn"
            data-active={activeFolder.value === "trash" ? "true" : "false"}
            data-drop-kind="folder"
            data-drop-value="trash"
            data-drop-hover={dropTarget.value?.kind === "folder" && dropTarget.value?.value === "trash" ? "true" : "false"}
            onClick$={() => { activeFolder.value = "trash"; activeState.value = "all"; }}
          >
            <span class="folder-left">
              <LuTrash2 style="width:0.9rem;height:0.9rem;" stroke-width="1.25" />
              <span class="folder-label">Trash</span>
            </span>
            {folderCounts.value.trash > 0 && <span class="folder-count">{folderCounts.value.trash}</span>}
          </button>

          <button
            type="button"
            class="folder-btn"
            data-active={activeFolder.value === "all" ? "true" : "false"}
            onClick$={() => { activeFolder.value = "all"; activeState.value = "all"; }}
          >
            <span class="folder-left">
              <LuMail style="width:0.9rem;height:0.9rem;" stroke-width="1.25" />
              <span class="folder-label">All Mail</span>
            </span>
            {folderCounts.value.all > 0 && <span class="folder-count">{folderCounts.value.all}</span>}
          </button>

          <div class="sidebar-section-label">States</div>

          {STATE_SIDEBAR_ITEMS.map((st) => {
            const count = stateCounts.value[st.key];
            const isDroppableState =
              st.key === "unread" ||
              st.key === "needs_reply" ||
              st.key === "awaiting" ||
              st.key === "done" ||
              st.key === "snoozed";
            return (
              <button
                key={st.key}
                type="button"
                class="folder-btn"
                data-active={activeState.value === st.key ? "true" : "false"}
                data-drop-kind={isDroppableState ? "state" : undefined}
                data-drop-value={isDroppableState ? st.key : undefined}
                data-drop-hover={
                  isDroppableState && dropTarget.value?.kind === "state" && dropTarget.value?.value === st.key
                    ? "true"
                    : "false"
                }
                onClick$={() => {
                  activeState.value = activeState.value === st.key && st.key !== "all" ? "all" : st.key;
                }}
              >
                <span class="folder-left">
                  {st.dotColor && (
                    <span class="state-dot" style={{ background: st.dotColor }} />
                  )}
                  <span class="folder-label">{st.label}</span>
                </span>
                {count > 0 && <span class="folder-count">{count}</span>}
              </button>
            );
          })}
        </aside>

        {/* Main email threads area */}
        <div class="inbox-main">
          {mailboxes.value.length === 0 && !loading.value ? (
            <div class="no-mailbox">
              <h2>No mailboxes connected</h2>
              <span>Add a Gmail, Outlook, or hosted mailbox to get started.</span>
            </div>
          ) : (
            <ThreadList
              threads={filteredThreads.value}
              selectedId={selectedThreadId.value}
              loading={loading.value}
              showCategories={(activeFolder.value === "inbox" || activeFolder.value === "all") && activeState.value === "all"}
              draggingThreadId={dragState.value?.active ? dragState.value.threadId : null}
              dropTarget={dropTarget.value}
              activeContact={
                selectedContactObj.value
                  ? { name: selectedContactObj.value.name, email: selectedContactObj.value.email }
                  : null
              }
              movePrompt={movePrompt.value}
              onClearContact$={$(() => { selectedContactKey.value = null; })}
              onSelect$={handleSelectThread}
              onStartDrag$={handleStartDrag}
              onSaveSenderRule$={handleSaveSenderRule}
              onDismissMovePrompt$={$(() => { movePrompt.value = null; })}
              onArchive$={$(async (threadId: string) => {
                const target = threads.value.find((t) => t.id === threadId);
                if (!target) return;
                const nextLabels = JSON.stringify(
                  parseThreadLabels(target.labels_json).filter((l) => l !== "INBOX")
                );
                try {
                  await invoke("inbox_update_thread", {
                    threadId,
                    data: { state: "done", labelsJson: nextLabels },
                  });
                  const nextList = threads.value.map((t) =>
                    t.id === threadId ? { ...t, state: "done" as const, labels_json: nextLabels } : t
                  );
                  threads.value = nextList;
                  inboxSessionCache.threads.set(selectedMailboxId.value, nextList);
                  if (selectedThreadId.value === threadId) {
                    selectedThreadId.value = null;
                    selectedThread.value = null;
                  }
                } catch (e: any) {
                  error.value = typeof e === "string" ? e : (e?.message ?? "Failed to archive email");
                }
              })}
              onDelete$={$(async (threadId: string) => {
                const target = threads.value.find((t) => t.id === threadId);
                if (!target) return;
                const nextLabels = setFolderLabels(target.labels_json, "trash");
                try {
                  await invoke("inbox_update_thread", {
                    threadId,
                    data: { labelsJson: nextLabels },
                  });
                  const nextList = threads.value.map((t) =>
                    t.id === threadId ? { ...t, labels_json: nextLabels } : t
                  );
                  threads.value = nextList;
                  inboxSessionCache.threads.set(selectedMailboxId.value, nextList);
                  if (selectedThreadId.value === threadId) {
                    selectedThreadId.value = null;
                    selectedThread.value = null;
                  }
                } catch (e: any) {
                  error.value = typeof e === "string" ? e : (e?.message ?? "Failed to delete email");
                }
              })}
            />
          )}
        </div>

        <div
          class="contacts-backdrop"
          data-open={mobileContactsOpen.value ? "true" : "false"}
          onClick$={() => { mobileContactsOpen.value = false; }}
        />

        {/* Right Contacts Sidebar */}
        <aside class="contacts-sidebar" data-mobile-open={mobileContactsOpen.value ? "true" : "false"}>
          <div class="contacts-header">
            <span class="contacts-title">
              <LuUsers style="width:0.875rem;height:0.875rem;" stroke-width="1" />
              Contacts ({sidebarContacts.value.length})
            </span>
            <div style="display:flex;align-items:center;gap:0.5rem;">
              {selectedContactKey.value && (
                <button
                  type="button"
                  class="contacts-clear-btn"
                  onClick$={() => { selectedContactKey.value = null; }}
                >
                  Show all
                </button>
              )}
              <button
                type="button"
                class="contacts-close-btn"
                title="Close contacts"
                aria-label="Close contacts"
                onClick$={() => { mobileContactsOpen.value = false; }}
              >
                <LuX style="width:0.95rem;height:0.95rem;" />
              </button>
            </div>
          </div>

          <div class="contacts-search-box">
            <input
              type="text"
              class="contacts-search-input"
              placeholder="Filter contacts…"
              value={contactSearch.value}
              onInput$={(e) => { contactSearch.value = (e.target as HTMLInputElement).value; }}
            />
          </div>

          <div class="contacts-list">
            {sidebarContacts.value.length === 0 ? (
              <div class="contacts-empty">No email contacts yet</div>
            ) : (
              sidebarContacts.value.map((c) => {
                const isSelected = selectedContactKey.value === c.key;
                const initial = (c.name || c.email || "?").trim().charAt(0).toUpperCase();
                return (
                  <div
                    key={c.key}
                    class="contact-item"
                    data-selected={isSelected ? "true" : "false"}
                    onClick$={() => {
                      selectedContactKey.value = isSelected ? null : c.key;
                      mobileContactsOpen.value = false;
                    }}
                  >
                    <div class="contact-avatar-wrap">
                      {c.avatarUrl ? (
                        <img
                          src={c.avatarUrl}
                          alt={c.name}
                          width={34}
                          height={34}
                          class="contact-avatar"
                        />
                      ) : (
                        <div class="contact-avatar">{initial}</div>
                      )}
                      {c.threadCount > 0 && (
                        <span
                          class="contact-avatar-chip"
                          data-unread={c.unreadCount > 0 ? "true" : "false"}
                        >
                          {c.threadCount}
                        </span>
                      )}
                    </div>

                    <div class="contact-info">
                      <div class="contact-name">{c.name}</div>
                      {c.email && <div class="contact-email">{c.email}</div>}
                    </div>

                    <button
                      type="button"
                      class="contact-crm-btn"
                      title={c.crmContactId ? "Open contact in CRM" : "Add to CRM & open"}
                      disabled={creatingCrmForKey.value === c.key}
                      onClick$={(e) => {
                        e.stopPropagation();
                        handleOpenOrCreateCrmContact(c);
                      }}
                    >
                      <LuExternalLink style="width:0.8rem;height:0.8rem;" stroke-width="1.25" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      </div>

      {/* Thread detail slide-over */}
      <ThreadSlideOver
        open={showThread}
        thread={selectedThread.value}
        messages={messages.value}
        loadingMessages={loadingMessages.value}
        onReply$={handleReply}
        onStateChange$={handleStateChange}
        onMoveFolder$={$(async (folder: "spam" | "trash") => {
          if (!selectedThreadId.value) return;
          await handleDropOnTarget(selectedThreadId.value, { kind: "folder", value: folder });
          showThread.value = false;
        })}
        onExpandReply$={(payload) => {
          composeDraftId.value = undefined;
          composeDraftMailboxId.value = undefined;
          composeInitialCc.value = undefined;
          composeInitialAttachments.value = undefined;
          composeReplyThreadId.value = selectedThread.value?.id;
          composeReplyTo.value = selectedThread.value?.sender_email || "";
          composeReplySubject.value = selectedThread.value?.subject || "";
          composeInitialHtml.value = payload.html || undefined;
          showCompose.value = true;
        }}
        onEditDraft$={handleEditDraft}
        onSendDraft$={handleSendDraft}
        onDeleteDraft$={$(async (draft: InboxMessage) => {
          await invoke("inbox_delete_draft", { draftId: draft.id });
          messages.value = messages.value.filter((m) => m.id !== draft.id);
          inboxSessionCache.threads.clear();
          const curMb = selectedMailboxId.value;
          const refreshed = await safeInvoke<InboxThread[]>(
            "inbox_list_threads",
            { mailboxId: curMb === "__all__" ? null : curMb, stateFilter: null, limit: 150, offset: 0 },
            threads.value,
            3000
          );
          if (Array.isArray(refreshed)) {
            inboxSessionCache.threads.set(curMb, refreshed);
            threads.value = refreshed;
          }
          await refreshReviewCount();
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("agent-notifications-updated"));
          }
        })}
        onRefresh$={$(async () => {
          if (selectedThreadId.value) {
            const refreshed = await safeInvoke<InboxMessage[]>(
              "inbox_list_messages",
              { threadId: selectedThreadId.value },
              messages.value,
              1500
            );
            messages.value = refreshed;
          }
          await refreshReviewCount();
        })}
        onClose$={() => { showThread.value = false; }}
      />

      {/* Rules slide-over */}
      <RulesSlideOver
        open={showRules}
        rules={rules.value}
        loading={loadingRules.value}
        onToggle$={handleRuleToggle}
        onDelete$={handleRuleDelete}
        onAdd$={handleRuleAdd}
      />

      {/* Compose modal */}
      <ComposeModal
        open={showCompose.value}
        mailboxes={mailboxes.value}
        defaultMailboxId={composeDraftMailboxId.value ?? composeDefaultMailboxId}
        draftId={composeDraftId.value}
        replyThreadId={composeReplyThreadId.value}
        replySubject={composeReplySubject.value}
        replyTo={composeReplyTo.value}
        initialCc={composeInitialCc.value}
        initialBodyHtml={composeInitialHtml.value}
        initialAttachments={composeInitialAttachments.value}
        onSend$={handleComposeSend}
        onClose$={$(() => {
          showCompose.value = false;
          composeDraftId.value = undefined;
          composeDraftMailboxId.value = undefined;
          composeReplyTo.value = undefined;
          composeInitialCc.value = undefined;
          composeReplySubject.value = undefined;
          composeReplyThreadId.value = undefined;
          composeInitialHtml.value = undefined;
          composeInitialAttachments.value = undefined;
        })}
      />

      {/* Mailbox setup wizard */}
      <MailboxSetupWizard
        open={showWizard.value}
        onClose$={$(() => { showWizard.value = false; })}
        onSuccess$={$(async (mb) => {
          showWizard.value = false;
          inboxSessionCache.mailboxes = null;
          inboxSessionCache.threads.clear();
          const idx = mailboxes.value.findIndex((m) => m.id === mb.id);
          if (idx >= 0) {
            mailboxes.value = mailboxes.value.map((m) => (m.id === mb.id ? mb : m));
          } else {
            mailboxes.value = [...mailboxes.value, mb];
          }
          selectedMailboxId.value = mb.id;
          selectedThreadId.value = null;
          selectedThread.value = null;
          selectedContactKey.value = null;
          await syncSelectedMailbox(mb.id);
        })}
      />

      {dragState.value?.active && (
        <div
          class="drag-ghost"
          style={{ left: `${dragState.value.x}px`, top: `${dragState.value.y}px` }}
        >
          {dragState.value.label}
        </div>
      )}
    </div>
  );
});

// src/routes/dashboard/inbox/review/index.tsx
//
// WHAT: Reply Zero & Inbox Agent Review Queue — mirrors main Inbox topbar/sidebar
//       and NotificationBell's flat hairline-divided list design.
//       Desktop uses a 2-column row: [main details + stroke-only preview | timestamp + Approve/Reject].
//       Mobile uses a 1-column stack and hides the Inbox back button (uses InboxTabs dock).
//       All buttons, dropdowns, and search bars are uniformly 2rem height.
//
// HOW:  Pure Qwik SSG — useVisibleTask$ tracking ctx.activeProfileId.value + IPC calls.
//       Module-level session cache. Design tokens matching index.tsx & NotificationBell.tsx.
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
import { useNavigate } from "@builder.io/qwik-city";
import {
  LuSparkles,
  LuShieldAlert,
  LuCheck,
  LuX,
  LuPlay,
  LuArrowLeft,
  LuSearch,
  LuRefreshCw,
  LuCheckCircle2,
  LuFileText,
  LuSlidersHorizontal,
  LuBot,
  LuInbox,
  LuBarChart2,
  LuCalendar,
  LuPencil,
} from "@qwikest/icons/lucide";
import { useAppContext } from "~/lib/app-context";
import { markSwrStale } from "~/lib/app-swr-cache";
import { safeInvoke } from "~/components/insights/types";
import {
  InboxSelectPopover,
  type InboxSelectOption,
} from "~/components/inbox";
import {
  inboxGetToday,
  inboxResolveApproval,
  inboxRunTriageNow,
  inboxExtractProposalsNow,
  inboxSetAgentConfig,
  inboxReleaseHeld,
  inboxAddAddressRule,
  inboxGetAssistantProfile,
  inboxSetAssistantProfile,
  inboxRefreshVoiceStyleCard,
  inboxListAgingReminders,
  inboxDraftWithAgent,
  inboxGenerateDigestNow,
  inboxGeneratePrimaryBriefNow,
  inboxGetAnalytics,
  inboxListMeetingBriefs,
  inboxUpdateDraft,
} from "~/lib/ipc";
import type {
  InboxAgingReminder,
  InboxAnalytics,
  InboxAssistantProfile,
  InboxMeetingBrief,
  InboxMessage,
  InboxTodayPayload,
} from "~/lib/types";

type QueueSection = "all" | "drafts" | "approvals" | "held" | "digest" | "primary_brief" | "analytics" | "briefs" | "settings";

const reviewSessionCache: {
  today: InboxTodayPayload | null;
  assistant: InboxAssistantProfile | null;
  reminders: InboxAgingReminder[] | null;
  analytics: InboxAnalytics | null;
  briefs: InboxMeetingBrief[] | null;
  profileId: string | null;
} = {
  today: null,
  assistant: null,
  reminders: null,
  analytics: null,
  briefs: null,
  profileId: null,
};

function formatRelTime(ts: number): string {
  if (!ts) return "";
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - ts);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

const STYLES = `
  .review-page {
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

  .mobile-select-slot {
    display: none;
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
    flex-wrap: wrap;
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
    height: 2rem;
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

  .pulse-row {
    height: 1.9rem;
    padding: 0 0.625rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    font-size: 0.78rem;
    color: var(--text-secondary);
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
  .banner-close {
    background: none;
    border: none;
    color: var(--text-secondary);
    cursor: pointer;
    padding: 0.15rem;
    display: inline-flex;
  }
  .banner-close:hover { color: var(--text-primary); }

  /* NotificationBell-matching flat hairline-divided list */
  .nb-list {
    flex: 1;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    background: var(--surface-2);
  }

  .nb-group-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.45rem 0.95rem;
    background: var(--field-fill);
    border-bottom: 1px solid var(--border);
    font-size: 0.68rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--text-secondary);
  }

  /* Desktop 2-column table row: [main content | time + actions] */
  .nb-item {
    background: var(--surface-2);
    border-bottom: 1px solid var(--border);
    padding: 0.8rem 1rem;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: start;
    gap: 0.75rem 1.25rem;
    transition: background 120ms ease;
  }
  .nb-item:hover {
    background: var(--field-fill);
  }
  .nb-item:last-child {
    border-bottom: none;
  }
  .nb-item-single {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .nb-col-main {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .nb-col-side {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    justify-content: flex-start;
    gap: 0.45rem;
    flex-shrink: 0;
  }

  .nb-meta {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.72rem;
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

  .nb-item-title {
    font-size: 0.84rem;
    font-weight: 600;
    color: var(--text-primary);
    line-height: 1.35;
  }

  .nb-item-reason {
    font-size: 0.76rem;
    color: var(--text-secondary);
    line-height: 1.4;
  }

  /* Stroke-only email text preview — no fill, spans full width on desktop */
  .nb-preview {
    grid-column: 1 / -1;
    width: 100%;
    box-sizing: border-box;
    margin-top: 0.15rem;
    padding: 0.5rem 0.65rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: transparent;
    font-size: 0.78rem;
    line-height: 1.45;
    color: var(--text-primary);
    white-space: pre-wrap;
    max-height: 140px;
    overflow-y: auto;
  }

  .review-edit-box {
    grid-column: 1 / -1;
    width: 100%;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
    padding: 0.75rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--surface-1);
  }

  .review-edit-input {
    width: 100%;
    height: 2.25rem;
    padding: 0 0.7rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    color: var(--text-primary);
    font-size: 0.8125rem;
    outline: none;
    box-sizing: border-box;
  }
  .review-edit-input:focus { border-color: var(--accent); }

  .review-edit-textarea {
    width: 100%;
    min-height: 16rem;
    height: 42vh;
    max-height: 65vh;
    padding: 0.75rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    color: var(--text-primary);
    font-size: 0.84rem;
    line-height: 1.55;
    outline: none;
    resize: vertical;
    box-sizing: border-box;
    font-family: inherit;
  }
  .review-edit-textarea:focus { border-color: var(--accent); }

  .nb-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.4rem;
  }

  .nb-approve {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.3rem;
    height: 2rem;
    padding: 0 0.7rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: transparent;
    color: var(--text-primary);
    font-size: 0.76rem;
    font-weight: 500;
    cursor: pointer;
    box-sizing: border-box;
    white-space: nowrap;
  }
  .nb-approve:hover:not(:disabled) {
    border-color: var(--text-primary);
  }

  .nb-reject {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.3rem;
    height: 2rem;
    padding: 0 0.7rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-secondary);
    font-size: 0.76rem;
    font-weight: 500;
    cursor: pointer;
    box-sizing: border-box;
    white-space: nowrap;
  }
  .nb-reject:hover:not(:disabled) {
    color: var(--text-primary);
    border-color: var(--text-secondary);
  }

  .nb-approve:disabled, .nb-reject:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .config-grid {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
    margin-top: 0.25rem;
  }

  .config-control {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    font-size: 0.8rem;
    color: var(--text-primary);
    cursor: pointer;
  }

  .cap-input {
    width: 5.5rem;
    height: 2rem;
    padding: 0 0.55rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: transparent;
    color: var(--text-primary);
    font-size: 0.8rem;
    outline: none;
    box-sizing: border-box;
  }
  .cap-input:focus { border-color: var(--accent); }
  .cfg-select {
    height: 2rem;
    padding: 0 0.55rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.8rem;
    outline: none;
    box-sizing: border-box;
  }
  .cfg-textarea {
    width: 100%;
    min-height: 4.25rem;
    padding: 0.5rem 0.65rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: transparent;
    color: var(--text-primary);
    font-size: 0.8rem;
    font-family: inherit;
    box-sizing: border-box;
    resize: vertical;
  }
  .kb-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }
  .kb-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.25rem 0.55rem;
    border-radius: 999px;
    border: 1px solid var(--border);
    font-size: 0.74rem;
    color: var(--text-primary);
    cursor: pointer;
  }

  .empty-state {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.65rem;
    padding: 3rem 2rem;
    text-align: center;
    color: var(--text-secondary);
    font-size: 0.85rem;
  }
  .empty-state h3 {
    margin: 0;
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--text-primary);
  }

  @media (max-width: 960px) {
    .hide-on-mobile { display: none !important; }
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
    .mobile-select-slot {
      display: block;
      order: 1;
      flex: 1 1 0;
      min-width: 0;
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
    .tabs-meta { display: none; }
  }

  @media (max-width: 768px) {
    .nb-item {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }
    .nb-col-main {
      order: 1;
    }
    .nb-preview {
      order: 2;
    }
    .nb-col-side {
      order: 3;
      width: 100%;
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      margin-top: 0.25rem;
    }
  }
`;

export default component$(() => {
  useStylesScoped$(STYLES);
  const ctx = useAppContext();
  const nav = useNavigate();

  const today = useSignal<InboxTodayPayload | null>(null);
  const assistant = useSignal<InboxAssistantProfile | null>(null);
  const reminders = useSignal<InboxAgingReminder[]>([]);
  const analytics = useSignal<InboxAnalytics | null>(null);
  const analyticsDays = useSignal(30);
  const briefs = useSignal<InboxMeetingBrief[]>([]);
  const generatingDigest = useSignal(false);
  const generatingPrimaryBrief = useSignal(false);
  const loading = useSignal(true);
  const busyId = useSignal<string | null>(null);
  const runningTriage = useSignal(false);
  const scanningProposals = useSignal(false);
  const savingConfig = useSignal(false);
  const refreshingVoice = useSignal(false);
  const jobsEnabledInput = useSignal(true);
  const dailyCapInput = useSignal(200);
  const sensModeInput = useSignal<"off" | "redact" | "block">("redact");
  const draftConfInput = useSignal<"all" | "standard" | "high">("standard");
  const staleDaysInput = useSignal(3);
  const needsReplyDaysInput = useSignal(2);
  const skipWeekendsInput = useSignal(true);
  const digestEnabledInput = useSignal(false);
  const digestHourInput = useSignal(9);
  const aboutYouInput = useSignal("");
  const voiceCardInput = useSignal("");
  const kbDocIdsInput = useSignal<string[]>([]);
  const notice = useSignal<string | null>(null);

  const activeSection = useSignal<QueueSection>("all");
  const searchQuery = useSignal("");
  const editingDraftId = useSignal<string | null>(null);
  const editDraftMailboxId = useSignal("");
  const editDraftTo = useSignal("");
  const editDraftCc = useSignal("");
  const editDraftSubject = useSignal("");
  const editDraftBody = useSignal("");
  const editToRef = useSignal<HTMLInputElement>();
  const editSubjectRef = useSignal<HTMLInputElement>();
  const editBodyRef = useSignal<HTMLTextAreaElement>();
  const savingDraft = useSignal(false);

  const applyAssistantToInputs = $((ap: InboxAssistantProfile | null) => {
    if (!ap) return;
    sensModeInput.value = ap.sensitive_data_mode;
    draftConfInput.value = ap.draft_confidence;
    staleDaysInput.value = ap.stale_days;
    needsReplyDaysInput.value = ap.needs_reply_stale_days;
    skipWeekendsInput.value = ap.skip_weekends;
    digestEnabledInput.value = ap.digest_enabled ?? false;
    digestHourInput.value = ap.digest_hour ?? 9;
    aboutYouInput.value = ap.about_you;
    voiceCardInput.value = ap.voice_style_card;
    kbDocIdsInput.value = ap.knowledge_doc_ids ?? [];
  });

  const loadToday = $(async (force = false) => {
    const pid = ctx.activeProfileId.value;
    if (!pid) return;
    if (!force && reviewSessionCache.today && reviewSessionCache.profileId === pid) {
      today.value = reviewSessionCache.today;
      assistant.value = reviewSessionCache.assistant;
      reminders.value = reviewSessionCache.reminders ?? [];
      analytics.value = reviewSessionCache.analytics;
      briefs.value = reviewSessionCache.briefs ?? [];
      jobsEnabledInput.value = reviewSessionCache.today.config.jobs_enabled;
      dailyCapInput.value = reviewSessionCache.today.config.daily_llm_cap;
      await applyAssistantToInputs(reviewSessionCache.assistant);
      loading.value = false;
      return;
    }

    loading.value = true;
    try {
      const [data, ap, rem, an, br] = await Promise.all([
        inboxGetToday(),
        inboxGetAssistantProfile(),
        inboxListAgingReminders(),
        inboxGetAnalytics(analyticsDays.value),
        inboxListMeetingBriefs(),
      ]);
      if (data) {
        today.value = data;
        reviewSessionCache.today = data;
        reviewSessionCache.profileId = pid;
        jobsEnabledInput.value = data.config.jobs_enabled;
        dailyCapInput.value = data.config.daily_llm_cap;
      }
      assistant.value = ap;
      reviewSessionCache.assistant = ap;
      reminders.value = rem ?? [];
      reviewSessionCache.reminders = rem ?? [];
      analytics.value = an;
      reviewSessionCache.analytics = an;
      briefs.value = br ?? [];
      reviewSessionCache.briefs = br ?? [];
      await applyAssistantToInputs(ap);
    } catch (e: any) {
      notice.value = e?.message ?? "Failed to load Reply Zero review queue";
    } finally {
      loading.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const profileId = track(() => ctx.activeProfileId.value);
    if (!profileId) return;
    await loadToday(false);
  });

  const handleApproveDraft = $(async (id: string) => {
    busyId.value = id;
    notice.value = null;
    try {
      await safeInvoke("inbox_approve_draft", { messageId: id }, undefined, 5000);
      await safeInvoke<InboxMessage>("inbox_send", { draftId: id }, undefined as any, 20000);
      notice.value = "Draft approved and sent.";
      markSwrStale(["inbox"]);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("agent-notifications-updated"));
      }
      await loadToday(true);
    } catch (e: any) {
      notice.value = e?.message ?? "Failed to approve and send draft.";
    } finally {
      busyId.value = null;
    }
  });

  const handleRejectDraft = $(async (id: string) => {
    busyId.value = id;
    notice.value = null;
    try {
      await safeInvoke("inbox_reject_draft", { messageId: id }, undefined, 5000);
      notice.value = "Draft rejected and placed on 14-day cooldown.";
      markSwrStale(["inbox"]);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("agent-notifications-updated"));
      }
      await loadToday(true);
    } catch (e: any) {
      notice.value = e?.message ?? "Failed to reject draft.";
    } finally {
      busyId.value = null;
    }
  });

  const startEditDraft = $((d: {
    id: string;
    mailbox_id: string;
    to_addrs: string;
    cc_addrs?: string | null;
    subject: string | null;
    body_text: string | null;
  }) => {
    editingDraftId.value = d.id;
    editDraftMailboxId.value = d.mailbox_id;
    try {
      const parsedTo = JSON.parse(d.to_addrs || "[]");
      editDraftTo.value = Array.isArray(parsedTo) ? parsedTo.join(", ") : d.to_addrs;
    } catch {
      editDraftTo.value = d.to_addrs || "";
    }
    editDraftCc.value = d.cc_addrs || "";
    editDraftSubject.value = d.subject || "";
    editDraftBody.value = d.body_text || "";
  });

  const handleSaveDraftEdit = $(async () => {
    const id = editingDraftId.value;
    if (!id || savingDraft.value) return;
    savingDraft.value = true;
    notice.value = null;
    try {
      const latestTo = editToRef.value?.value ?? editDraftTo.value;
      const latestSubject = editSubjectRef.value?.value ?? editDraftSubject.value;
      const latestBody = editBodyRef.value?.value ?? editDraftBody.value;
      const toList = latestTo
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      await inboxUpdateDraft(id, {
        mailboxId: editDraftMailboxId.value,
        toAddrs: JSON.stringify(toList),
        ccAddrs: editDraftCc.value.trim() ? editDraftCc.value.trim() : undefined,
        subject: latestSubject,
        bodyText: latestBody,
      });
      editDraftTo.value = latestTo;
      editDraftSubject.value = latestSubject;
      editDraftBody.value = latestBody;
      editingDraftId.value = null;
      notice.value = "Draft updated (version incremented; any previous approval invalidated).";
      markSwrStale(["inbox"]);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("agent-notifications-updated"));
      }
      await loadToday(true);
    } catch (e: any) {
      notice.value = typeof e === "string" ? e : (e?.message ?? "Failed to save draft edits.");
    } finally {
      savingDraft.value = false;
    }
  });

  const handleResolveApproval = $(async (id: string, approve: boolean) => {
    busyId.value = id;
    notice.value = null;
    try {
      await inboxResolveApproval(id, approve, approve ? undefined : "Rejected in Reply Zero review");
      notice.value = approve ? "Approval executed." : "Approval rejected (14-day cooldown set).";
      markSwrStale(["inbox"]);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("agent-notifications-updated"));
      }
      await loadToday(true);
    } catch (e: any) {
      notice.value = e?.message ?? "Failed to resolve approval.";
    } finally {
      busyId.value = null;
    }
  });

  const handleReleaseHeld = $(async (messageId: string) => {
    busyId.value = messageId;
    notice.value = null;
    try {
      await inboxReleaseHeld(messageId);
      notice.value = "Held message released cleanly.";
      await loadToday(true);
    } catch (e: any) {
      notice.value = e?.message ?? "Failed to release message.";
    } finally {
      busyId.value = null;
    }
  });

  const handleBlockSender = $(async (msg: { id: string; mailbox_id: string; from_addr: string }) => {
    busyId.value = msg.id;
    notice.value = null;
    try {
      await inboxAddAddressRule({
        mailboxId: msg.mailbox_id,
        pattern: msg.from_addr,
        direction: "in",
        action: "block",
        reason: "policy",
        source: "manual",
      });
      await inboxReleaseHeld(msg.id).catch(() => { /* ignore */ });
      notice.value = `Sender ${msg.from_addr} added to inbound blocklist.`;
      await loadToday(true);
    } catch (e: any) {
      notice.value = e?.message ?? "Failed to block sender.";
    } finally {
      busyId.value = null;
    }
  });

  const handleRunTriage = $(async () => {
    runningTriage.value = true;
    notice.value = null;
    try {
      const res = await inboxRunTriageNow();
      notice.value = `Triage finished: ${res.scanned} scanned (${res.ai_triaged} AI, ${res.deterministic_triaged} pre-filtered), ${res.woken_snoozed} snoozed woken${res.skipped_cap > 0 ? `, ${res.skipped_cap} skipped by daily cap` : ""
        }.`;
      await loadToday(true);
    } catch (e: any) {
      notice.value = e?.message ?? "Failed to run triage.";
    } finally {
      runningTriage.value = false;
    }
  });

  const handleScanProposals = $(async () => {
    scanningProposals.value = true;
    notice.value = null;
    try {
      const res = await inboxExtractProposalsNow();
      notice.value = `Scanned ${res.scanned} commercial threads — ${res.proposals_queued} bill/deal proposal(s) queued for approval.`;
      await loadToday(true);
    } catch (e: any) {
      notice.value = e?.message ?? "Failed to scan proposals.";
    } finally {
      scanningProposals.value = false;
    }
  });

  const handleSaveConfig = $(async () => {
    savingConfig.value = true;
    notice.value = null;
    try {
      const [updated, updatedAp] = await Promise.all([
        inboxSetAgentConfig(jobsEnabledInput.value, dailyCapInput.value),
        inboxSetAssistantProfile({
          sensitiveDataMode: sensModeInput.value,
          draftConfidence: draftConfInput.value,
          staleDays: staleDaysInput.value,
          needsReplyStaleDays: needsReplyDaysInput.value,
          skipWeekends: skipWeekendsInput.value,
          digestEnabled: digestEnabledInput.value,
          digestHour: digestHourInput.value,
          aboutYou: aboutYouInput.value,
          voiceStyleCard: voiceCardInput.value,
          knowledgeDocIds: kbDocIdsInput.value,
        }),
      ]);
      if (today.value) {
        const next = { ...today.value, config: updated };
        today.value = next;
        reviewSessionCache.today = next;
      }
      assistant.value = updatedAp;
      reviewSessionCache.assistant = updatedAp;
      notice.value = "Automation, Voice Style Card & Assistant settings saved.";
    } catch (e: any) {
      notice.value = typeof e === "string" ? e : (e?.message ?? "Failed to save settings.");
    } finally {
      savingConfig.value = false;
    }
  });

  const handleRefreshVoice = $(async () => {
    refreshingVoice.value = true;
    notice.value = null;
    try {
      const card = await inboxRefreshVoiceStyleCard();
      voiceCardInput.value = card;
      notice.value = "Refreshed cached Personal Voice Style Card from sent replies (PII-redacted).";
    } catch (e: any) {
      notice.value = typeof e === "string" ? e : (e?.message ?? "Failed to refresh voice card.");
    } finally {
      refreshingVoice.value = false;
    }
  });

  const handleDraftNudge = $(async (rem: InboxAgingReminder) => {
    busyId.value = rem.id;
    notice.value = null;
    try {
      const inst =
        rem.kind === "awaiting"
          ? "Write a polite, short follow-up nudge checking in on our previous message."
          : "Write a concise, helpful response addressing this overdue inbound email.";
      await inboxDraftWithAgent(rem.thread_id, inst);
      notice.value = "Draft generated — ready in Agent Drafts above.";
      await loadToday(true);
    } catch (e: any) {
      notice.value = typeof e === "string" ? e : (e?.message ?? "Failed to generate nudge draft.");
    } finally {
      busyId.value = null;
    }
  });

  const handleGenerateDigest = $(async () => {
    generatingDigest.value = true;
    notice.value = null;
    try {
      const item = await inboxGenerateDigestNow();
      if (today.value) {
        const next = { ...today.value, latest_digest: item };
        today.value = next;
        reviewSessionCache.today = next;
      }
      activeSection.value = "digest";
      notice.value = "Generated today's Daily Inbox Digest v2.";
    } catch (e: any) {
      notice.value = typeof e === "string" ? e : (e?.message ?? "Failed to generate digest.");
    } finally {
      generatingDigest.value = false;
    }
  });

  const handleGeneratePrimaryBrief = $(async () => {
    generatingPrimaryBrief.value = true;
    notice.value = null;
    try {
      const item = await inboxGeneratePrimaryBriefNow(24);
      if (today.value) {
        const next = {
          ...today.value,
          latest_primary_brief: {
            id: item.id,
            title: item.title,
            output: item.output,
            created_at: item.created_at,
          },
        };
        today.value = next;
        reviewSessionCache.today = next;
      }
      activeSection.value = "primary_brief";
      notice.value =
        item.thread_count > 0
          ? `Generated Primary Brief across ${item.thread_count} Primary thread(s)${item.used_ai ? "" : " (quick summary)"}.`
          : "No active Primary threads in the last 24h.";
    } catch (e: any) {
      notice.value = typeof e === "string" ? e : (e?.message ?? "Failed to generate Primary Brief.");
    } finally {
      generatingPrimaryBrief.value = false;
    }
  });

  const handleChangeAnalyticsDays = $(async (days: number) => {
    analyticsDays.value = days;
    const res = await inboxGetAnalytics(days);
    analytics.value = res;
    reviewSessionCache.analytics = res;
  });

  const drafts = useComputed$(() => {
    const q = searchQuery.value.trim().toLowerCase();
    const list = today.value?.agent_drafts ?? [];
    if (!q) return list;
    return list.filter((d) =>
      `${d.subject || ""} ${d.thread_subject || ""} ${d.from_addr} ${d.to_addrs} ${d.body_text || ""}`
        .toLowerCase()
        .includes(q)
    );
  });

  const approvals = useComputed$(() => {
    const q = searchQuery.value.trim().toLowerCase();
    const list = today.value?.pending_approvals ?? [];
    if (!q) return list;
    return list.filter((a) =>
      `${a.title} ${a.task_type || ""} ${a.input || ""}`.toLowerCase().includes(q)
    );
  });

  const held = useComputed$(() => {
    const q = searchQuery.value.trim().toLowerCase();
    const list = today.value?.held_messages ?? [];
    if (!q) return list;
    return list.filter((h) =>
      `${h.subject || ""} ${h.from_addr} ${h.from_name || ""} ${h.snippet || ""}`
        .toLowerCase()
        .includes(q)
    );
  });

  const rawDraftsCount = today.value?.agent_drafts?.length ?? 0;
  const rawApprovalsCount = today.value?.pending_approvals?.length ?? 0;
  const rawHeldCount = today.value?.held_messages?.length ?? 0;
  const totalPending = rawDraftsCount + rawApprovalsCount + rawHeldCount;

  const sectionOptions: InboxSelectOption[] = [
    { value: "all", label: `All Queue (${totalPending})`, icon: "inbox" },
    { value: "drafts", label: `Agent Drafts (${rawDraftsCount})`, icon: "bot" },
    { value: "approvals", label: `Tool Approvals (${rawApprovalsCount})`, icon: "sparkles" },
    { value: "held", label: `Held Messages (${rawHeldCount})`, icon: "shield" },
    { value: "digest", label: "Daily Digest", icon: "file" },
    { value: "primary_brief", label: "Primary Brief", icon: "sparkles" },
    { value: "analytics", label: "Analytics", icon: "sparkles" },
    { value: "briefs", label: `Meeting Briefs (${briefs.value.length})`, icon: "file" },
    { value: "settings", label: "AI Budget", icon: "sliders" },
  ];

  const showDrafts = activeSection.value === "all" || activeSection.value === "drafts";
  const showApprovals = activeSection.value === "all" || activeSection.value === "approvals";
  const showHeld = activeSection.value === "all" || activeSection.value === "held";
  const showDigest =
    (activeSection.value === "all" || activeSection.value === "digest") &&
    Boolean(today.value?.latest_digest?.output);
  const showPrimaryBrief =
    (activeSection.value === "all" || activeSection.value === "primary_brief") &&
    Boolean(today.value?.latest_primary_brief?.output);
  const showAnalytics = activeSection.value === "analytics";
  const showBriefs = activeSection.value === "briefs";
  const showSettings = activeSection.value === "all" || activeSection.value === "settings";

  return (
    <div class="review-page">
      {/* Topbar */}
      <div class="page-topbar">
        <div class="topbar-left">
          <div class="mobile-select-slot">
            <InboxSelectPopover
              fullWidth
              value={activeSection.value}
              options={sectionOptions}
              ariaLabel="Queue section"
              onChange$={(val) => { activeSection.value = val as QueueSection; }}
            />
          </div>

          <div class="search-wrap">
            <LuSearch class="search-icon" stroke-width="1.25" />
            <input
              type="text"
              class="search-input"
              placeholder="Search drafts, approvals, or held messages…"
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
            class="btn-action hide-on-mobile"
            onClick$={() => nav("/dashboard/inbox/")}
          >
            <LuArrowLeft style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
            Inbox
          </button>
          <button
            type="button"
            class="btn-action"
            disabled={scanningProposals.value}
            onClick$={handleScanProposals}
          >
            <LuSparkles style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
            {scanningProposals.value ? "Scanning…" : "Scan"}
          </button>
          <button
            type="button"
            class="btn-action hide-on-mobile"
            onClick$={() => loadToday(true)}
          >
            <LuRefreshCw style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
            Refresh
          </button>
          <button
            type="button"
            class="btn-action"
            disabled={runningTriage.value}
            onClick$={handleRunTriage}
          >
            <LuPlay style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
            {runningTriage.value ? "Running…" : "Triage"}
          </button>
          <button
            type="button"
            class="btn-action"
            disabled={generatingPrimaryBrief.value}
            onClick$={handleGeneratePrimaryBrief}
          >
            <LuFileText style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
            {generatingPrimaryBrief.value ? "Summarizing…" : "Primary Brief"}
          </button>
        </div>
      </div>

      {/* Body */}
      <div class="page-body">
        <aside class="folders-sidebar">
          <div class="sidebar-section-label">Review Queue</div>
          <button
            type="button"
            class="folder-btn"
            data-active={activeSection.value === "all" ? "true" : "false"}
            onClick$={() => { activeSection.value = "all"; }}
          >
            <span class="folder-left">
              <LuInbox style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
              <span class="folder-label">All Queue</span>
            </span>
            {totalPending > 0 && <span class="folder-count">{totalPending}</span>}
          </button>
          <button
            type="button"
            class="folder-btn"
            data-active={activeSection.value === "drafts" ? "true" : "false"}
            onClick$={() => { activeSection.value = "drafts"; }}
          >
            <span class="folder-left">
              <LuBot style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
              <span class="folder-label">Agent Drafts</span>
            </span>
            {rawDraftsCount > 0 && <span class="folder-count">{rawDraftsCount}</span>}
          </button>
          <button
            type="button"
            class="folder-btn"
            data-active={activeSection.value === "approvals" ? "true" : "false"}
            onClick$={() => { activeSection.value = "approvals"; }}
          >
            <span class="folder-left">
              <LuSparkles style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
              <span class="folder-label">Tool Approvals</span>
            </span>
            {rawApprovalsCount > 0 && <span class="folder-count">{rawApprovalsCount}</span>}
          </button>
          <button
            type="button"
            class="folder-btn"
            data-active={activeSection.value === "held" ? "true" : "false"}
            onClick$={() => { activeSection.value = "held"; }}
          >
            <span class="folder-left">
              <LuShieldAlert style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
              <span class="folder-label">Held Messages</span>
            </span>
            {rawHeldCount > 0 && <span class="folder-count">{rawHeldCount}</span>}
          </button>
          <button
            type="button"
            class="folder-btn"
            data-active={activeSection.value === "digest" ? "true" : "false"}
            onClick$={() => { activeSection.value = "digest"; }}
          >
            <span class="folder-left">
              <LuFileText style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
              <span class="folder-label">Daily Digest</span>
            </span>
          </button>
          <button
            type="button"
            class="folder-btn"
            data-active={activeSection.value === "primary_brief" ? "true" : "false"}
            onClick$={() => { activeSection.value = "primary_brief"; }}
          >
            <span class="folder-left">
              <LuSparkles style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
              <span class="folder-label">Primary Brief</span>
            </span>
          </button>
          <button
            type="button"
            class="folder-btn"
            data-active={activeSection.value === "analytics" ? "true" : "false"}
            onClick$={() => { activeSection.value = "analytics"; }}
          >
            <span class="folder-left">
              <LuBarChart2 style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
              <span class="folder-label">Analytics</span>
            </span>
          </button>
          <button
            type="button"
            class="folder-btn"
            data-active={activeSection.value === "briefs" ? "true" : "false"}
            onClick$={() => { activeSection.value = "briefs"; }}
          >
            <span class="folder-left">
              <LuCalendar style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
              <span class="folder-label">Meeting Briefs</span>
            </span>
            {briefs.value.length > 0 && <span class="folder-count">{briefs.value.length}</span>}
          </button>
          <button
            type="button"
            class="folder-btn"
            data-active={activeSection.value === "settings" ? "true" : "false"}
            onClick$={() => { activeSection.value = "settings"; }}
          >
            <span class="folder-left">
              <LuSlidersHorizontal style="width:0.85rem;height:0.85rem;" stroke-width="1.25" />
              <span class="folder-label">AI Budget</span>
            </span>
          </button>

          <div class="sidebar-section-label">Inbox Pulse</div>
          <div class="pulse-row">
            <span class="folder-left">
              <span class="state-dot" style="background:#EF4444;" />
              <span>Needs Reply</span>
            </span>
            <span class="folder-count">{today.value?.needs_reply_count ?? 0}</span>
          </div>
          <div class="pulse-row">
            <span class="folder-left">
              <span class="state-dot" style="background:#F59E0B;" />
              <span>Awaiting</span>
            </span>
            <span class="folder-count">{today.value?.awaiting_count ?? 0}</span>
          </div>
          <div class="pulse-row">
            <span class="folder-left">
              <span class="state-dot" style="background:#6366F1;" />
              <span>Snoozed</span>
            </span>
            <span class="folder-count">{today.value?.snoozed_count ?? 0}</span>
          </div>
        </aside>

        <section class="main-panel">
          <div class="tabs-bar">
            <div class="tabs">
              {(
                [
                  { key: "all", label: "All Queue", count: totalPending },
                  { key: "drafts", label: "Agent Drafts", count: rawDraftsCount },
                  { key: "approvals", label: "Tool Approvals", count: rawApprovalsCount },
                  { key: "held", label: "Held Messages", count: rawHeldCount },
                  { key: "digest", label: "Digest", count: 0 },
                  { key: "primary_brief", label: "Primary Brief", count: 0 },
                  { key: "analytics", label: "Analytics", count: 0 },
                  { key: "briefs", label: "Briefs", count: briefs.value.length },
                  { key: "settings", label: "AI Budget", count: 0 },
                ] as { key: QueueSection; label: string; count: number }[]
              ).map((tb) => (
                <button
                  key={tb.key}
                  type="button"
                  class="tab"
                  data-active={activeSection.value === tb.key ? "true" : "false"}
                  onClick$={() => { activeSection.value = tb.key; }}
                >
                  <span>{tb.label}</span>
                  {tb.count > 0 && <span class="tab-count">{tb.count}</span>}
                </button>
              ))}
            </div>
            <span class="tabs-meta">
              {today.value?.config.daily_llm_used ?? 0} / {today.value?.config.daily_llm_cap ?? 200} AI calls today
            </span>
          </div>

          {notice.value && (
            <div class="banner">
              <span>{notice.value}</span>
              <button type="button" class="banner-close" onClick$={() => { notice.value = null; }}>
                <LuX style="width:0.85rem;height:0.85rem;" />
              </button>
            </div>
          )}

          <div class="nb-list">
            {loading.value && !today.value ? (
              <div class="empty-state">Loading Reply Zero review queue…</div>
            ) : (
              <>
                {activeSection.value === "all" && totalPending === 0 && !today.value?.latest_digest?.output && !today.value?.latest_primary_brief?.output && (
                  <div class="empty-state">
                    <LuCheckCircle2 style="width:1.75rem;height:1.75rem;color:var(--success);" stroke-width="1.25" />
                    <h3>Reply Zero is clear</h3>
                    <span>No pending AI drafts, tool approvals, or held messages right now.</span>
                  </div>
                )}

                {showDrafts && (activeSection.value === "drafts" || drafts.value.length > 0) && (
                  <>
                    <div class="nb-group-head">
                      <span>Reply Zero · Agent Drafts</span>
                      <span>{drafts.value.length}</span>
                    </div>
                    {drafts.value.length === 0 ? (
                      <div class="empty-state">No pending AI drafts.</div>
                    ) : (
                      drafts.value.map((d) => {
                        const isBusy = busyId.value === d.id;
                        const isEditing = editingDraftId.value === d.id;
                        const shortSha = (d.approved_sha256 || d.request_sha256 || "").slice(0, 8);
                        return (
                          <div key={d.id} class="nb-item">
                            <div class="nb-col-main">
                              <span class="nb-meta" style="flex-wrap:wrap;">
                                <span class="nb-dot" />
                                <span>Reply Zero · Draft</span>
                                <span class="tab-count">v{d.content_version ?? 1}</span>
                                {shortSha && <span class="tab-count" style="font-family:monospace;">#{shortSha}</span>}
                                {d.approved_by && <span class="tab-count">Approved by {d.approved_by}</span>}
                              </span>
                              <div class="nb-item-title">{d.subject || d.thread_subject || "(No subject)"}</div>
                              <div class="nb-item-reason">
                                From: {d.from_addr} → To: {d.to_addrs}
                                {d.agent_summary ? ` · ${d.agent_summary}` : ""}
                              </div>
                            </div>

                            <div class="nb-col-side">
                              <span class="nb-meta">{formatRelTime(d.created_at)}</span>
                              <div class="nb-actions">
                                <button
                                  type="button"
                                  class="nb-approve"
                                  disabled={isBusy || savingDraft.value}
                                  onClick$={() => (isEditing ? (editingDraftId.value = null) : startEditDraft(d))}
                                >
                                  <LuPencil style="width:0.75rem;height:0.75rem;" />
                                  {isEditing ? "Cancel" : "Edit"}
                                </button>
                                <button
                                  type="button"
                                  class="nb-approve"
                                  disabled={isBusy || isEditing}
                                  onClick$={() => handleApproveDraft(d.id)}
                                >
                                  <LuCheck style="width:0.75rem;height:0.75rem;" />
                                  {isBusy ? "Sending…" : "Approve & Send"}
                                </button>
                                <button
                                  type="button"
                                  class="nb-reject"
                                  disabled={isBusy || isEditing}
                                  onClick$={() => handleRejectDraft(d.id)}
                                >
                                  <LuX style="width:0.75rem;height:0.75rem;" />
                                  Reject
                                </button>
                              </div>
                            </div>

                            {isEditing ? (
                              <div class="review-edit-box">
                                <input
                                  ref={editToRef}
                                  type="text"
                                  class="review-edit-input"
                                  placeholder="To (comma-separated)"
                                  value={editDraftTo.value}
                                  onInput$={(e) => { editDraftTo.value = (e.target as HTMLInputElement).value; }}
                                />
                                <input
                                  ref={editSubjectRef}
                                  type="text"
                                  class="review-edit-input"
                                  placeholder="Subject"
                                  value={editDraftSubject.value}
                                  onInput$={(e) => { editDraftSubject.value = (e.target as HTMLInputElement).value; }}
                                />
                                <textarea
                                  ref={editBodyRef}
                                  class="review-edit-textarea"
                                  value={editDraftBody.value}
                                  onInput$={(e) => { editDraftBody.value = (e.target as HTMLTextAreaElement).value; }}
                                />
                                <div style="display:flex;gap:0.5rem;justify-content:flex-end;">
                                  <button
                                    type="button"
                                    class="nb-approve"
                                    disabled={savingDraft.value}
                                    onClick$={handleSaveDraftEdit}
                                  >
                                    <LuCheck style="width:0.75rem;height:0.75rem;" />
                                    {savingDraft.value ? "Saving…" : "Save Draft"}
                                  </button>
                                  <button
                                    type="button"
                                    class="nb-reject"
                                    disabled={savingDraft.value}
                                    onClick$={() => { editingDraftId.value = null; }}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              (d.body_text || d.snippet) && (
                                <div class="nb-preview">{d.body_text || d.snippet}</div>
                              )
                            )}
                          </div>
                        );
                      })
                    )}
                  </>
                )}

                {showApprovals && (activeSection.value === "approvals" || approvals.value.length > 0) && (
                  <>
                    <div class="nb-group-head">
                      <span>Inbox · Tool Approvals</span>
                      <span>{approvals.value.length}</span>
                    </div>
                    {approvals.value.length === 0 ? (
                      <div class="empty-state">No pending Inbox tool approvals.</div>
                    ) : (
                      approvals.value.map((a) => {
                        const isBusy = busyId.value === a.id;
                        const isSendProposal = a.task_type === "inbox_propose_send";
                        const ver = typeof a.parsed_input?.content_version === "number" ? a.parsed_input.content_version : null;
                        const reqSha = typeof a.parsed_input?.request_sha256 === "string" ? a.parsed_input.request_sha256.slice(0, 8) : "";
                        const linkedMsgId =
                          (typeof a.parsed_input?.message_id === "string" && a.parsed_input.message_id) ||
                          a.source_id ||
                          "";
                        const linkedDraft = linkedMsgId
                          ? (today.value?.agent_drafts ?? []).find((d) => d.id === linkedMsgId)
                          : undefined;
                        return (
                          <div key={a.id} class="nb-item">
                            <div class="nb-col-main">
                              <span class="nb-meta" style="flex-wrap:wrap;">
                                <span class="nb-dot" />
                                <span>{a.task_type || "Inbox"} · Approval</span>
                                {ver !== null && <span class="tab-count">v{ver}</span>}
                                {reqSha && <span class="tab-count" style="font-family:monospace;">#{reqSha}</span>}
                              </span>
                              <div class="nb-item-title">{a.title}</div>
                            </div>

                            <div class="nb-col-side">
                              <span class="nb-meta">{formatRelTime(a.created_at)}</span>
                              <div class="nb-actions">
                                {linkedDraft && (
                                  <button
                                    type="button"
                                    class="nb-approve"
                                    disabled={isBusy}
                                    onClick$={() => {
                                      activeSection.value = "drafts";
                                      void startEditDraft(linkedDraft);
                                    }}
                                  >
                                    <LuPencil style="width:0.75rem;height:0.75rem;" />
                                    Edit Draft
                                  </button>
                                )}
                                <button
                                  type="button"
                                  class="nb-approve"
                                  disabled={isBusy}
                                  onClick$={() => handleResolveApproval(a.id, true)}
                                >
                                  <LuCheck style="width:0.75rem;height:0.75rem;" />
                                  {isSendProposal ? "Approve & Send" : "Approve"}
                                </button>
                                <button
                                  type="button"
                                  class="nb-reject"
                                  disabled={isBusy}
                                  onClick$={() => handleResolveApproval(a.id, false)}
                                >
                                  <LuX style="width:0.75rem;height:0.75rem;" />
                                  Reject
                                </button>
                              </div>
                            </div>

                            {a.input && <div class="nb-preview">{a.input}</div>}
                          </div>
                        );
                      })
                    )}
                  </>
                )}

                {showHeld && (activeSection.value === "held" || held.value.length > 0) && (
                  <>
                    <div class="nb-group-head">
                      <span>Screening Gate · Held Messages</span>
                      <span>{held.value.length}</span>
                    </div>
                    {held.value.length === 0 ? (
                      <div class="empty-state">No suspicious or blocked messages awaiting review.</div>
                    ) : (
                      held.value.map((h) => {
                        const isBusy = busyId.value === h.id;
                        return (
                          <div key={h.id} class="nb-item">
                            <div class="nb-col-main">
                              <span class="nb-meta">
                                <span class="nb-dot" />
                                <span>Held · {h.screen_status}</span>
                              </span>
                              <div class="nb-item-title">{h.subject || "(No subject)"}</div>
                              <div class="nb-item-reason">
                                From: {h.from_name ? `${h.from_name} <${h.from_addr}>` : h.from_addr}
                              </div>
                            </div>

                            <div class="nb-col-side">
                              <span class="nb-meta">{formatRelTime(h.received_at)}</span>
                              <div class="nb-actions">
                                <button
                                  type="button"
                                  class="nb-approve"
                                  disabled={isBusy}
                                  onClick$={() => handleReleaseHeld(h.id)}
                                >
                                  Release
                                </button>
                                <button
                                  type="button"
                                  class="nb-reject"
                                  disabled={isBusy}
                                  onClick$={() => handleBlockSender(h)}
                                >
                                  Block Sender
                                </button>
                              </div>
                            </div>

                            {h.snippet && <div class="nb-preview">{h.snippet}</div>}
                          </div>
                        );
                      })
                    )}
                  </>
                )}

                {showDigest && today.value?.latest_digest?.output && (
                  <>
                    <div class="nb-group-head">
                      <span>Daily Digest v2</span>
                      <div style="display:flex;align-items:center;gap:0.5rem;">
                        <span>{formatRelTime(today.value.latest_digest.created_at)}</span>
                        <button
                          type="button"
                          class="nb-approve"
                          disabled={generatingDigest.value}
                          onClick$={handleGenerateDigest}
                        >
                          {generatingDigest.value ? "Generating…" : "Refresh Digest"}
                        </button>
                      </div>
                    </div>
                    <div class="nb-item nb-item-single">
                      <div class="nb-item-top" style="display:flex;justify-content:space-between;align-items:center;">
                        <span class="nb-meta">
                          <span class="nb-dot" />
                          <span>{today.value.latest_digest.title || "Digest Summary"}</span>
                        </span>
                        <span class="nb-meta">{new Date(today.value.latest_digest.created_at * 1000).toLocaleString()}</span>
                      </div>
                      <div class="nb-preview">{today.value.latest_digest.output}</div>
                    </div>
                  </>
                )}

                {activeSection.value === "digest" && !today.value?.latest_digest?.output && (
                  <div class="empty-state">
                    <LuFileText style="width:1.75rem;height:1.75rem;opacity:0.6;" stroke-width="1.25" />
                    <h3>No daily digest yet</h3>
                    <span>Generate a structured summary of Reply Zero counts, aging reminders, and Rules v2 activity.</span>
                    <button
                      type="button"
                      class="btn-action"
                      disabled={generatingDigest.value}
                      onClick$={handleGenerateDigest}
                    >
                      {generatingDigest.value ? "Generating…" : "Generate Digest Now"}
                    </button>
                  </div>
                )}

                {showPrimaryBrief && today.value?.latest_primary_brief?.output && (
                  <>
                    <div class="nb-group-head">
                      <span>Primary Brief (24h · Primary only)</span>
                      <div style="display:flex;align-items:center;gap:0.5rem;">
                        <span>{formatRelTime(today.value.latest_primary_brief.created_at)}</span>
                        <button
                          type="button"
                          class="nb-approve"
                          disabled={generatingPrimaryBrief.value}
                          onClick$={handleGeneratePrimaryBrief}
                        >
                          {generatingPrimaryBrief.value ? "Summarizing…" : "Refresh Primary Brief"}
                        </button>
                      </div>
                    </div>
                    <div class="nb-item nb-item-single">
                      <div class="nb-item-top" style="display:flex;justify-content:space-between;align-items:center;">
                        <span class="nb-meta">
                          <span class="nb-dot" />
                          <span>{today.value.latest_primary_brief.title || "Primary Inbox Brief"}</span>
                        </span>
                        <span class="nb-meta">{new Date(today.value.latest_primary_brief.created_at * 1000).toLocaleString()}</span>
                      </div>
                      <div class="nb-preview" style="white-space:pre-line;">{today.value.latest_primary_brief.output}</div>
                    </div>
                  </>
                )}

                {activeSection.value === "primary_brief" && !today.value?.latest_primary_brief?.output && (
                  <div class="empty-state">
                    <LuSparkles style="width:1.75rem;height:1.75rem;opacity:0.6;" stroke-width="1.25" />
                    <h3>No Primary Brief yet</h3>
                    <span>Summarize only Primary conversations from the last 24h — skipping promotions, updates, forums, banking alerts, and spam.</span>
                    <button
                      type="button"
                      class="btn-action"
                      disabled={generatingPrimaryBrief.value}
                      onClick$={handleGeneratePrimaryBrief}
                    >
                      {generatingPrimaryBrief.value ? "Summarizing…" : "Generate Primary Brief"}
                    </button>
                  </div>
                )}

                {showAnalytics && (
                  <>
                    <div class="nb-group-head">
                      <span>Inbox Analytics ({analytics.value?.window_days ?? analyticsDays.value}d)</span>
                      <div style="display:flex;gap:0.35rem;">
                        {[7, 30, 90].map((d) => (
                          <button
                            key={d}
                            type="button"
                            class={analyticsDays.value === d ? "nb-approve" : "nb-reject"}
                            onClick$={() => handleChangeAnalyticsDays(d)}
                          >
                            {d}d
                          </button>
                        ))}
                      </div>
                    </div>
                    {!analytics.value ? (
                      <div class="empty-state">Loading Inbox Analytics…</div>
                    ) : (
                      <div class="nb-item nb-item-single" style="gap:0.75rem;">
                        <div class="config-grid">
                          <span class="config-control"><strong>{analytics.value.total_inbound}</strong> inbound · <strong>{analytics.value.total_outbound}</strong> sent</span>
                          <span class="config-control">Reply Zero clear: <strong>{analytics.value.reply_zero_pct}%</strong></span>
                          <span class="config-control">
                            Avg first reply: <strong>
                              {analytics.value.avg_response_secs > 3600
                                ? `${(analytics.value.avg_response_secs / 3600).toFixed(1)}h`
                                : `${Math.round(analytics.value.avg_response_secs / 60)}m`}
                            </strong>
                          </span>
                          <span class="config-control">Rules matched: <strong>{analytics.value.rule_matches}</strong> ({analytics.value.fix_rate_pct}% fixed)</span>
                          <span class="config-control">Attachments filed to R2: <strong>{analytics.value.auto_filed_attachments}</strong></span>
                          <span class="config-control">Auto-archived senders: <strong>{analytics.value.unsubscribed_or_archived_senders}</strong></span>
                        </div>

                        {analytics.value.by_category.length > 0 && (
                          <div>
                            <div class="nb-meta" style="margin-bottom:0.35rem;font-weight:600;color:var(--text-primary);">By Category</div>
                            <div class="kb-chips">
                              {analytics.value.by_category.map((c) => (
                                <span key={c.category} class="kb-chip">{c.category}: <strong>{c.count}</strong></span>
                              ))}
                            </div>
                          </div>
                        )}

                        {analytics.value.top_senders.length > 0 && (
                          <div>
                            <div class="nb-meta" style="margin-bottom:0.35rem;font-weight:600;color:var(--text-primary);">Top Inbound Senders</div>
                            <div style="display:flex;flex-direction:column;gap:0.25rem;">
                              {analytics.value.top_senders.slice(0, 6).map((s) => (
                                <div key={s.sender_email} style="display:flex;justify-content:space-between;font-size:0.78rem;color:var(--text-secondary);">
                                  <span>{s.sender_email}</span>
                                  <span>{s.inbound_count} msgs · {s.unread_count} unread</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

                {showBriefs && (
                  <>
                    <div class="nb-group-head">
                      <span>Pre-Meeting Briefs</span>
                      <span>{briefs.value.length}</span>
                    </div>
                    {briefs.value.length === 0 ? (
                      <div class="empty-state">
                        <LuCalendar style="width:1.75rem;height:1.75rem;opacity:0.6;" stroke-width="1.25" />
                        <h3>No meeting briefs generated yet</h3>
                        <span>Open any clean thread in Inbox and click Meeting Brief to compile CRM + thread context.</span>
                      </div>
                    ) : (
                      briefs.value.map((br) => (
                        <div key={br.id} class="nb-item nb-item-single">
                          <div class="nb-item-top" style="display:flex;justify-content:space-between;align-items:center;">
                            <span class="nb-meta">
                              <span class="nb-dot" />
                              <span>{br.title}</span>
                            </span>
                            <span class="nb-meta">{formatRelTime(br.created_at)}</span>
                          </div>
                          <div class="nb-preview" style="white-space:pre-line;">{br.brief}</div>
                        </div>
                      ))
                    )}
                  </>
                )}

                {activeSection.value === "all" && reminders.value.length > 0 && (
                  <>
                    <div class="nb-group-head">
                      <span>Reply Zero · Follow-Up &amp; Aging Reminders</span>
                      <span>{reminders.value.length}</span>
                    </div>
                    {reminders.value.map((rem) => {
                      const isBusy = busyId.value === rem.id;
                      return (
                        <div key={rem.id} class="nb-item">
                          <div class="nb-col-main">
                            <span class="nb-meta">
                              <span class="nb-dot" />
                              <span>{rem.kind === "awaiting" ? "Awaiting Follow-Up" : "Needs Reply Overdue"}</span>
                            </span>
                            <div class="nb-item-title">{rem.title}</div>
                            <div class="nb-item-reason">{rem.reason}</div>
                          </div>
                          <div class="nb-col-side">
                            <span class="nb-meta">{formatRelTime(rem.created_at)}</span>
                            <div class="nb-actions">
                              <button
                                type="button"
                                class="nb-approve"
                                disabled={isBusy}
                                onClick$={() => handleDraftNudge(rem)}
                              >
                                <LuSparkles style="width:0.75rem;height:0.75rem;" />
                                {isBusy ? "Drafting…" : rem.kind === "awaiting" ? "Draft Nudge" : "Draft Reply"}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}

                {showSettings && (
                  <>
                    <div class="nb-group-head">
                      <span>Automation, Reply Zero &amp; Voice Privacy</span>
                      <span>Runs while BusinessKit is open (catches up on launch)</span>
                    </div>
                    <div class="nb-item nb-item-single">
                      <div class="config-grid">
                        <label class="config-control">
                          <input
                            type="checkbox"
                            checked={jobsEnabledInput.value}
                            onChange$={(e) => {
                              jobsEnabledInput.value = (e.target as HTMLInputElement).checked;
                            }}
                          />
                          Enable background triage &amp; queue flush
                        </label>

                        <label class="config-control">
                          Daily AI cap:
                          <input
                            type="number"
                            min={0}
                            max={50000}
                            class="cap-input"
                            value={dailyCapInput.value}
                            onInput$={(e) => {
                              const n = Number((e.target as HTMLInputElement).value);
                              if (!Number.isNaN(n)) dailyCapInput.value = n;
                            }}
                          />
                          <span class="nb-meta">
                            ({today.value?.config.daily_llm_used ?? 0} used today)
                          </span>
                        </label>
                      </div>

                      <div class="config-grid" style="margin-top:0.5rem;">
                        <label class="config-control">
                          Sensitive data gate:
                          <select
                            class="cfg-select"
                            value={sensModeInput.value}
                            onChange$={(e) => {
                              sensModeInput.value = (e.target as HTMLSelectElement).value as any;
                            }}
                          >
                            <option value="redact">Redact PII &amp; keys before LLM</option>
                            <option value="block">Block LLM call if sensitive</option>
                            <option value="off">Off</option>
                          </select>
                        </label>

                        <label class="config-control">
                          Auto-draft confidence:
                          <select
                            class="cfg-select"
                            value={draftConfInput.value}
                            onChange$={(e) => {
                              draftConfInput.value = (e.target as HTMLSelectElement).value as any;
                            }}
                          >
                            <option value="high">High (CRM / explicit question)</option>
                            <option value="standard">Standard</option>
                            <option value="all">All non-noise</option>
                          </select>
                        </label>
                      </div>

                      <div class="config-grid" style="margin-top:0.5rem;">
                        <label class="config-control">
                          Needs reply reminder (days):
                          <input
                            type="number"
                            min={1}
                            max={90}
                            class="cap-input"
                            value={needsReplyDaysInput.value}
                            onInput$={(e) => {
                              const n = Number((e.target as HTMLInputElement).value);
                              if (!Number.isNaN(n)) needsReplyDaysInput.value = n;
                            }}
                          />
                        </label>

                        <label class="config-control">
                          Awaiting nudge (days):
                          <input
                            type="number"
                            min={1}
                            max={90}
                            class="cap-input"
                            value={staleDaysInput.value}
                            onInput$={(e) => {
                              const n = Number((e.target as HTMLInputElement).value);
                              if (!Number.isNaN(n)) staleDaysInput.value = n;
                            }}
                          />
                        </label>

                        <label class="config-control">
                          <input
                            type="checkbox"
                            checked={skipWeekendsInput.value}
                            onChange$={(e) => {
                              skipWeekendsInput.value = (e.target as HTMLInputElement).checked;
                            }}
                          />
                          Skip weekends in follow-up count
                        </label>
                      </div>

                      <div class="config-grid" style="margin-top:0.5rem;">
                        <label class="config-control">
                          <input
                            type="checkbox"
                            checked={digestEnabledInput.value}
                            onChange$={(e) => {
                              digestEnabledInput.value = (e.target as HTMLInputElement).checked;
                            }}
                          />
                          Enable automated Daily Digest
                        </label>

                        <label class="config-control">
                          Digest hour (UTC):
                          <input
                            type="number"
                            min={0}
                            max={23}
                            class="cap-input"
                            value={digestHourInput.value}
                            onInput$={(e) => {
                              const n = Number((e.target as HTMLInputElement).value);
                              if (!Number.isNaN(n)) digestHourInput.value = n;
                            }}
                          />
                        </label>
                      </div>

                      <div style="display:flex;flex-direction:column;gap:0.45rem;margin-top:0.75rem;">
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                          <span class="nb-item-reason" style="font-weight:600;color:var(--text-primary);">
                            Cached Personal Voice Style Card
                            {assistant.value?.edited_draft_count
                              ? ` · ${assistant.value.edited_draft_count} learned edit cues`
                              : ""}
                          </span>
                          <button
                            type="button"
                            class="nb-approve"
                            disabled={refreshingVoice.value}
                            onClick$={handleRefreshVoice}
                          >
                            {refreshingVoice.value ? "Analyzing…" : "Refresh from Sent Mail"}
                          </button>
                        </div>
                        <textarea
                          class="cfg-textarea"
                          placeholder="Tone, greeting, conciseness, sign-off (never includes private client names or facts)."
                          value={voiceCardInput.value}
                          onInput$={(e) => { voiceCardInput.value = (e.target as HTMLTextAreaElement).value; }}
                        />

                        <span class="nb-item-reason" style="font-weight:600;color:var(--text-primary);margin-top:0.25rem;">
                          About You (Sender Context)
                        </span>
                        <textarea
                          class="cfg-textarea"
                          placeholder="Role, company details, preferred meeting hours, pricing policy..."
                          value={aboutYouInput.value}
                          onInput$={(e) => { aboutYouInput.value = (e.target as HTMLTextAreaElement).value; }}
                        />

                        {(assistant.value?.available_docs?.length ?? 0) > 0 && (
                          <div style="margin-top:0.25rem;">
                            <span class="nb-item-reason" style="font-weight:600;color:var(--text-primary);display:block;margin-bottom:0.35rem;">
                              BusinessKit Knowledge Base Docs
                            </span>
                            <div class="kb-chips">
                              {assistant.value!.available_docs.map((doc) => {
                                const selected = kbDocIdsInput.value.includes(doc.id);
                                return (
                                  <label key={doc.id} class="kb-chip">
                                    <input
                                      type="checkbox"
                                      checked={selected}
                                      onChange$={(e) => {
                                        const on = (e.target as HTMLInputElement).checked;
                                        kbDocIdsInput.value = on
                                          ? [...kbDocIdsInput.value, doc.id]
                                          : kbDocIdsInput.value.filter((x) => x !== doc.id);
                                      }}
                                    />
                                    {doc.title}
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      <div style="display:flex;justify-content:flex-end;margin-top:0.75rem;">
                        <button
                          type="button"
                          class="nb-approve"
                          disabled={savingConfig.value}
                          onClick$={handleSaveConfig}
                        >
                          {savingConfig.value ? "Saving…" : "Save All Assistant Settings"}
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
});

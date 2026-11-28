// src/routes/dashboard/inbox/index.tsx
//
// WHAT: Main Inbox route — agent-first multi-mailbox email hub.
//       3-column layout: MailboxSidebar | ThreadList | ThreadSlideOver.
//       Compose and Rules in overlays (never parametric sub-routes).
//
// HOW:  Pure Qwik SSG — useVisibleTask$ for all data fetching.
//       Module-level caches to survive tab switches.
//       safeInvoke with 1500ms timeout on all IPC calls.
//       track(ctx.activeProfileId) to reload on profile switch.
//
// RULES: No routeLoader$, no server$, no fetch(). SPA nav via useNavigate().
//        Thread detail in SlideOver — NOT a sub-route.
//        CSS-only hover states. Mobile-first media queries.
//        2rem padding on page, 3rem margins. Design tokens everywhere.

import {
  component$,
  useSignal,
  useVisibleTask$,
  useStylesScoped$,
  $,
} from "@builder.io/qwik";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { useAppContext } from "~/lib/app-context";
import { safeInvoke } from "~/components/insights/types";
import {
  MailboxSidebar,
  ThreadList,
  ThreadSlideOver,
  ComposeModal,
  RulesSlideOver,
  MailboxSetupWizard,
} from "~/components/inbox";
import type { InboxMailbox, InboxThread, InboxMessage, InboxRule } from "~/lib/types";

// ── Module-level session caches (survive tab switches) ────────────────────────

const inboxSessionCache = {
  mailboxes: null as InboxMailbox[] | null,
  threads: new Map<string, InboxThread[]>(),
  rules: null as InboxRule[] | null,
  profileId: null as string | null,
};

function clearCaches() {
  inboxSessionCache.mailboxes = null;
  inboxSessionCache.threads.clear();
  inboxSessionCache.rules = null;
}

// ── Styles ────────────────────────────────────────────────────────────────────

const STYLES = `
  .inbox-page {
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden;
    background: var(--surface);
  }

  .inbox-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1rem 2rem;
    border-bottom: 1px solid var(--border);
    flex-shrink: 0;
  }

  .inbox-title {
    font-size: 1.1rem;
    font-weight: 700;
    color: var(--text-primary);
    margin: 0;
  }

  .topbar-actions {
    display: flex;
    gap: 0.5rem;
  }

  .btn-action {
    font-size: 0.8rem;
    padding: 0.4rem 0.9rem;
    border-radius: 6px;
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text-primary);
    cursor: pointer;
    font-weight: 500;
    transition: background 0.12s;
  }

  .btn-action:hover { background: var(--surface-2, rgba(0,0,0,0.05)); }

  .btn-action-primary {
    background: var(--accent);
    color: #fff;
    border-color: transparent;
    font-weight: 600;
  }

  .btn-action-primary:hover { opacity: 0.85; }

  .inbox-body {
    display: flex;
    flex: 1;
    overflow: hidden;
  }

  .inbox-main {
    flex: 1;
    display: flex;
    overflow: hidden;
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
  }

  .no-mailbox h2 {
    color: var(--text-primary);
    margin: 0;
    font-size: 1.1rem;
  }

  .error-banner {
    padding: 0.75rem 2rem;
    background: rgba(239,68,68,0.08);
    border-bottom: 1px solid rgba(239,68,68,0.2);
    color: #EF4444;
    font-size: 0.8rem;
    flex-shrink: 0;
  }

  @media (max-width: 768px) {
    .inbox-topbar { padding: 0.75rem 1rem; }

    .inbox-body { flex-direction: column; }

    .inbox-main { flex-direction: column; overflow-y: auto; }
  }
`;

// ── Component ─────────────────────────────────────────────────────────────────

export default component$(() => {
  useStylesScoped$(STYLES);
  const ctx = useAppContext();

  // Data signals
  const mailboxes = useSignal<InboxMailbox[]>([]);
  const threads = useSignal<InboxThread[]>([]);
  const messages = useSignal<InboxMessage[]>([]);
  const rules = useSignal<InboxRule[]>([]);

  // Selection signals
  const selectedMailboxId = useSignal<string | null>(null);
  const selectedThreadId = useSignal<string | null>(null);
  const selectedThread = useSignal<InboxThread | null>(null);

  // UI state
  const loading = useSignal(false);
  const loadingMessages = useSignal(false);
  const loadingRules = useSignal(false);
  const error = useSignal<string | null>(null);
  const showCompose = useSignal(false);
  const showRules = useSignal(false);
  const showWizard = useSignal(false);
  const showThread = useSignal(false);

  // ── Load mailboxes on profile change ─────────────────────────────────────

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track, cleanup }) => {
    const profileId = track(() => ctx.activeProfileId.value);
    if (!profileId) return;

    // Clear caches on profile switch
    if (inboxSessionCache.profileId !== profileId) {
      clearCaches();
      inboxSessionCache.profileId = profileId;
    }

    // Load mailboxes
    if (inboxSessionCache.mailboxes) {
      mailboxes.value = inboxSessionCache.mailboxes;
    } else {
      loading.value = true;
      error.value = null;
      try {
        const result = await safeInvoke<InboxMailbox[]>(
          "inbox_list_mailboxes",
          undefined,
          [],
          1500
        );
        inboxSessionCache.mailboxes = result ?? [];
        mailboxes.value = inboxSessionCache.mailboxes;

        // Auto-select first mailbox
        if (inboxSessionCache.mailboxes.length > 0 && !selectedMailboxId.value) {
          selectedMailboxId.value = inboxSessionCache.mailboxes[0].id;
        }
      } catch (e: any) {
        error.value = e?.message ?? "Failed to load mailboxes";
      } finally {
        loading.value = false;
      }
    }

    // Listen for new mail events
    let unlisten: UnlistenFn | undefined;
    try {
      unlisten = await listen("inbox-new-mail", () => {
        // Invalidate thread cache for the current mailbox and reload
        if (selectedMailboxId.value) {
          inboxSessionCache.threads.delete(selectedMailboxId.value);
        }
      });
    } catch {
      // Event listener not available in dev without backend — ignore
    }

    // Fire-and-forget: flush scheduled → approved, then auto-send approved agent drafts
    safeInvoke<number>("inbox_flush_scheduled", undefined, 0, 1500).then(() =>
      safeInvoke<number>("inbox_flush_send_auto", undefined, 0, 1500)
    );
    // P3: tick warmup caps (fire-and-forget, once per day per mailbox)
    safeInvoke<number>("inbox_tick_warmup", undefined, 0, 1500);

    cleanup(() => {
      unlisten?.();
    });
  });

  // ── Load threads when mailbox selection changes ───────────────────────────

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const mbId = track(() => selectedMailboxId.value);
    if (!mbId) return;

    const cached = inboxSessionCache.threads.get(mbId);
    if (cached) {
      threads.value = cached;
      return;
    }

    loading.value = true;
    try {
      const result = await safeInvoke<InboxThread[]>(
        "inbox_list_threads",
        { mailboxId: mbId, stateFilter: null, limit: 100, offset: 0 },
        [],
        1500
      );
      const list = result ?? [];
      inboxSessionCache.threads.set(mbId, list);
      threads.value = list;
    } catch (e: any) {
      error.value = e?.message ?? "Failed to load threads";
    } finally {
      loading.value = false;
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

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleSelectMailbox = $((id: string) => {
    selectedMailboxId.value = id;
    selectedThreadId.value = null;
    selectedThread.value = null;
    showRules.value = false;
  });

  const handleSelectThread = $((threadId: string) => {
    selectedThreadId.value = threadId;
    const th = threads.value.find((t) => t.id === threadId) ?? null;
    selectedThread.value = th;
    showRules.value = false;
    showThread.value = true;
  });

  const handleReply = $(async (body: string) => {
    if (!selectedThreadId.value || !selectedMailboxId.value) return;
    try {
      const draft = await safeInvoke<InboxMessage>(
        "inbox_save_draft",
        {
          data: {
            threadId: selectedThreadId.value,
            mailboxId: selectedMailboxId.value,
            subject: selectedThread.value?.subject ?? "",
            toAddrs: "[]",
            bodyText: body,
          },
        },
        null as any,
        1500
      );
      if (draft) {
        messages.value = [...messages.value, draft];
      }
    } catch (e: any) {
      error.value = e?.message ?? "Failed to save draft";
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
      if (updated && selectedMailboxId.value) {
        // Update in-memory cache
        const list = threads.value.map((t) =>
          t.id === updated.id ? updated : t
        );
        threads.value = list;
        inboxSessionCache.threads.set(selectedMailboxId.value, list);
        selectedThread.value = updated;
      }
    } catch (e: any) {
      error.value = e?.message ?? "Failed to update thread";
    }
  });

  const handleComposeSend = $(async (data: {
    mailboxId: string;
    to: string;
    subject: string;
    body: string;
    threadId?: string;
  }) => {
    showCompose.value = false;
    try {
      await safeInvoke<InboxMessage>(
        "inbox_save_draft",
        {
          data: {
            threadId: data.threadId ?? null,
            mailboxId: data.mailboxId,
            subject: data.subject,
            toAddrs: JSON.stringify([data.to]),
            bodyText: data.body,
          },
        },
        null as any,
        1500
      );
    } catch (e: any) {
      error.value = e?.message ?? "Failed to create draft";
    }
  });

  const loadRules = $(async () => {
    if (inboxSessionCache.rules) { rules.value = inboxSessionCache.rules; return; }
    loadingRules.value = true;
    try {
      const result = await safeInvoke<InboxRule[]>(
        "inbox_list_rules",
        { mailboxId: selectedMailboxId.value ?? null },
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
            mailboxId: selectedMailboxId.value ?? null,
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

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div class="inbox-page">
      {/* Top bar */}
      <div class="inbox-topbar">
        <h1 class="inbox-title">Inbox</h1>
        <div class="topbar-actions">
          <button
            class="btn-action"
            onClick$={async () => {
              showRules.value = true;
              await loadRules();
            }}
          >
            Rules
          </button>
          <button
            class="btn-action"
            onClick$={() => { showWizard.value = true; }}
          >
            + Mailbox
          </button>
          <button
            class="btn-action btn-action-primary"
            onClick$={() => { showCompose.value = true; }}
          >
            Compose
          </button>
        </div>
      </div>

      {/* Error banner */}
      {error.value && (
        <div class="error-banner">
          {error.value}
          <button
            style="margin-left:1rem;cursor:pointer;background:none;border:none;color:inherit;font-size:0.8rem;"
            onClick$={() => { error.value = null; }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Body */}
      <div class="inbox-body">
        {/* Sidebar */}
        <MailboxSidebar
          mailboxes={mailboxes.value}
          selectedId={selectedMailboxId.value}
          onSelect$={handleSelectMailbox}
        />

        {/* Main area */}
        <div class="inbox-main">
          {mailboxes.value.length === 0 && !loading.value ? (
            <div class="no-mailbox">
              <h2>No mailboxes connected</h2>
              <span>Add a Gmail, Outlook or hosted mailbox to get started.</span>
            </div>
          ) : (
            <ThreadList
              threads={threads.value}
              selectedId={selectedThreadId.value}
              loading={loading.value}
              onSelect$={handleSelectThread}
            />
          )}
        </div>
      </div>

      {/* Thread detail slide-over */}
      <ThreadSlideOver
        open={showThread}
        thread={selectedThread.value}
        messages={messages.value}
        loadingMessages={loadingMessages.value}
        onReply$={handleReply}
        onStateChange$={handleStateChange}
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
        defaultMailboxId={selectedMailboxId.value ?? undefined}
        onSend$={handleComposeSend}
        onClose$={$(() => { showCompose.value = false; })}
      />

      {/* Mailbox setup wizard */}
      <MailboxSetupWizard
        open={showWizard.value}
        onClose$={$(() => { showWizard.value = false; })}
        onSuccess$={$((mb) => {
          showWizard.value = false;
          // Invalidate cache so sidebar refreshes
          inboxSessionCache.mailboxes = null;
          mailboxes.value = [...mailboxes.value, mb];
        })}
      />
    </div>
  );
});


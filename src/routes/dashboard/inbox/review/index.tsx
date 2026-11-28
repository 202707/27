// src/routes/dashboard/inbox/review/index.tsx
//
// WHAT: Reply Zero — agent-proposed draft approval queue.
//       Lists outbound messages where author='agent' AND send_status IN
//       ('draft','pending_approval'). Human can approve (→ sends) or reject.
//
// HOW:  Pure Qwik SSG. All data in useVisibleTask$, module-level cache.
//       safeInvoke (1500ms) on all IPC. CSS-only hover states.
// RULES: No server$, no routeLoader$, no routeAction$. Tracks ctx.activeProfileId.
//        Tokens: var(--surface), var(--surface-2), var(--surface-3),
//                var(--border), var(--accent), var(--text-primary), var(--text-secondary).

import {
  component$, useSignal, useVisibleTask$, useStyles$, $,
} from "@builder.io/qwik";
import type { InboxMessage } from "~/lib/types";
import {
  inboxListAgentDrafts, inboxApproveDraft, inboxRejectDraft, inboxSend,
} from "~/lib/ipc";
import { useAppContext } from "~/lib/app-context";

// ── Module-level session cache ──────────────────────────────────────────────
const draftsSessionCache: { data: InboxMessage[] | null; profileId: string | null } = {
  data: null,
  profileId: null,
};

async function safeInvoke<T>(fn: () => Promise<T>, _timeout = 1500): Promise<T | null> {
  try { return await Promise.race([fn(), new Promise<null>((_, rj) => setTimeout(() => rj(new Error("t")), _timeout))]) as T; }
  catch { return null; }
}

const CSS = `
.rv-page { padding: 1.5rem; display: flex; flex-direction: column; gap: 1.5rem; max-width: 900px; }
.rv-header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
.rv-title { font-size: 1.125rem; font-weight: 600; color: var(--text-primary); margin: 0; }
.rv-count { font-size: 0.8125rem; color: var(--text-secondary); background: var(--surface-2); border: 1px solid var(--border); border-radius: 999px; padding: 2px 10px; }
.rv-empty { padding: 3rem 1rem; text-align: center; color: var(--text-secondary); font-size: 0.875rem; }
.rv-empty-icon { font-size: 2.5rem; margin-bottom: 0.5rem; }
.rv-list { display: flex; flex-direction: column; gap: 0.75rem; }
.rv-card { background: var(--surface); border: 1px solid var(--border); border-radius: 0.75rem; overflow: hidden; }
.rv-card-header { padding: 0.875rem 1rem; border-bottom: 1px solid var(--border); display: flex; align-items: center; gap: 0.75rem; }
.rv-card-meta { flex: 1; min-width: 0; }
.rv-card-to { font-size: 0.875rem; font-weight: 600; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rv-card-subj { font-size: 0.8125rem; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rv-card-actions { display: flex; gap: 0.375rem; flex-shrink: 0; }
.rv-body { padding: 0.875rem 1rem; font-size: 0.875rem; color: var(--text-primary); line-height: 1.6; white-space: pre-wrap; max-height: 200px; overflow-y: auto; background: var(--surface-2); }
.rv-btn { padding: 0.3rem 0.75rem; border-radius: 0.375rem; font-size: 0.8125rem; font-weight: 500; border: 1px solid var(--border); background: var(--surface-2); color: var(--text-primary); cursor: pointer; }
.rv-btn:hover { background: var(--surface-3); }
.rv-btn-approve { background: var(--accent); border-color: var(--accent); color: #fff; }
.rv-btn-approve:hover { opacity: 0.85; }
.rv-btn-reject { border-color: #ef4444; color: #ef4444; }
.rv-btn-reject:hover { background: #fef2f2; }
.rv-badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 0.6875rem; font-weight: 600; background: var(--surface-3); color: var(--text-secondary); }
.rv-badge-agent { background: #ede9fe; color: #7c3aed; }
@media (max-width: 768px) {
  .rv-card-actions { flex-direction: column; }
}
`;

export default component$(() => {
  useStyles$(CSS);
  const ctx = useAppContext();
  const drafts = useSignal<InboxMessage[]>([]);
  const loading = useSignal(true);
  const busy = useSignal<string | null>(null);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const pid = track(() => ctx.activeProfileId.value);
    if (!pid) return;

    if (draftsSessionCache.data && draftsSessionCache.profileId === pid) {
      drafts.value = draftsSessionCache.data;
      loading.value = false;
      return;
    }

    loading.value = true;
    safeInvoke(() => inboxListAgentDrafts(), 3000).then((msgs) => {
      const pending = msgs ?? [];
      draftsSessionCache.data = pending;
      draftsSessionCache.profileId = pid;
      drafts.value = pending;
      loading.value = false;
    });
  });

  const handleApprove$ = $(async (msgId: string) => {
    busy.value = msgId;
    const updated = await safeInvoke(() => inboxApproveDraft(msgId), 3000);
    if (updated) {
      // On approval, trigger send immediately
      await safeInvoke(() => inboxSend(msgId), 5000);
      drafts.value = drafts.value.filter((m) => m.id !== msgId);
      draftsSessionCache.data = drafts.value;
    }
    busy.value = null;
  });

  const handleReject$ = $(async (msgId: string) => {
    busy.value = msgId;
    const updated = await safeInvoke(() => inboxRejectDraft(msgId, "Rejected by reviewer"), 3000);
    if (updated) {
      drafts.value = drafts.value.filter((m) => m.id !== msgId);
      draftsSessionCache.data = drafts.value;
    }
    busy.value = null;
  });

  return (
    <div class="rv-page">
      {/* Header */}
      <div class="rv-header">
        <p class="rv-title">Reply Zero — Agent Drafts</p>
        {!loading.value && (
          <span class="rv-count">{drafts.value.length} pending</span>
        )}
      </div>

      {loading.value ? (
        <div class="rv-empty">
          <div class="rv-empty-icon">⏳</div>
          <p>Loading pending drafts…</p>
        </div>
      ) : drafts.value.length === 0 ? (
        <div class="rv-empty">
          <div class="rv-empty-icon">✅</div>
          <p style={{ fontWeight: 600, color: "var(--text-primary)" }}>All clear!</p>
          <p>No agent drafts waiting for review.</p>
        </div>
      ) : (
        <div class="rv-list">
          {drafts.value.map((msg) => (
            <div class="rv-card" key={msg.id}>
              <div class="rv-card-header">
                <div class="rv-card-meta">
                  <div class="rv-card-to">
                    To: {(() => {
                      try { const a = JSON.parse(msg.to_addrs); return Array.isArray(a) ? a.join(", ") : msg.to_addrs; }
                      catch { return msg.to_addrs; }
                    })()}
                  </div>
                  <div class="rv-card-subj">
                    {msg.subject ?? "(no subject)"}
                    {" "}
                    <span class="rv-badge rv-badge-agent">agent</span>
                  </div>
                </div>
                <div class="rv-card-actions">
                  <button
                    class="rv-btn rv-btn-approve"
                    disabled={busy.value === msg.id}
                    onClick$={() => handleApprove$(msg.id)}
                  >
                    {busy.value === msg.id ? "…" : "Approve & Send"}
                  </button>
                  <button
                    class="rv-btn rv-btn-reject"
                    disabled={busy.value === msg.id}
                    onClick$={() => handleReject$(msg.id)}
                  >
                    Reject
                  </button>
                </div>
              </div>
              <div class="rv-body">
                {msg.body_text ?? msg.snippet ?? "(no body)"}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
});

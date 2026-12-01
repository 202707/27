// src/routes/dashboard/inbox/review/index.tsx
//
// WHAT: Reply Zero & Inbox Agent Review Queue.
//       Shows: Agent Drafts awaiting approval, Pending Tool Approvals, Held Messages
//       from prompt-injection/auth screening, Latest Triage Digest, "Run Triage Now",
//       and Automation/LLM Budget Settings.
//
// HOW:  Pure Qwik SSG — useVisibleTask$ tracking ctx.activeProfileId.value + IPC calls.
//       Valid CSS tokens (--surface-1, --surface-2, --surface-3, --field-fill, --border, --accent).

import { component$, useSignal, useVisibleTask$, useStylesScoped$, $ } from "@builder.io/qwik";
import { useNavigate } from "@builder.io/qwik-city";
import { LuSparkles, LuShieldAlert, LuCheck, LuX, LuPlay, LuArrowLeft } from "@qwikest/icons/lucide";
import { useAppContext } from "~/lib/app-context";
import { safeInvoke } from "~/components/insights/types";
import {
  inboxGetToday,
  inboxResolveApproval,
  inboxRunTriageNow,
  inboxExtractProposalsNow,
  inboxSetAgentConfig,
  inboxReleaseHeld,
  inboxAddAddressRule,
} from "~/lib/ipc";
import type { InboxMessage, InboxTodayPayload } from "~/lib/types";

const STYLES = `
  .review-page {
    padding: 1.5rem;
    max-width: 980px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
  }

  .review-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
  }

  .review-title {
    margin: 0;
    font-size: 1.25rem;
    font-weight: 700;
    color: var(--text-primary);
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .review-subtitle {
    margin: 0.25rem 0 0;
    font-size: 0.85rem;
    color: var(--text-secondary);
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .btn {
    height: 2.1rem;
    padding: 0 0.85rem;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.82rem;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    transition: background 120ms ease, border-color 120ms ease;
  }
  .btn:hover:not(:disabled) {
    background: var(--field-fill);
    border-color: var(--text-secondary);
  }
  .btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .btn-primary {
    background: var(--accent);
    border-color: var(--accent);
    color: #fff;
  }
  .btn-primary:hover:not(:disabled) {
    filter: brightness(1.06);
    background: var(--accent);
    border-color: var(--accent);
  }

  .btn-danger {
    background: rgba(239, 68, 68, 0.12);
    border-color: rgba(239, 68, 68, 0.35);
    color: #ef4444;
  }
  .btn-danger:hover:not(:disabled) {
    background: rgba(239, 68, 68, 0.2);
  }

  .kpi-strip {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: 0.75rem;
  }

  .kpi-card {
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    padding: 0.85rem 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .kpi-label {
    font-size: 0.74rem;
    color: var(--text-secondary);
  }

  .kpi-value {
    font-size: 1.35rem;
    font-weight: 700;
    color: var(--text-primary);
  }

  .toast-bar {
    padding: 0.65rem 0.9rem;
    border-radius: 0.5rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    font-size: 0.82rem;
    color: var(--text-primary);
  }

  .section-card {
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 1rem 1.15rem;
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .section-title {
    margin: 0;
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--text-primary);
    display: flex;
    align-items: center;
    gap: 0.45rem;
  }

  .badge-count {
    font-size: 0.72rem;
    font-weight: 600;
    padding: 0.1rem 0.48rem;
    border-radius: 999px;
    background: var(--surface-3);
    color: var(--text-secondary);
  }

  .item-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.6rem;
    padding: 0.9rem 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
  }

  .item-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .item-subject {
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--text-primary);
  }

  .item-meta {
    font-size: 0.76rem;
    color: var(--text-secondary);
  }

  .item-summary {
    font-size: 0.78rem;
    color: var(--text-secondary);
    background: var(--surface-3);
    border-radius: 0.45rem;
    padding: 0.45rem 0.65rem;
  }

  .item-preview {
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: 0.45rem;
    padding: 0.7rem 0.8rem;
    font-size: 0.82rem;
    line-height: 1.5;
    white-space: pre-wrap;
    color: var(--text-primary);
    max-height: 220px;
    overflow-y: auto;
  }

  .item-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-shrink: 0;
  }

  .empty-state {
    font-size: 0.82rem;
    color: var(--text-secondary);
    padding: 0.6rem 0;
  }

  .config-grid {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
  }

  .config-control {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    font-size: 0.82rem;
    color: var(--text-primary);
  }

  .cap-input {
    width: 5.5rem;
    height: 2rem;
    padding: 0 0.55rem;
    border-radius: 0.4rem;
    border: 1px solid var(--border);
    background: var(--field-fill);
    color: var(--text-primary);
    font-size: 0.82rem;
  }

  .pill-warn {
    font-size: 0.7rem;
    font-weight: 600;
    padding: 0.12rem 0.45rem;
    border-radius: 999px;
    background: rgba(245, 158, 11, 0.16);
    color: #d97706;
    text-transform: uppercase;
  }
`;

export default component$(() => {
  useStylesScoped$(STYLES);
  const ctx = useAppContext();
  const nav = useNavigate();

  const today = useSignal<InboxTodayPayload | null>(null);
  const loading = useSignal(true);
  const busyId = useSignal<string | null>(null);
  const runningTriage = useSignal(false);
  const scanningProposals = useSignal(false);
  const savingConfig = useSignal(false);
  const jobsEnabledInput = useSignal(true);
  const dailyCapInput = useSignal(200);
  const notice = useSignal<string | null>(null);

  const loadToday = $(async () => {
    loading.value = true;
    try {
      const data = await inboxGetToday();
      if (data) {
        today.value = data;
        jobsEnabledInput.value = data.config.jobs_enabled;
        dailyCapInput.value = data.config.daily_llm_cap;
      }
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
    await loadToday();
  });

  const handleApproveDraft = $(async (id: string) => {
    busyId.value = id;
    notice.value = null;
    try {
      await safeInvoke("inbox_approve_draft", { messageId: id }, undefined, 5000);
      await safeInvoke<InboxMessage>("inbox_send", { draftId: id }, undefined as any, 20000);
      notice.value = "Draft approved and sent.";
      await loadToday();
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
      await loadToday();
    } catch (e: any) {
      notice.value = e?.message ?? "Failed to reject draft.";
    } finally {
      busyId.value = null;
    }
  });

  const handleResolveApproval = $(async (id: string, approve: boolean) => {
    busyId.value = id;
    notice.value = null;
    try {
      await inboxResolveApproval(id, approve, approve ? undefined : "Rejected in Reply Zero review");
      notice.value = approve ? "Approval executed." : "Approval rejected (14-day cooldown set).";
      await loadToday();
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
      await loadToday();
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
      await inboxReleaseHeld(msg.id).catch(() => {});
      notice.value = `Sender ${msg.from_addr} added to inbound blocklist.`;
      await loadToday();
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
      notice.value = `Triage finished: ${res.scanned} scanned (${res.ai_triaged} AI, ${res.deterministic_triaged} pre-filtered), ${res.woken_snoozed} snoozed woken${
        res.skipped_cap > 0 ? `, ${res.skipped_cap} skipped by daily cap` : ""
      }.`;
      await loadToday();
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
      await loadToday();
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
      const updated = await inboxSetAgentConfig(jobsEnabledInput.value, dailyCapInput.value);
      if (today.value) {
        today.value = { ...today.value, config: updated };
      }
      notice.value = "Automation settings saved.";
    } catch (e: any) {
      notice.value = e?.message ?? "Failed to save settings.";
    } finally {
      savingConfig.value = false;
    }
  });

  const drafts = today.value?.agent_drafts ?? [];
  const approvals = today.value?.pending_approvals ?? [];
  const held = today.value?.held_messages ?? [];

  return (
    <div class="review-page">
      <div class="review-header">
        <div>
          <h1 class="review-title">
            <LuSparkles style="width:1.15rem;height:1.15rem;" />
            Reply Zero Review Queue
          </h1>
          <p class="review-subtitle">
            Review AI-drafted replies, tool approvals, held messages, and daily triage status.
          </p>
        </div>

        <div class="header-actions">
          <button
            type="button"
            class="btn"
            onClick$={() => nav("/dashboard/inbox/")}
          >
            <LuArrowLeft style="width:0.85rem;height:0.85rem;" />
            Back to Inbox
          </button>
          <button
            type="button"
            class="btn"
            disabled={scanningProposals.value}
            onClick$={handleScanProposals}
          >
            <LuSparkles style="width:0.85rem;height:0.85rem;" />
            {scanningProposals.value ? "Scanning…" : "Scan Proposals"}
          </button>
          <button
            type="button"
            class="btn btn-primary"
            disabled={runningTriage.value}
            onClick$={handleRunTriage}
          >
            <LuPlay style="width:0.85rem;height:0.85rem;" />
            {runningTriage.value ? "Running Triage…" : "Run Triage Now"}
          </button>
        </div>
      </div>

      {notice.value && <div class="toast-bar">{notice.value}</div>}

      <div class="kpi-strip">
        <div class="kpi-card">
          <span class="kpi-label">Needs Reply</span>
          <span class="kpi-value">{today.value?.needs_reply_count ?? 0}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Awaiting Reply</span>
          <span class="kpi-value">{today.value?.awaiting_count ?? 0}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Snoozed</span>
          <span class="kpi-value">{today.value?.snoozed_count ?? 0}</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Pending Review</span>
          <span class="kpi-value">{today.value?.total_pending_review ?? 0}</span>
        </div>
      </div>

      {today.value?.latest_digest?.output && (
        <div class="section-card">
          <div class="section-head">
            <h2 class="section-title">Latest Digest</h2>
            <span class="item-meta">
              {new Date(today.value.latest_digest.created_at * 1000).toLocaleString()}
            </span>
          </div>
          <div class="item-preview">{today.value.latest_digest.output}</div>
        </div>
      )}

      {/* Agent Drafts */}
      <div class="section-card">
        <div class="section-head">
          <h2 class="section-title">
            Agent Drafts
            <span class="badge-count">{drafts.length}</span>
          </h2>
        </div>

        {loading.value && !today.value ? (
          <div class="empty-state">Loading review queue…</div>
        ) : drafts.length === 0 ? (
          <div class="empty-state">Inbox review clear — no pending AI drafts.</div>
        ) : (
          drafts.map((d) => (
            <div key={d.id} class="item-card">
              <div class="item-row">
                <div>
                  <div class="item-subject">{d.subject || d.thread_subject || "(No subject)"}</div>
                  <div class="item-meta">
                    From: {d.from_addr} → To: {d.to_addrs}
                  </div>
                </div>
                <div class="item-actions">
                  <button
                    type="button"
                    class="btn btn-primary"
                    disabled={busyId.value === d.id}
                    onClick$={() => handleApproveDraft(d.id)}
                  >
                    <LuCheck style="width:0.85rem;height:0.85rem;" />
                    {busyId.value === d.id ? "Sending…" : "Approve & Send"}
                  </button>
                  <button
                    type="button"
                    class="btn btn-danger"
                    disabled={busyId.value === d.id}
                    onClick$={() => handleRejectDraft(d.id)}
                  >
                    <LuX style="width:0.85rem;height:0.85rem;" />
                    Reject
                  </button>
                </div>
              </div>
              {d.agent_summary && <div class="item-summary">{d.agent_summary}</div>}
              <div class="item-preview">{d.body_text || d.snippet || "(Empty draft)"}</div>
            </div>
          ))
        )}
      </div>

      {/* Pending Tool Approvals */}
      <div class="section-card">
        <div class="section-head">
          <h2 class="section-title">
            Tool Action Approvals
            <span class="badge-count">{approvals.length}</span>
          </h2>
        </div>
        {approvals.length === 0 ? (
          <div class="empty-state">No pending Inbox tool approvals.</div>
        ) : (
          approvals.map((a) => (
            <div key={a.id} class="item-card">
              <div class="item-row">
                <div>
                  <div class="item-subject">{a.title}</div>
                  <div class="item-meta">
                    {a.task_type || "inbox_action"} • {new Date(a.created_at * 1000).toLocaleString()}
                  </div>
                </div>
                <div class="item-actions">
                  <button
                    type="button"
                    class="btn btn-primary"
                    disabled={busyId.value === a.id}
                    onClick$={() => handleResolveApproval(a.id, true)}
                  >
                    <LuCheck style="width:0.85rem;height:0.85rem;" />
                    Approve
                  </button>
                  <button
                    type="button"
                    class="btn btn-danger"
                    disabled={busyId.value === a.id}
                    onClick$={() => handleResolveApproval(a.id, false)}
                  >
                    <LuX style="width:0.85rem;height:0.85rem;" />
                    Reject
                  </button>
                </div>
              </div>
              {a.input && <div class="item-preview">{a.input}</div>}
            </div>
          ))
        )}
      </div>

      {/* Held Messages */}
      <div class="section-card">
        <div class="section-head">
          <h2 class="section-title">
            <LuShieldAlert style="width:0.95rem;height:0.95rem;color:#d97706;" />
            Held Messages (Screening Gate)
            <span class="badge-count">{held.length}</span>
          </h2>
        </div>
        {held.length === 0 ? (
          <div class="empty-state">No suspicious or blocked messages awaiting screening review.</div>
        ) : (
          held.map((h) => (
            <div key={h.id} class="item-card">
              <div class="item-row">
                <div>
                  <div class="item-subject">
                    <span class="pill-warn">{h.screen_status}</span>{" "}
                    {h.subject || "(No subject)"}
                  </div>
                  <div class="item-meta">
                    From: {h.from_name ? `${h.from_name} <${h.from_addr}>` : h.from_addr} •{" "}
                    {new Date(h.received_at * 1000).toLocaleString()}
                  </div>
                </div>
                <div class="item-actions">
                  <button
                    type="button"
                    class="btn"
                    disabled={busyId.value === h.id}
                    onClick$={() => handleReleaseHeld(h.id)}
                  >
                    Release
                  </button>
                  <button
                    type="button"
                    class="btn btn-danger"
                    disabled={busyId.value === h.id}
                    onClick$={() => handleBlockSender(h)}
                  >
                    Block Sender
                  </button>
                </div>
              </div>
              {h.snippet && <div class="item-preview">{h.snippet}</div>}
            </div>
          ))
        )}
      </div>

      {/* Automation & LLM Cap Settings */}
      <div class="section-card">
        <div class="section-head">
          <h2 class="section-title">Automation &amp; Daily AI Budget</h2>
          <span class="item-meta">
            {today.value?.config.schedule_note || "Runs automatically while BusinessKit is open"}
          </span>
        </div>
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
            <span class="item-meta">
              ({today.value?.config.daily_llm_used ?? 0} used today)
            </span>
          </label>

          <button
            type="button"
            class="btn"
            disabled={savingConfig.value}
            onClick$={handleSaveConfig}
          >
            {savingConfig.value ? "Saving…" : "Save Settings"}
          </button>
        </div>
      </div>
    </div>
  );
});

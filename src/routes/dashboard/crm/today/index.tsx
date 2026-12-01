// src/routes/dashboard/crm/today/index.tsx
//
// WHAT:  Agent-first CRM "Today" view — due follow-ups, gone-quiet contacts/deals,
//        proposed deals, unpaid/overdue invoices, agent drafts, and pending approvals.
// HOW:   Pure Qwik SSG; fetches via safeInvoke (1500-2000ms) inside useVisibleTask$
//        tracking activeProfileId, backed by a module-level session cache.
//        Never mutates global AppContext signals inside tasks.
// FLOW:  CrmTabs -> Today -> crmGetToday / crmRunJobNow / ApprovalQueueSlideOver.

import { component$, $, useContext, useSignal, useStylesScoped$, useVisibleTask$ } from "@builder.io/qwik";
import { type DocumentHead, useNavigate } from "@builder.io/qwik-city";
import { LuPlay, LuCheck, LuX, LuClock, LuAlertCircle, LuSparkles, LuMail, LuShieldCheck } from "@qwikest/icons/lucide";
import { AppContext } from "~/lib/app-context";
import { crmGetToday, crmResolveApproval, crmRunJobNow, crmSetConfig, crmUpdateTask, safeInvoke } from "~/lib/ipc";
import { ApprovalQueueSlideOver } from "~/components/crm/ApprovalQueueSlideOver";
import { ContactDetailSlideOver } from "~/components/crm/ContactDetailSlideOver";
import { ContactDetails } from "~/components/crm/ContactDetails";
import type { ContactRow, CrmTodayPayload } from "~/lib/types";

const STYLES = `
  .today-page {
    flex: 1;
    width: 100%;
    padding: 2rem;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }
  .today-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 1rem;
  }
  .today-title { font-size: 1.375rem; font-weight: 700; color: var(--text-primary); margin: 0; }
  .today-sub { font-size: 0.8125rem; color: var(--text-secondary); margin-top: 0.2rem; }
  .today-actions { display: flex; align-items: center; gap: 0.625rem; flex-wrap: wrap; }
  .btn-ui {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    height: 2.15rem;
    padding: 0 0.875rem;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.8125rem;
    font-weight: 500;
    cursor: pointer;
  }
  .btn-ui:hover:not(:disabled) { border-color: var(--text-secondary); }
  .btn-ui:disabled { opacity: 0.55; cursor: not-allowed; }
  .btn-primary {
    background: var(--text-primary);
    color: var(--surface-1);
    border-color: var(--text-primary);
    font-weight: 600;
  }
  .today-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1.25rem;
  }
  @media (max-width: 1024px) {
    .today-grid { grid-template-columns: 1fr; }
    .today-page { padding: 1.25rem; }
  }
  .section-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 1.125rem;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
  .section-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
  }
  .section-title {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--text-primary);
  }
  .count-pill {
    font-size: 0.72rem;
    font-weight: 600;
    padding: 0.12rem 0.5rem;
    border-radius: 999px;
    background: var(--surface-3);
    border: 1px solid var(--border);
    color: var(--text-secondary);
  }
  .row-list { display: flex; flex-direction: column; gap: 0.5rem; }
  .row-item {
    background: var(--surface-3);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    padding: 0.75rem 0.875rem;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
  }
  .row-main { display: flex; flex-direction: column; gap: 0.2rem; min-width: 0; flex: 1; }
  .row-title { font-size: 0.85rem; font-weight: 600; color: var(--text-primary); }
  .row-sub { font-size: 0.78rem; color: var(--text-secondary); }
  .row-btns { display: flex; gap: 0.375rem; align-items: center; }
  .mini-btn {
    padding: 0.28rem 0.6rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.75rem;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
  }
  .mini-btn:hover { border-color: var(--text-secondary); }
  .empty-state {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 4rem 2rem;
    text-align: center;
    color: var(--text-secondary);
    font-size: 0.95rem;
  }
  .badge-overdue {
    color: #ef4444;
    background: rgba(239,68,68,0.12);
    border: 1px solid rgba(239,68,68,0.28);
    padding: 0.1rem 0.4rem;
    border-radius: 0.25rem;
    font-size: 0.7rem;
    font-weight: 600;
  }
`;

const crmTodaySessionCache: { profileId: string | null; payload: CrmTodayPayload | null } = {
  profileId: null,
  payload: null,
};

function fmtRelTime(ts?: number | null) {
  if (!ts) return "never";
  const d = new Date(ts > 1e11 ? ts : ts * 1000);
  return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default component$(() => {
  useStylesScoped$(STYLES);
  const ctx = useContext(AppContext);
  const nav = useNavigate();

  const todayData = useSignal<CrmTodayPayload | null>(null);
  const loading = useSignal(true);
  const runningJob = useSignal(false);
  const jobBanner = useSignal("");

  const approvalOpen = useSignal(false);
  const selectedContact = useSignal<ContactRow | null>(null);
  const detailOpen = useSignal(false);
  const editContact = useSignal<ContactRow | null>(null);

  const loadToday$ = $(async () => {
    const pid = ctx.activeProfileId.value || null;
    if (crmTodaySessionCache.payload && crmTodaySessionCache.profileId === pid) {
      todayData.value = crmTodaySessionCache.payload;
      loading.value = false;
    } else {
      loading.value = true;
    }
    const res = await crmGetToday();
    if (res) {
      todayData.value = res;
      crmTodaySessionCache.profileId = pid;
      crmTodaySessionCache.payload = res;
    }
    loading.value = false;
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    track(() => ctx.activeProfileId.value);
    await loadToday$();
  });

  const handleRunJobs$ = $(async () => {
    if (runningJob.value) return;
    runningJob.value = true;
    jobBanner.value = "";
    try {
      const summary = await crmRunJobNow("all");
      if (summary) {
        jobBanner.value = `Scanned ${summary.capture.scanned} mail items: ${summary.capture.activities_logged} logged, ${summary.capture.new_contact_proposals + summary.capture.deal_proposals} proposals, ${summary.drafts_created} drafts, ${summary.tasks_created} tasks.`;
      }
      await loadToday$();
    } finally {
      runningJob.value = false;
    }
  });

  const handleToggleJobs$ = $(async () => {
    const cur = todayData.value?.config.jobs_enabled ?? true;
    await crmSetConfig({ jobsEnabled: !cur });
    await loadToday$();
  });

  const handleMarkTaskDone$ = $(async (_e: Event, el: HTMLButtonElement) => {
    const id = el.getAttribute("data-id") || "";
    if (!id) return;
    await crmUpdateTask(id, { status: "done" });
    await loadToday$();
  });

  const handleQuickApprove$ = $(async (_e: Event, el: HTMLButtonElement) => {
    const id = el.getAttribute("data-id") || "";
    const approve = el.getAttribute("data-approve") === "true";
    if (!id) return;
    await crmResolveApproval(id, approve);
    await loadToday$();
  });

  const handleOpenContact$ = $(async (_e: Event, el: HTMLButtonElement) => {
    const cid = el.getAttribute("data-contact-id") || "";
    if (!cid) return;
    const contact = await safeInvoke<ContactRow | null>("get_contact", { contactId: cid }, null);
    if (contact) {
      selectedContact.value = contact;
      detailOpen.value = true;
    }
  });

  const handleOpenInbox$ = $(() => {
    nav("/dashboard/inbox/");
  });

  const d = todayData.value;
  const nothingNeedsYou =
    d !== null &&
    d.due_followups.length === 0 &&
    d.gone_quiet.length === 0 &&
    d.proposed_deals.length === 0 &&
    d.unpaid_invoices.length === 0 &&
    d.pending_approvals.length === 0 &&
    d.agent_drafts.length === 0;

  return (
    <div class="today-page">
      <div class="today-header">
        <div>
          <h1 class="today-title">Today</h1>
          <div class="today-sub">
            Proactive CRM agent runs while BusinessKit is open · Last run: {fmtRelTime(d?.config.last_run_at)}
          </div>
        </div>
        <div class="today-actions">
          <button type="button" class="btn-ui" onClick$={handleToggleJobs$}>
            Auto-jobs: {d?.config.jobs_enabled === false ? "Off" : "On"}
          </button>
          <button
            type="button"
            class="btn-ui"
            onClick$={() => { approvalOpen.value = true; }}
          >
            <LuShieldCheck style="width:15px;height:15px;" />
            Approvals ({d?.pending_approvals.length || 0})
          </button>
          <button
            type="button"
            class="btn-ui btn-primary"
            disabled={runningJob.value}
            onClick$={handleRunJobs$}
          >
            <LuPlay style="width:14px;height:14px;" />
            {runningJob.value ? "Running..." : "Run Jobs Now"}
          </button>
        </div>
      </div>

      {jobBanner.value && (
        <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:0.5rem;padding:0.75rem 1rem;font-size:0.8125rem;color:var(--text-primary);">
          {jobBanner.value}
        </div>
      )}

      {loading.value && !d ? (
        <div class="empty-state">Loading CRM Today...</div>
      ) : nothingNeedsYou ? (
        <div class="empty-state">
          <LuSparkles style="width:28px;height:28px;margin:0 auto 0.625rem;display:block;opacity:0.65;" />
          Nothing needs you today
        </div>
      ) : d ? (
        <div class="today-grid">
          {/* 1. Due Follow-ups */}
          <div class="section-card">
            <div class="section-head">
              <span class="section-title">
                <LuClock style="width:15px;height:15px;" />
                Due Follow-ups
              </span>
              <span class="count-pill">{d.due_followups.length}</span>
            </div>
            {d.due_followups.length === 0 ? (
              <div class="row-sub">No follow-ups due today.</div>
            ) : (
              <div class="row-list">
                {d.due_followups.map((t) => (
                  <div class="row-item" key={t.id}>
                    <div class="row-main">
                      <div class="row-title">
                        {t.title}{" "}
                        {t.is_overdue && <span class="badge-overdue">Overdue</span>}
                      </div>
                      <div class="row-sub">
                        {t.contact_name || "General task"} · Priority: {t.priority}
                      </div>
                    </div>
                    <div class="row-btns">
                      {t.contact_id && (
                        <button type="button" class="mini-btn" data-contact-id={t.contact_id} onClick$={handleOpenContact$}>
                          Open
                        </button>
                      )}
                      <button type="button" class="mini-btn" data-id={t.id} onClick$={handleMarkTaskDone$}>
                        <LuCheck style="width:12px;height:12px;" /> Done
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 2. Gone Quiet */}
          <div class="section-card">
            <div class="section-head">
              <span class="section-title">
                <LuAlertCircle style="width:15px;height:15px;" />
                Gone Quiet ({d.config.stale_days}+ days)
              </span>
              <span class="count-pill">{d.gone_quiet.length}</span>
            </div>
            {d.gone_quiet.length === 0 ? (
              <div class="row-sub">No silent contacts or stale deals.</div>
            ) : (
              <div class="row-list">
                {d.gone_quiet.map((q) => (
                  <div class="row-item" key={`${q.kind}_${q.id}`}>
                    <div class="row-main">
                      <div class="row-title">{q.title}</div>
                      <div class="row-sub">
                        {q.kind === "deal" ? "Deal" : "Contact"}
                        {q.subtitle ? ` · ${q.subtitle}` : ""} · {q.days_silent}d quiet
                      </div>
                    </div>
                    <div class="row-btns">
                      <button type="button" class="mini-btn" data-contact-id={q.contact_id} onClick$={handleOpenContact$}>
                        View
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Proposed Deals */}
          <div class="section-card">
            <div class="section-head">
              <span class="section-title">
                <LuSparkles style="width:15px;height:15px;" />
                Proposed Deals & Stage Updates
              </span>
              <span class="count-pill">{d.proposed_deals.length}</span>
            </div>
            {d.proposed_deals.length === 0 ? (
              <div class="row-sub">No deal proposals awaiting approval.</div>
            ) : (
              <div class="row-list">
                {d.proposed_deals.map((p) => (
                  <div class="row-item" key={p.id}>
                    <div class="row-main">
                      <div class="row-title">{p.title}</div>
                      <div class="row-sub">{p.reason}</div>
                    </div>
                    <div class="row-btns">
                      <button type="button" class="mini-btn" data-id={p.id} data-approve="true" onClick$={handleQuickApprove$}>
                        <LuCheck style="width:12px;height:12px;" /> Approve
                      </button>
                      <button type="button" class="mini-btn" data-id={p.id} data-approve="false" onClick$={handleQuickApprove$}>
                        <LuX style="width:12px;height:12px;" /> Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 4. Unpaid & Overdue Invoices */}
          <div class="section-card">
            <div class="section-head">
              <span class="section-title">Unpaid Invoices</span>
              <span class="count-pill">{d.unpaid_invoices.length}</span>
            </div>
            {d.unpaid_invoices.length === 0 ? (
              <div class="row-sub">All client invoices are settled.</div>
            ) : (
              <div class="row-list">
                {d.unpaid_invoices.map((inv) => (
                  <div class="row-item" key={`${inv.source}_${inv.id}`}>
                    <div class="row-main">
                      <div class="row-title">
                        {inv.invoice_number} · {inv.amount_display}{" "}
                        {inv.days_past_due > 0 && <span class="badge-overdue">{inv.days_past_due}d overdue</span>}
                      </div>
                      <div class="row-sub">{inv.contact_name}</div>
                    </div>
                    <div class="row-btns">
                      {inv.contact_id && (
                        <button type="button" class="mini-btn" data-contact-id={inv.contact_id} onClick$={handleOpenContact$}>
                          Contact
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 5. Agent Drafts & All Approvals */}
          <div class="section-card" style="grid-column: 1 / -1;">
            <div class="section-head">
              <span class="section-title">
                <LuMail style="width:15px;height:15px;" />
                Pending Approvals ({d.pending_approvals.length}) & Saved Agent Drafts ({d.agent_drafts.length})
              </span>
              <div class="row-btns">
                <button type="button" class="mini-btn" onClick$={() => { approvalOpen.value = true; }}>
                  Review Approvals
                </button>
                <button type="button" class="mini-btn" onClick$={handleOpenInbox$}>
                  Open Inbox Drafts
                </button>
              </div>
            </div>
            {d.agent_drafts.length === 0 ? (
              <div class="row-sub">
                {d.pending_approvals.length > 0
                  ? `${d.pending_approvals.length} pending proposal(s) waiting in the Approval Queue.`
                  : "No unsent agent drafts in Inbox."}
              </div>
            ) : (
              <div class="row-list">
                {d.agent_drafts.map((dr) => (
                  <div class="row-item" key={dr.message_id}>
                    <div class="row-main">
                      <div class="row-title">{dr.subject || "(No subject)"}</div>
                      <div class="row-sub">To: {dr.to_addrs} · {dr.snippet || ""}</div>
                    </div>
                    <button type="button" class="mini-btn" onClick$={handleOpenInbox$}>
                      Review in Inbox
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      <ApprovalQueueSlideOver
        open={approvalOpen}
        items={d?.pending_approvals || []}
        onResolved$={loadToday$}
      />
      <ContactDetailSlideOver
        contact={selectedContact.value}
        open={detailOpen}
        onEdit$={$((c: ContactRow) => { editContact.value = c; })}
        onUpdated$={loadToday$}
      />
      <ContactDetails
        contact={editContact.value}
        isOpen={editContact.value !== null}
        onClose$={$(() => { editContact.value = null; })}
      />
    </div>
  );
});

export const head: DocumentHead = {
  title: "Today - CRM",
};

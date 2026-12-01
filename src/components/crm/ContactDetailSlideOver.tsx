// src/components/crm/ContactDetailSlideOver.tsx
//
// WHAT:  SlideOver inspector for a CRM contact (replaces parametric routes).
// HOW:   Fetches activities, tasks, notes, and deals via safeInvoke IPC when opened.
//        Renders the activity timeline with author chips (you, agent, rule, external),
//        source thread links into /dashboard/inbox/ via useNavigate(), and a paste-in
//        "Log Meeting Notes" workflow (crm_log_meeting_notes).
// FLOW:  Contacts / Today -> select contact -> ContactDetailSlideOver -> IPC reads & writes.

import { component$, $, useSignal, useStylesScoped$, useTask$, type Signal, type PropFunction } from "@builder.io/qwik";
import { useNavigate } from "@builder.io/qwik-city";
import { LuMail, LuPhone, LuBuilding2, LuFileText, LuCheckSquare, LuExternalLink, LuPencil, LuPlus } from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import { crmListActivities, crmListNotes, crmListTasks, crmLogMeetingNotes, crmUpdateTask, safeInvoke } from "~/lib/ipc";
import type { ContactRow, CrmActivityItem, CrmNoteItem, CrmTaskItem, DealRow } from "~/lib/types";

const STYLES = `
  .cd-wrap { display: flex; flex-direction: column; gap: 1.25rem; }
  .cd-header-card {
    background: var(--surface-3);
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
  }
  .cd-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.75rem; flex-wrap: wrap; }
  .cd-name { font-size: 1.125rem; font-weight: 700; color: var(--text-primary); }
  .cd-meta { display: flex; flex-wrap: wrap; gap: 0.75rem; font-size: 0.8125rem; color: var(--text-secondary); }
  .cd-meta-item { display: inline-flex; align-items: center; gap: 0.35rem; }
  .cd-btn-row { display: flex; gap: 0.5rem; flex-wrap: wrap; }
  .cd-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.35rem 0.7rem;
    border-radius: 0.4rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.78rem;
    font-weight: 500;
    cursor: pointer;
  }
  .cd-btn:hover { border-color: var(--text-secondary); }
  .cd-btn-primary {
    background: var(--text-primary);
    color: var(--surface-1);
    border-color: var(--text-primary);
  }
  .cd-tabs {
    display: flex;
    gap: 0.25rem;
    background: var(--surface-3);
    padding: 0.25rem;
    border-radius: 0.5rem;
  }
  .cd-tab {
    flex: 1;
    padding: 0.4rem 0.6rem;
    border: none;
    border-radius: 0.375rem;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.8rem;
    font-weight: 500;
    cursor: pointer;
  }
  .cd-tab[data-active="true"] {
    background: var(--surface-2);
    color: var(--text-primary);
  }
  .cd-list { display: flex; flex-direction: column; gap: 0.625rem; }
  .cd-item {
    background: var(--surface-3);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    padding: 0.75rem 0.875rem;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }
  .cd-item-head { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
  .cd-item-title { font-size: 0.85rem; font-weight: 600; color: var(--text-primary); }
  .cd-chip {
    font-size: 0.68rem;
    font-weight: 700;
    text-transform: uppercase;
    padding: 0.12rem 0.45rem;
    border-radius: 0.25rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-secondary);
  }
  .cd-chip[data-author="agent"] { color: #f97316; border-color: rgba(249,115,22,0.35); background: rgba(249,115,22,0.1); }
  .cd-chip[data-author="rule"] { color: #6366f1; border-color: rgba(99,102,241,0.35); background: rgba(99,102,241,0.1); }
  .cd-chip[data-author="you"], .cd-chip[data-author="human"] { color: #22c55e; border-color: rgba(34,197,94,0.35); background: rgba(34,197,94,0.1); }
  .cd-body { font-size: 0.8125rem; color: var(--text-secondary); line-height: 1.45; white-space: pre-wrap; }
  .cd-thread-link {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    font-size: 0.75rem;
    color: var(--accent);
    background: none;
    border: none;
    padding: 0;
    cursor: pointer;
    width: fit-content;
  }
  .cd-meeting-box {
    background: var(--surface-3);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    padding: 0.875rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .cd-input, .cd-textarea {
    width: 100%;
    box-sizing: border-box;
    padding: 0.5rem 0.75rem;
    border-radius: 0.4rem;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-primary);
    font-size: 0.825rem;
    font-family: inherit;
  }
  .cd-textarea { min-height: 100px; resize: vertical; }
  .cd-empty { text-align: center; padding: 2rem 1rem; color: var(--text-secondary); font-size: 0.825rem; }
`;

function fmtTs(ts?: number | null) {
  if (!ts) return "—";
  const d = new Date(ts > 1e11 ? ts : ts * 1000);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export const ContactDetailSlideOver = component$((props: {
  contact: ContactRow | null;
  open: Signal<boolean>;
  onEdit$: PropFunction<(contact: ContactRow) => void>;
  onUpdated$: PropFunction<() => void>;
}) => {
  useStylesScoped$(STYLES);
  const nav = useNavigate();

  const activeTab = useSignal<"timeline" | "deals" | "tasks" | "notes">("timeline");
  const loading = useSignal(false);
  const activities = useSignal<CrmActivityItem[]>([]);
  const deals = useSignal<DealRow[]>([]);
  const tasks = useSignal<CrmTaskItem[]>([]);
  const notes = useSignal<CrmNoteItem[]>([]);

  const showMeetingForm = useSignal(false);
  const meetingTitle = useSignal("");
  const meetingText = useSignal("");
  const savingMeeting = useSignal(false);

  const openSignal = useSignal(props.open.value);
  useTask$(async ({ track }) => {
    const isOpen = track(() => props.open.value);
    const contactId = track(() => props.contact?.id || null);
    openSignal.value = isOpen;
    if (!isOpen || !contactId) return;

    loading.value = true;
    try {
      const [acts, dl, ts, nts] = await Promise.all([
        crmListActivities(contactId, 40),
        safeInvoke<DealRow[]>("list_deals", { contactId }, []),
        crmListTasks({ contactId }),
        crmListNotes(contactId),
      ]);
      activities.value = acts || [];
      deals.value = dl || [];
      tasks.value = ts || [];
      notes.value = nts || [];
    } finally {
      loading.value = false;
    }
  });

  const handleClose$ = $(() => {
    props.open.value = false;
  });

  const handleTabClick$ = $((_e: Event, el: HTMLButtonElement) => {
    const t = el.getAttribute("data-tab") as "timeline" | "deals" | "tasks" | "notes";
    if (t) activeTab.value = t;
  });

  const handleOpenThread$ = $((_e: Event, el: HTMLButtonElement) => {
    const tid = el.getAttribute("data-thread-id") || "";
    if (!tid) return;
    props.open.value = false;
    nav(`/dashboard/inbox/?thread=${encodeURIComponent(tid)}`);
  });

  const handleCompleteTask$ = $(async (_e: Event, el: HTMLButtonElement) => {
    const tid = el.getAttribute("data-task-id") || "";
    if (!tid || !props.contact) return;
    await crmUpdateTask(tid, { status: "done" });
    tasks.value = await crmListTasks({ contactId: props.contact.id });
    await props.onUpdated$();
  });

  const handleEditClick$ = $(() => {
    if (props.contact) {
      props.open.value = false;
      props.onEdit$(props.contact);
    }
  });

  const handleSaveMeeting$ = $(async () => {
    if (!props.contact || !meetingText.value.trim() || savingMeeting.value) return;
    savingMeeting.value = true;
    try {
      await crmLogMeetingNotes({
        contactId: props.contact.id,
        title: meetingTitle.value.trim() || undefined,
        notesText: meetingText.value.trim(),
      });
      meetingTitle.value = "";
      meetingText.value = "";
      showMeetingForm.value = false;
      const [acts, ts, nts] = await Promise.all([
        crmListActivities(props.contact.id, 40),
        crmListTasks({ contactId: props.contact.id }),
        crmListNotes(props.contact.id),
      ]);
      activities.value = acts;
      tasks.value = ts;
      notes.value = nts;
      await props.onUpdated$();
    } finally {
      savingMeeting.value = false;
    }
  });

  const c = props.contact;
  const fullName = c ? `${c.first_name} ${c.last_name || ""}`.trim() : "Contact";

  return (
    <SlideOver
      open={openSignal}
      title={fullName}
      subtitle={c?.company || c?.email || "CRM Contact"}
      width="560px"
      icon="users"
      onClose$={handleClose$}
    >
      {!c ? null : (
        <div class="cd-wrap">
          <div class="cd-header-card">
            <div class="cd-top">
              <div>
                <div class="cd-name">{fullName}</div>
                <div class="cd-meta" style="margin-top:0.25rem;">
                  {c.email && (
                    <span class="cd-meta-item">
                      <LuMail style="width:13px;height:13px;" /> {c.email}
                    </span>
                  )}
                  {c.phone && (
                    <span class="cd-meta-item">
                      <LuPhone style="width:13px;height:13px;" /> {c.phone}
                    </span>
                  )}
                  {c.company && (
                    <span class="cd-meta-item">
                      <LuBuilding2 style="width:13px;height:13px;" /> {c.company}
                    </span>
                  )}
                </div>
              </div>
              <span class="cd-chip">{c.status}</span>
            </div>

            <div class="cd-btn-row">
              <button
                type="button"
                class="cd-btn cd-btn-primary"
                onClick$={() => { showMeetingForm.value = !showMeetingForm.value; }}
              >
                <LuPlus style="width:13px;height:13px;" />
                Log Meeting Notes
              </button>
              <button type="button" class="cd-btn" onClick$={handleEditClick$}>
                <LuPencil style="width:13px;height:13px;" />
                Edit Fields
              </button>
            </div>
          </div>

          {showMeetingForm.value && (
            <div class="cd-meeting-box">
              <div style="font-size:0.82rem;font-weight:600;color:var(--text-primary);">
                Paste Meeting Notes
              </div>
              <input
                type="text"
                class="cd-input"
                placeholder="Meeting title (optional)"
                value={meetingTitle.value}
                onInput$={(e) => { meetingTitle.value = (e.target as HTMLInputElement).value; }}
              />
              <textarea
                class="cd-textarea"
                placeholder="Paste notes... Lines starting with '- [ ]', 'TODO:', or 'Next step:' automatically create follow-up tasks."
                value={meetingText.value}
                onInput$={(e) => { meetingText.value = (e.target as HTMLTextAreaElement).value; }}
              />
              <div style="display:flex;gap:0.5rem;justify-content:flex-end;">
                <button type="button" class="cd-btn" onClick$={() => { showMeetingForm.value = false; }}>
                  Cancel
                </button>
                <button
                  type="button"
                  class="cd-btn cd-btn-primary"
                  disabled={savingMeeting.value}
                  onClick$={handleSaveMeeting$}
                >
                  {savingMeeting.value ? "Saving..." : "Summarize & Save"}
                </button>
              </div>
            </div>
          )}

          <div class="cd-tabs">
            <button type="button" class="cd-tab" data-tab="timeline" data-active={activeTab.value === "timeline"} onClick$={handleTabClick$}>
              Timeline ({activities.value.length})
            </button>
            <button type="button" class="cd-tab" data-tab="deals" data-active={activeTab.value === "deals"} onClick$={handleTabClick$}>
              Deals ({deals.value.length})
            </button>
            <button type="button" class="cd-tab" data-tab="tasks" data-active={activeTab.value === "tasks"} onClick$={handleTabClick$}>
              Tasks ({tasks.value.length})
            </button>
            <button type="button" class="cd-tab" data-tab="notes" data-active={activeTab.value === "notes"} onClick$={handleTabClick$}>
              Notes ({notes.value.length})
            </button>
          </div>

          {loading.value ? (
            <div class="cd-empty">Loading contact details...</div>
          ) : activeTab.value === "timeline" ? (
            activities.value.length === 0 ? (
              <div class="cd-empty">No activity logged yet.</div>
            ) : (
              <div class="cd-list">
                {activities.value.map((act) => (
                  <div class="cd-item" key={act.id}>
                    <div class="cd-item-head">
                      <span class="cd-item-title">
                        {act.subject || act.activity_type}
                      </span>
                      <div style="display:flex;align-items:center;gap:0.4rem;">
                        <span class="cd-chip" data-author={act.author}>{act.author}</span>
                        <span style="font-size:0.72rem;color:var(--text-secondary);">
                          {fmtTs(act.occurred_at)}
                        </span>
                      </div>
                    </div>
                    {act.summary && <div class="cd-body">{act.summary}</div>}
                    {act.source_thread_id && (
                      <button
                        type="button"
                        class="cd-thread-link"
                        data-thread-id={act.source_thread_id}
                        onClick$={handleOpenThread$}
                      >
                        <LuExternalLink style="width:12px;height:12px;" />
                        Open source thread
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )
          ) : activeTab.value === "deals" ? (
            deals.value.length === 0 ? (
              <div class="cd-empty">No deals linked to this contact.</div>
            ) : (
              <div class="cd-list">
                {deals.value.map((d) => (
                  <div class="cd-item" key={d.id}>
                    <div class="cd-item-head">
                      <span class="cd-item-title">{d.title}</span>
                      <span class="cd-chip">{d.stage}</span>
                    </div>
                    <div class="cd-body">
                      {(d.currency || "usd").toUpperCase()} {((d.value_cents || 0) / 100).toFixed(2)} · Prob {d.probability}%
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : activeTab.value === "tasks" ? (
            tasks.value.length === 0 ? (
              <div class="cd-empty">No tasks for this contact.</div>
            ) : (
              <div class="cd-list">
                {tasks.value.map((t) => (
                  <div class="cd-item" key={t.id}>
                    <div class="cd-item-head">
                      <span class="cd-item-title">{t.title}</span>
                      <span class="cd-chip">{t.status}</span>
                    </div>
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                      <span style="font-size:0.75rem;color:var(--text-secondary);">
                        Due: {fmtTs(t.due_at)} · Priority: {t.priority}
                      </span>
                      {t.status === "open" && (
                        <button
                          type="button"
                          class="cd-btn"
                          data-task-id={t.id}
                          onClick$={handleCompleteTask$}
                        >
                          <LuCheckSquare style="width:12px;height:12px;" /> Mark Done
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : notes.value.length === 0 ? (
            <div class="cd-empty">No notes yet.</div>
          ) : (
            <div class="cd-list">
              {notes.value.map((n) => (
                <div class="cd-item" key={n.id}>
                  <div class="cd-item-head">
                    <span class="cd-item-title">
                      <LuFileText style="width:13px;height:13px;display:inline;margin-right:4px;" />
                      {fmtTs(n.created_at)}
                    </span>
                    {n.pinned && <span class="cd-chip">Pinned</span>}
                  </div>
                  <div class="cd-body">{n.body}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </SlideOver>
  );
});

// src/components/crm/DealDetailSlideOver.tsx
//
// WHAT:  SlideOver inspector for a CRM deal (replaces parametric routes).
// HOW:   Displays deal value, stage selector, contact summary, and linked activities
//        with author chips and source thread navigation via useNavigate().
// FLOW:  Deals Kanban / Today -> click deal -> DealDetailSlideOver -> IPC updates.

import { component$, $, useSignal, useStylesScoped$, useTask$, type Signal, type PropFunction } from "@builder.io/qwik";
import { useNavigate } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import { LuExternalLink } from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import { crmListActivities } from "~/lib/ipc";
import type { ContactRow, CrmActivityItem, DealRow } from "~/lib/types";

const STYLES = `
  .dd-wrap { display: flex; flex-direction: column; gap: 1.25rem; }
  .dd-card {
    background: var(--surface-3);
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.65rem;
  }
  .dd-row { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; font-size: 0.85rem; }
  .dd-lbl { color: var(--text-secondary); }
  .dd-val { color: var(--text-primary); font-weight: 600; }
  .dd-select {
    padding: 0.4rem 0.7rem;
    border-radius: 0.4rem;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-primary);
    font-size: 0.825rem;
  }
  .dd-list { display: flex; flex-direction: column; gap: 0.625rem; }
  .dd-act {
    background: var(--surface-3);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    padding: 0.75rem;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }
  .dd-chip {
    font-size: 0.68rem;
    font-weight: 700;
    text-transform: uppercase;
    padding: 0.12rem 0.45rem;
    border-radius: 0.25rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-secondary);
  }
  .dd-chip[data-author="agent"] { color: #f97316; border-color: rgba(249,115,22,0.35); background: rgba(249,115,22,0.1); }
  .dd-chip[data-author="rule"] { color: #6366f1; border-color: rgba(99,102,241,0.35); background: rgba(99,102,241,0.1); }
  .dd-chip[data-author="you"], .dd-chip[data-author="human"] { color: #22c55e; border-color: rgba(34,197,94,0.35); background: rgba(34,197,94,0.1); }
  .dd-thread-link {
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
`;

export const DealDetailSlideOver = component$((props: {
  deal: DealRow | null;
  contact: ContactRow | null;
  open: Signal<boolean>;
  onUpdated$: PropFunction<() => void>;
}) => {
  useStylesScoped$(STYLES);
  const nav = useNavigate();
  const activities = useSignal<CrmActivityItem[]>([]);
  const updating = useSignal(false);

  const openSignal = useSignal(props.open.value);
  useTask$(async ({ track }) => {
    const isOpen = track(() => props.open.value);
    const dealId = track(() => props.deal?.id || null);
    const contactId = track(() => props.deal?.contact_id || null);
    openSignal.value = isOpen;
    if (!isOpen || !dealId || !contactId) return;

    const all = await crmListActivities(contactId, 30);
    activities.value = all.filter((a) => !a.deal_id || a.deal_id === dealId);
  });

  const handleClose$ = $(() => {
    props.open.value = false;
  });

  const handleStageChange$ = $(async (e: Event) => {
    if (!props.deal || updating.value) return;
    const stage = (e.target as HTMLSelectElement).value;
    updating.value = true;
    try {
      await invoke("update_deal_stage", {
        dealId: props.deal.id,
        stage,
        lostReason: null,
      });
      await props.onUpdated$();
    } finally {
      updating.value = false;
    }
  });

  const handleOpenThread$ = $((_e: Event, el: HTMLButtonElement) => {
    const tid = el.getAttribute("data-thread-id") || "";
    if (!tid) return;
    props.open.value = false;
    nav(`/dashboard/inbox/?thread=${encodeURIComponent(tid)}`);
  });

  const d = props.deal;
  const c = props.contact;

  return (
    <SlideOver
      open={openSignal}
      title={d?.title || "Deal Details"}
      subtitle={c ? `${c.first_name} ${c.last_name || ""}`.trim() : "CRM Deal"}
      width="500px"
      icon="package"
      onClose$={handleClose$}
    >
      {!d ? null : (
        <div class="dd-wrap">
          <div class="dd-card">
            <div class="dd-row">
              <span class="dd-lbl">Value</span>
              <span class="dd-val">
                {(d.currency || "usd").toUpperCase()} {((d.value_cents || 0) / 100).toFixed(2)}
              </span>
            </div>
            <div class="dd-row">
              <span class="dd-lbl">Stage</span>
              <select class="dd-select" value={d.stage} disabled={updating.value} onChange$={handleStageChange$}>
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="proposal">Proposal</option>
                <option value="negotiation">Negotiation</option>
                <option value="won">Won</option>
                <option value="lost">Lost</option>
              </select>
            </div>
            <div class="dd-row">
              <span class="dd-lbl">Probability</span>
              <span class="dd-val">{d.probability || 0}%</span>
            </div>
            {d.notes && (
              <div style="font-size:0.8125rem;color:var(--text-secondary);padding-top:0.5rem;border-top:1px solid var(--border);white-space:pre-wrap;">
                {d.notes}
              </div>
            )}
          </div>

          <div style="font-size:0.8rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-secondary);">
            Activity Timeline
          </div>

          {activities.value.length === 0 ? (
            <div style="color:var(--text-secondary);font-size:0.825rem;">No activity recorded for this deal yet.</div>
          ) : (
            <div class="dd-list">
              {activities.value.map((act) => (
                <div class="dd-act" key={act.id}>
                  <div class="dd-row">
                    <span class="dd-val">{act.subject || act.activity_type}</span>
                    <span class="dd-chip" data-author={act.author}>{act.author}</span>
                  </div>
                  {act.summary && (
                    <div style="font-size:0.8rem;color:var(--text-secondary);">{act.summary}</div>
                  )}
                  {act.source_thread_id && (
                    <button
                      type="button"
                      class="dd-thread-link"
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
          )}
        </div>
      )}
    </SlideOver>
  );
});

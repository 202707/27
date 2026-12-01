// src/components/crm/ApprovalQueueSlideOver.tsx
//
// WHAT:  SlideOver panel showing pending CRM agent approval proposals.
// HOW:   Displays each proposed write with what will happen, why (reason), source links,
//        and Approve / Reject buttons. Uses data-* attributes + e.currentTarget to prevent
//        Qwik closure serialization issues (Code 14).
// FLOW:  CRM Today / Contacts -> open ApprovalQueueSlideOver -> crmResolveApproval IPC -> refresh.

import { component$, $, useSignal, useStylesScoped$, useTask$, type Signal, type PropFunction } from "@builder.io/qwik";
import { LuCheck, LuX, LuSparkles } from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import { crmResolveApproval } from "~/lib/ipc";
import type { CrmApprovalItem } from "~/lib/types";

const STYLES = `
  .apr-list { display: flex; flex-direction: column; gap: 0.875rem; }
  .apr-card {
    background: var(--surface-3);
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .apr-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.5rem; }
  .apr-title { font-size: 0.9rem; font-weight: 600; color: var(--text-primary); }
  .apr-action {
    font-size: 0.7rem;
    font-weight: 600;
    padding: 0.15rem 0.5rem;
    border-radius: 0.25rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    color: var(--text-secondary);
    white-space: nowrap;
  }
  .apr-reason { font-size: 0.8125rem; color: var(--text-secondary); line-height: 1.45; }
  .apr-sources { display: flex; flex-wrap: wrap; gap: 0.375rem; }
  .apr-source-chip {
    font-size: 0.72rem;
    color: var(--text-secondary);
    background: var(--surface-2);
    border: 1px solid var(--border);
    padding: 0.125rem 0.45rem;
    border-radius: 0.25rem;
  }
  .apr-actions { display: flex; gap: 0.5rem; margin-top: 0.375rem; }
  .btn-approve {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.4rem 0.85rem;
    border-radius: 0.4rem;
    border: none;
    background: var(--text-primary);
    color: var(--surface-1);
    font-size: 0.8rem;
    font-weight: 600;
    cursor: pointer;
  }
  .btn-approve:disabled { opacity: 0.5; cursor: not-allowed; }
  .btn-reject {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.4rem 0.85rem;
    border-radius: 0.4rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-secondary);
    font-size: 0.8rem;
    font-weight: 500;
    cursor: pointer;
  }
  .btn-reject:hover { color: var(--text-primary); border-color: var(--text-secondary); }
  .btn-reject:disabled { opacity: 0.5; cursor: not-allowed; }
  .apr-empty {
    text-align: center;
    padding: 3rem 1rem;
    color: var(--text-secondary);
    font-size: 0.875rem;
  }
  .apr-error {
    background: rgba(239,68,68,0.12);
    border: 1px solid rgba(239,68,68,0.3);
    color: var(--error);
    padding: 0.625rem 0.875rem;
    border-radius: 0.5rem;
    font-size: 0.8125rem;
    margin-bottom: 0.75rem;
  }
`;

export const ApprovalQueueSlideOver = component$((props: {
  open: Signal<boolean>;
  items: CrmApprovalItem[];
  onResolved$: PropFunction<() => void>;
}) => {
  useStylesScoped$(STYLES);
  const busyId = useSignal<string | null>(null);
  const errMsg = useSignal<string>("");

  const openSignal = useSignal(props.open.value);
  useTask$(({ track }) => {
    openSignal.value = track(() => props.open.value);
  });

  const handleClose$ = $(() => {
    props.open.value = false;
  });

  const handleResolveClick$ = $(async (_e: Event, el: HTMLButtonElement) => {
    const id = el.getAttribute("data-id") || "";
    const approve = el.getAttribute("data-approve") === "true";
    if (!id || busyId.value) return;

    busyId.value = id;
    errMsg.value = "";
    try {
      await crmResolveApproval(id, approve);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("agent-notifications-updated"));
      }
      await props.onResolved$();
    } catch (err: any) {
      errMsg.value = err?.message || String(err);
    } finally {
      busyId.value = null;
    }
  });

  return (
    <SlideOver
      open={openSignal}
      title="CRM Approval Queue"
      subtitle="Proposed writes require your confirmation"
      width="520px"
      icon="flame"
      onClose$={handleClose$}
    >
      {errMsg.value && <div class="apr-error">{errMsg.value}</div>}

      {props.items.length === 0 ? (
        <div class="apr-empty">
          <LuSparkles style="width:24px;height:24px;margin:0 auto 0.5rem;display:block;opacity:0.6;" />
          No pending approvals right now.
        </div>
      ) : (
        <div class="apr-list">
          {props.items.map((item) => (
            <div class="apr-card" key={item.id}>
              <div class="apr-head">
                <div class="apr-title">{item.title}</div>
                <span class="apr-action">{item.action}</span>
              </div>
              {item.reason && <div class="apr-reason">{item.reason}</div>}
              {item.sources && item.sources.length > 0 && (
                <div class="apr-sources">
                  {item.sources.map((src) => (
                    <span class="apr-source-chip" key={src}>{src}</span>
                  ))}
                </div>
              )}
              <div class="apr-actions">
                <button
                  type="button"
                  class="btn-approve"
                  data-id={item.id}
                  data-approve="true"
                  disabled={busyId.value === item.id}
                  onClick$={handleResolveClick$}
                >
                  <LuCheck style="width:14px;height:14px;" />
                  {busyId.value === item.id ? "Applying..." : "Approve"}
                </button>
                <button
                  type="button"
                  class="btn-reject"
                  data-id={item.id}
                  data-approve="false"
                  disabled={busyId.value === item.id}
                  onClick$={handleResolveClick$}
                >
                  <LuX style="width:14px;height:14px;" />
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </SlideOver>
  );
});

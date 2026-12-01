// Social DM Sequences, Branching Steps, Opt-out Compliance & Broadcasts (/dashboard/social/sequences/).
import { $, component$, useContext, useSignal, useStylesScoped$, useVisibleTask$ } from "@builder.io/qwik";
import { type DocumentHead } from "@builder.io/qwik-city";
import { SocialContext } from "../layout";
import {
  socialApproveBroadcast,
  socialDeleteBroadcast,
  socialDeleteSequence,
  socialDeleteSequenceStep,
  socialListBroadcasts,
  socialListSequenceEnrollments,
  socialListSequences,
  socialOptOutSequenceEnrollment,
  socialSaveSequenceStep,
  socialSetSequenceStatus,
  socialUpsertBroadcast,
  socialUpsertSequence,
} from "~/lib/ipc";
import type {
  SocialBroadcastRow,
  SocialSequenceEnrollmentRow,
  SocialSequenceRow,
} from "~/lib/types";

const STYLES = `
  .seq-layout { display: grid; grid-template-columns: 340px 1fr; gap: 1rem; align-items: start; }
  @media (max-width: 960px) { .seq-layout { grid-template-columns: 1fr; } }
  .card { background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.75rem; padding: 1.15rem; margin-bottom: 1rem; }
  .field { width: 100%; box-sizing: border-box; border-radius: 0.5rem; border: 1px solid var(--border); background: var(--field-fill, var(--surface-1)); color: var(--text-primary); padding: 0.48rem 0.65rem; font-size: 0.83rem; margin-bottom: 0.65rem; font-family: inherit; }
  .label { display: block; font-size: 0.72rem; font-weight: 600; color: var(--text-secondary); text-transform: uppercase; margin-bottom: 0.25rem; }
  .btn-primary { width: 100%; height: 2.2rem; border-radius: 0.5rem; border: none; background: var(--button-primary-bg); color: var(--button-primary-text); font-weight: 600; font-size: 0.83rem; cursor: pointer; }
  .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
  .btn-sm { border: 1px solid var(--border); background: var(--surface-3); color: var(--text-primary); padding: 0.28rem 0.6rem; border-radius: 0.4rem; font-size: 0.74rem; font-weight: 600; cursor: pointer; }
  .row-card { border: 1px solid var(--border); border-radius: 0.6rem; background: var(--surface-1); padding: 0.85rem; margin-bottom: 0.65rem; }
  .pill { display: inline-flex; align-items: center; padding: 0.14rem 0.5rem; border-radius: 999px; font-size: 0.68rem; font-weight: 600; background: var(--surface-3); color: var(--text-primary); text-transform: capitalize; }
`;

export default component$(() => {
  useStylesScoped$(STYLES);
  const store = useContext(SocialContext);
  const sequences = useSignal<SocialSequenceRow[]>([]);
  const broadcasts = useSignal<SocialBroadcastRow[]>([]);
  const selectedSeqId = useSignal("");
  const enrollments = useSignal<SocialSequenceEnrollmentRow[]>([]);
  const notice = useSignal("");

  // New Sequence state
  const seqAccId = useSignal("");
  const seqName = useSignal("");
  const seqDesc = useSignal("");
  const savingSeq = useSignal(false);

  // Add Step state
  const stepOrder = useSignal("1");
  const stepDelay = useSignal("60");
  const stepMsg = useSignal("");
  const stepCondType = useSignal("");
  const stepCondVal = useSignal("");
  const savingStep = useSignal(false);

  // New Broadcast Draft state
  const bcAccId = useSignal("");
  const bcName = useSignal("");
  const bcMsg = useSignal("");
  const savingBc = useSignal(false);

  const loadAll = $(async () => {
    const [seqs, bcs] = await Promise.all([socialListSequences(), socialListBroadcasts()]);
    sequences.value = seqs;
    broadcasts.value = bcs;
    if (!seqAccId.value && store.accounts.length > 0) seqAccId.value = String(store.accounts[0].id);
    if (!bcAccId.value && store.accounts.length > 0) bcAccId.value = String(store.accounts[0].id);
    const activeId = selectedSeqId.value || (seqs.length > 0 ? seqs[0].id : "");
    selectedSeqId.value = activeId;
    if (activeId) {
      enrollments.value = await socialListSequenceEnrollments(activeId);
    } else {
      enrollments.value = [];
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    await loadAll();
  });

  const handleCreateSequence = $(async () => {
    if (!seqAccId.value || !seqName.value.trim()) return;
    savingSeq.value = true;
    notice.value = "";
    try {
      const id = await socialUpsertSequence({
        accountId: seqAccId.value,
        name: seqName.value.trim(),
        description: seqDesc.value.trim() || undefined,
      });
      seqName.value = "";
      seqDesc.value = "";
      selectedSeqId.value = id;
      await loadAll();
      notice.value = "Created draft DM sequence (toggle status to Active after adding steps).";
    } catch (e) {
      notice.value = `Failed to save sequence: ${String(e)}`;
    } finally {
      savingSeq.value = false;
    }
  });

  const handleAddStep = $(async () => {
    if (!selectedSeqId.value || !stepMsg.value.trim()) return;
    savingStep.value = true;
    notice.value = "";
    try {
      await socialSaveSequenceStep({
        sequenceId: selectedSeqId.value,
        stepOrder: Math.max(1, Number(stepOrder.value) || 1),
        delayMinutes: Math.max(0, Number(stepDelay.value) || 0),
        messageText: stepMsg.value.trim(),
        conditionType: stepCondType.value || undefined,
        conditionValue: stepCondVal.value.trim() || undefined,
      });
      stepMsg.value = "";
      stepCondVal.value = "";
      await loadAll();
      notice.value = "Saved sequence step.";
    } catch (e) {
      notice.value = `Failed to save step: ${String(e)}`;
    } finally {
      savingStep.value = false;
    }
  });

  const handleSaveBroadcast = $(async () => {
    if (!bcAccId.value || !bcName.value.trim() || !bcMsg.value.trim()) return;
    savingBc.value = true;
    notice.value = "";
    try {
      await socialUpsertBroadcast({
        accountId: bcAccId.value,
        name: bcName.value.trim(),
        messageText: bcMsg.value.trim(),
      });
      bcName.value = "";
      bcMsg.value = "";
      await loadAll();
      notice.value = "Saved DM broadcast as draft (human approval required before sending).";
    } catch (e) {
      notice.value = `Failed to create broadcast: ${String(e)}`;
    } finally {
      savingBc.value = false;
    }
  });

  const activeAccounts = store.accounts.filter(
    (a: any) => a.isConnected && (a.platform || "").toLowerCase() !== "reddit",
  );

  return (
    <div class="seq-layout">
      <div>
        <div class="card">
          <h3 style="margin:0 0 0.8rem; font-size:0.95rem; font-weight:700;">New DM Sequence</h3>
          <label class="label">Account</label>
          <select class="field" value={seqAccId.value} onChange$={(e) => seqAccId.value = (e.target as HTMLSelectElement).value}>
            <option value="">Select account</option>
            {activeAccounts.map((a: any) => (
              <option key={a.id} value={a.id}>{`${a.platform} (${a.username || a.displayName || a.id})`}</option>
            ))}
          </select>
          <label class="label">Sequence Name</label>
          <input class="field" type="text" placeholder="Lead Magnet Follow-up" value={seqName.value} onInput$={(e) => seqName.value = (e.target as HTMLInputElement).value} />
          <label class="label">Description</label>
          <input class="field" type="text" placeholder="Optional trigger / goal…" value={seqDesc.value} onInput$={(e) => seqDesc.value = (e.target as HTMLInputElement).value} />
          <button type="button" class="btn-primary" disabled={!seqAccId.value || !seqName.value.trim() || savingSeq.value} onClick$={handleCreateSequence}>
            {savingSeq.value ? "Saving…" : "Create Draft Sequence"}
          </button>
        </div>

        <div class="card">
          <h3 style="margin:0 0 0.8rem; font-size:0.95rem; font-weight:700;">Add Branch / Drip Step</h3>
          <label class="label">Target Sequence</label>
          <select class="field" value={selectedSeqId.value} onChange$={async (e) => {
            selectedSeqId.value = (e.target as HTMLSelectElement).value;
            enrollments.value = selectedSeqId.value ? await socialListSequenceEnrollments(selectedSeqId.value) : [];
          }}>
            <option value="">Select sequence</option>
            {sequences.value.map((s) => (
              <option key={s.id} value={s.id}>{`${s.name} (${s.platform})`}</option>
            ))}
          </select>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
            <div>
              <label class="label">Step #</label>
              <input class="field" type="number" min="1" value={stepOrder.value} onInput$={(e) => stepOrder.value = (e.target as HTMLInputElement).value} />
            </div>
            <div>
              <label class="label">Delay (min)</label>
              <input class="field" type="number" min="0" value={stepDelay.value} onInput$={(e) => stepDelay.value = (e.target as HTMLInputElement).value} />
            </div>
          </div>
          <label class="label">Condition</label>
          <select class="field" value={stepCondType.value} onChange$={(e) => stepCondType.value = (e.target as HTMLSelectElement).value}>
            <option value="">Always (Linear)</option>
            <option value="keyword_match">keyword_match</option>
            <option value="replied">replied</option>
            <option value="not_replied">not_replied</option>
            <option value="tag_has">tag_has</option>
            <option value="crm_status">crm_status</option>
          </select>
          {stepCondType.value && (
            <>
              <label class="label">Condition JSON</label>
              <input class="field" type="text" placeholder='{"keywords":["yes"]}' value={stepCondVal.value} onInput$={(e) => stepCondVal.value = (e.target as HTMLInputElement).value} />
            </>
          )}
          <label class="label">Message Text</label>
          <textarea class="field" rows={3} placeholder="Hey! Reply STOP anytime to opt out…" value={stepMsg.value} onInput$={(e) => stepMsg.value = (e.target as HTMLTextAreaElement).value} />
          <button type="button" class="btn-primary" disabled={!selectedSeqId.value || !stepMsg.value.trim() || savingStep.value} onClick$={handleAddStep}>
            {savingStep.value ? "Saving…" : "Save Step"}
          </button>
        </div>

        <div class="card">
          <h3 style="margin:0 0 0.8rem; font-size:0.95rem; font-weight:700;">Draft DM Broadcast</h3>
          <label class="label">Account</label>
          <select class="field" value={bcAccId.value} onChange$={(e) => bcAccId.value = (e.target as HTMLSelectElement).value}>
            <option value="">Select account</option>
            {activeAccounts.map((a: any) => (
              <option key={a.id} value={a.id}>{`${a.platform} (${a.username || a.displayName || a.id})`}</option>
            ))}
          </select>
          <label class="label">Campaign Name</label>
          <input class="field" type="text" placeholder="Spring Launch Announcement" value={bcName.value} onInput$={(e) => bcName.value = (e.target as HTMLInputElement).value} />
          <label class="label">Message</label>
          <textarea class="field" rows={3} placeholder="Announcement text (respects DM opt-out list)…" value={bcMsg.value} onInput$={(e) => bcMsg.value = (e.target as HTMLTextAreaElement).value} />
          <button type="button" class="btn-primary" disabled={!bcAccId.value || !bcName.value.trim() || !bcMsg.value.trim() || savingBc.value} onClick$={handleSaveBroadcast}>
            {savingBc.value ? "Saving…" : "Save Broadcast Draft"}
          </button>
        </div>
      </div>

      <div>
        {notice.value && (
          <div style="margin-bottom:0.75rem; padding:0.65rem 0.85rem; border-radius:0.5rem; border:1px solid var(--border); background:var(--surface-2); font-size:0.82rem; color:var(--text-primary);">
            {notice.value}
          </div>
        )}

        <div class="card">
          <h3 style="margin:0 0 0.75rem; font-size:0.98rem; font-weight:700;">DM Sequences ({sequences.value.length})</h3>
          {sequences.value.length === 0 ? (
            <div style="font-size:0.84rem; color:var(--text-secondary);">No sequences configured yet.</div>
          ) : (
            sequences.value.map((seq) => (
              <div class="row-card" key={seq.id}>
                <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap;">
                  <div style="display:flex; gap:0.45rem; align-items:center;">
                    <strong style="font-size:0.9rem;">{seq.name}</strong>
                    <span class="pill">{seq.platform}</span>
                    <span class="pill">{seq.status}</span>
                  </div>
                  <div style="display:flex; gap:0.35rem;">
                    <button type="button" class="btn-sm" onClick$={async () => {
                      await socialSetSequenceStatus(seq.id, seq.status === "active" ? "paused" : "active");
                      await loadAll();
                    }}>
                      {seq.status === "active" ? "Pause" : "Approve & Activate"}
                    </button>
                    <button type="button" class="btn-sm" onClick$={async () => {
                      await socialDeleteSequence(seq.id);
                      if (selectedSeqId.value === seq.id) selectedSeqId.value = "";
                      await loadAll();
                    }}>
                      Delete
                    </button>
                  </div>
                </div>
                <div style="font-size:0.75rem; color:var(--text-secondary); margin:0.35rem 0 0.55rem;">
                  Enrolled: {seq.totalEnrolled} • Replied: {seq.totalReplied} • Opted out (STOP): {seq.optedOutCount}
                </div>
                {seq.steps.length > 0 && (
                  <div style="display:flex; flex-direction:column; gap:0.35rem;">
                    {seq.steps.map((st) => (
                      <div key={st.id} style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; padding:0.45rem 0.6rem; border-radius:0.4rem; background:var(--surface-2); border:1px solid var(--border); font-size:0.78rem;">
                        <div>
                          <strong>{`Step ${st.stepOrder} (+${st.delayMinutes}m)`}</strong>
                          {st.conditionType ? ` [${st.conditionType}]` : ""}: {st.messageText}
                        </div>
                        <button type="button" class="btn-sm" onClick$={async () => {
                          await socialDeleteSequenceStep(st.id);
                          await loadAll();
                        }}>Remove</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <div class="card">
          <h3 style="margin:0 0 0.75rem; font-size:0.98rem; font-weight:700;">DM Broadcasts ({broadcasts.value.length})</h3>
          {broadcasts.value.length === 0 ? (
            <div style="font-size:0.84rem; color:var(--text-secondary);">No broadcast drafts yet.</div>
          ) : (
            broadcasts.value.map((b) => (
              <div class="row-card" key={b.id}>
                <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; margin-bottom:0.35rem; flex-wrap:wrap;">
                  <div style="display:flex; gap:0.4rem; align-items:center;">
                    <strong>{b.name}</strong>
                    <span class="pill">{b.platform}</span>
                    <span class="pill">{b.status}</span>
                  </div>
                  <div style="display:flex; gap:0.35rem;">
                    {b.status === "draft" && (
                      <button type="button" class="btn-sm" onClick$={async () => {
                        await socialApproveBroadcast(b.id);
                        await loadAll();
                        notice.value = "Broadcast approved (non-opted-out recipients only).";
                      }}>Approve Broadcast</button>
                    )}
                    <button type="button" class="btn-sm" onClick$={async () => {
                      await socialDeleteBroadcast(b.id);
                      await loadAll();
                    }}>Delete</button>
                  </div>
                </div>
                <div style="font-size:0.82rem; color:var(--text-primary); margin-bottom:0.3rem;">{b.messageText}</div>
                <div style="font-size:0.73rem; color:var(--text-secondary);">
                  Reachable (non-opted-out): {b.recipientCount} • Delivered: {b.deliveredCount} • Replies: {b.replyCount}
                </div>
              </div>
            ))
          )}
        </div>

        <div class="card">
          <h3 style="margin:0 0 0.75rem; font-size:0.98rem; font-weight:700;">Opt-Out Compliance & Enrollments ({enrollments.value.length})</h3>
          {enrollments.value.length === 0 ? (
            <div style="font-size:0.84rem; color:var(--text-secondary);">No active or opted-out enrollments for the selected sequence.</div>
          ) : (
            enrollments.value.map((e) => (
              <div class="row-card" key={e.id} style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
                <div>
                  <strong style="font-size:0.84rem;">{e.contactDisplayName || e.contactUsername || e.contactPlatformId}</strong>
                  <div style="font-size:0.74rem; color:var(--text-secondary);">
                    Status: {e.status} • Step {e.currentStep} {e.optedOut ? `• Opted out (${e.optedOutReason || "STOP"})` : ""}
                  </div>
                </div>
                {!e.optedOut && (
                  <button type="button" class="btn-sm" onClick$={async () => {
                    await socialOptOutSequenceEnrollment(e.id, "admin");
                    await loadAll();
                  }}>Mark Opted Out</button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
});

export const head: DocumentHead = { title: "DM Sequences & Broadcasts — BusinessKit" };

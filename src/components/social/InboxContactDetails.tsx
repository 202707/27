import { $, component$, PropFunction, useSignal, useStylesScoped$, useVisibleTask$ } from "@builder.io/qwik";
import { useNavigate } from "@builder.io/qwik-city";
import { LuX, LuUser, LuBriefcase, LuMapPin } from "@qwikest/icons/lucide";
import { socialListApprovals, socialResolveApproval } from "~/lib/ipc";
import type { SocialApprovalTaskItem } from "~/lib/types";
import type { SocialConversation } from "./InboxSidebar";

interface Props {
  conversation: SocialConversation;
  onClose$: PropFunction<() => void>;
  onMatchCrm$?: PropFunction<() => void>;
}

export const SocialInboxContactDetails = component$<Props>(({ conversation, onClose$, onMatchCrm$ }) => {
  const nav = useNavigate();
  const pendingLeadTasks = useSignal<SocialApprovalTaskItem[]>([]);
  const resolvingId = useSignal<string | null>(null);
  const leadNotice = useSignal("");

  const loadPendingLeadTasks = $(async (convId: string) => {
    const all = await socialListApprovals();
    pendingLeadTasks.value = all.filter(
      (t) =>
        t.task_type === "crm_lead" &&
        (t.source_id === convId || t.input?.conversation_id === convId),
    );
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const convId = track(() => conversation.id);
    leadNotice.value = "";
    await loadPendingLeadTasks(convId);
  });

  const handleResolveLead = $(async (taskId: string, approve: boolean) => {
    resolvingId.value = taskId;
    leadNotice.value = "";
    try {
      await socialResolveApproval(taskId, approve, approve ? undefined : "Rejected from inbox contact panel");
      leadNotice.value = approve ? "CRM lead approved and linked." : "CRM lead proposal rejected.";
      await loadPendingLeadTasks(conversation.id);
    } catch (e) {
      leadNotice.value = `Failed: ${String(e)}`;
    } finally {
      resolvingId.value = null;
    }
  });
  useStylesScoped$(`
    .details-panel { display:flex; flex-direction:column; height:100%; border:1px solid var(--border); border-radius:0.75rem; background:var(--surface-1); overflow:hidden; }
    
    .header { display:none; align-items:center; justify-content:space-between; padding:1rem; border-bottom:1px solid var(--border); background:var(--surface-2); }
    @media (max-width:1024px) { .header { display:flex; } }
    .title { font-size:1rem; font-weight:700; color:var(--text-primary); }
    .close-btn { background:transparent; border:none; color:var(--text-secondary); cursor:pointer; padding:0.25rem; display:flex; align-items:center; justify-content:center; border-radius:0.25rem; transition:background 0.15s; }
    .close-btn:hover { background:var(--surface-3); color:var(--text-primary); }
    
    .body { flex:1; padding:1.5rem; overflow-y:auto; display:flex; flex-direction:column; gap:1.5rem; align-items:center; }
    
    .avatar-lg { width:5rem; height:5rem; border-radius:50%; background:var(--surface-3); object-fit:cover; display:flex; align-items:center; justify-content:center; color:var(--text-secondary); font-size:2rem; font-weight:700; margin-bottom:0.5rem; }
    
    .info-block { display:flex; flex-direction:column; align-items:center; gap:0.25rem; text-align:center; }
    .name-lg { font-size:1.25rem; font-weight:700; color:var(--text-primary); }
    .handle { font-size:0.875rem; color:var(--text-secondary); }
    
    .platform-chip { padding:0.25rem 0.5rem; border-radius:0.5rem; background:var(--surface); border:1px solid var(--border); font-size:0.7rem; color:var(--text-secondary); text-transform:capitalize; display:flex; align-items:center; justify-content:center; gap:0.25rem; transition:background 0.15s; cursor:pointer; }
    a.platform-chip:hover { background:var(--surface-3); }
    
    .meta-list { display:flex; flex-direction:column; gap:0.75rem; width:100%; }
    .meta-item { display:flex; align-items:flex-start; gap:0.75rem; font-size:0.875rem; color:var(--text-secondary); }
    .meta-item svg { margin-top:0.2rem; flex-shrink:0; }
    .meta-content { display:flex; flex-direction:column; gap:0.1rem; }
    .meta-label { font-size:0.75rem; color:var(--text-secondary); font-weight:600; text-transform:uppercase; letter-spacing:0.05em; }
    .meta-val { color:var(--text-primary); font-weight:500; }
  `);

  return (
    <div class="details-panel">
      <div class="header">
        <span class="title">Contact Details</span>
        <button class="close-btn" onClick$={onClose$}><LuX style="width:1.25rem;height:1.25rem;" /></button>
      </div>
      
      <div class="body">
        <div style="display:flex; flex-direction:column; align-items:center; width:100%;">
          {conversation.participantPicture ? (
            <img src={conversation.participantPicture} class="avatar-lg" width={80} height={80} alt="Avatar" />
          ) : (
            <div class="avatar-lg">{conversation.participantName.charAt(0).toUpperCase()}</div>
          )}
          
          <div class="info-block">
            <span class="name-lg">{conversation.participantName}</span>
            <span class="handle">@{conversation.participantName.toLowerCase().replace(/ /g, '')}</span>
          </div>
          
          {conversation.crmContactId ? (
            <a
              href="#"
              class="platform-chip"
              style="text-decoration:none; margin-top:0.75rem;"
              onClick$={(e) => {
                e.preventDefault();
                window.sessionStorage.setItem("__bk_view_contact_id", conversation.crmContactId!);
                window.sessionStorage.setItem("__bk_last_view_contact_id", conversation.crmContactId!);
                nav(`/dashboard/crm/default/?id=${encodeURIComponent(conversation.crmContactId!)}`);
              }}
            >
              <LuUser style="width:0.8rem;height:0.8rem;" />
              Linked in CRM
            </a>
          ) : onMatchCrm$ ? (
            <button
              type="button"
              class="platform-chip"
              style="margin-top:0.75rem;"
              onClick$={onMatchCrm$}
            >
              <LuUser style="width:0.8rem;height:0.8rem;" />
              Match / Propose CRM Lead
            </button>
          ) : null}
        </div>
        
        <div class="meta-list">
          <div class="meta-item">
            <LuUser class="meta-icon" />
            <span>Platform: {conversation.platform}</span>
          </div>
          <div class="meta-item">
            <LuBriefcase class="meta-icon" />
            <span>Received via {conversation.accountUsername}</span>
          </div>
          <div class="meta-item">
            <LuMapPin class="meta-icon" />
            <span>Location unavailable</span>
          </div>
        </div>

        {(pendingLeadTasks.value.length > 0 || leadNotice.value) && (
          <div style="width:100%; display:flex; flex-direction:column; gap:0.5rem;">
            {leadNotice.value && (
              <div style="font-size:0.75rem; color:var(--text-secondary); padding:0.45rem 0.6rem; border:1px solid var(--border); border-radius:0.45rem; background:var(--surface-2);">
                {leadNotice.value}
              </div>
            )}
            {pendingLeadTasks.value.map((task) => {
              const name = task.input?.name || conversation.participantName;
              const email = task.input?.email;
              const company = task.input?.company;
              const notes = task.input?.notes;
              const busy = resolvingId.value === task.id;
              return (
                <div
                  key={task.id}
                  style="width:100%; box-sizing:border-box; padding:0.75rem; border:1px solid var(--border); border-radius:0.6rem; background:var(--surface-2); display:flex; flex-direction:column; gap:0.4rem;"
                >
                  <div style="font-size:0.75rem; font-weight:700; color:var(--text-primary);">
                    Pending CRM Lead Proposal
                  </div>
                  <div style="font-size:0.8rem; color:var(--text-primary); font-weight:600;">{name}</div>
                  {email && <div style="font-size:0.75rem; color:var(--text-secondary);">{email}</div>}
                  {company && <div style="font-size:0.75rem; color:var(--text-secondary);">{company}</div>}
                  {notes && <div style="font-size:0.74rem; color:var(--text-secondary); line-height:1.35;">{notes}</div>}
                  <div style="display:flex; gap:0.4rem; margin-top:0.25rem;">
                    <button
                      type="button"
                      disabled={busy}
                      onClick$={() => handleResolveLead(task.id, true)}
                      style="flex:1; height:1.85rem; border:none; border-radius:0.4rem; background:var(--button-primary-bg); color:var(--button-primary-text); font-size:0.74rem; font-weight:600; cursor:pointer;"
                    >
                      {busy ? "Working…" : "Approve Lead"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick$={() => handleResolveLead(task.id, false)}
                      style="height:1.85rem; padding:0 0.65rem; border:1px solid var(--border); border-radius:0.4rem; background:transparent; color:var(--text-secondary); font-size:0.74rem; font-weight:600; cursor:pointer;"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
});

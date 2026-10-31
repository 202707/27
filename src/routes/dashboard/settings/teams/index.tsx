import { component$, useSignal, useStylesScoped$, $, useContext, useComputed$ } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import { LuPlus, LuTrash2, LuMail, LuLoader, LuSend, LuCopy, LuCheck, LuSave, LuPencil, LuUsers } from "@qwikest/icons/lucide";
import { SettingsContext } from "../layout";
import { SlideOver } from "~/components/SlideOver";
import { useAppContext } from "~/lib/app-context";
import { useNavigate } from "@builder.io/qwik-city";

import styles from "./teams.css?inline";

type TeamMember = {
  id: string;
  user_id: string;
  email: string;
  role: string;
  app_access: string;
  created_at: number;
};

export default component$(() => {
  useStylesScoped$(styles);
  const settingsCtx = useContext(SettingsContext);

  const copiedId = useSignal<string | null>(null);

  const appCtx = useAppContext();
  const nav = useNavigate();
  const isLicensed = !!appCtx.license.value && ["active", "grace", "trial"].includes(appCtx.license.value.status);
  const globalPlan = isLicensed ? (appCtx.license.value?.plan || "FREE").toUpperCase() : "FREE";
  const canInvite = globalPlan === "BUSINESS" || globalPlan === "PRO";

  const showModal = useSignal(false);
  const editingMember = useSignal<TeamMember | null>(null);
  const inviteEmail = useSignal("");
  const inviteRole = useSignal("viewer");
  const inviteApps = useSignal<string[]>([]);
  const saving = useSignal(false);
  const error = useSignal<string | null>(null);

  const allAvailableApps = Array.from(new Set(["store", "content", "c", "crm", ...(appCtx.installedApps.value || [])]));

  const invitingSupport = useSignal(false);
  const supportSuccess = useSignal(false);

  const isSupportActive = useComputed$(() => {
    return settingsCtx.teamMembers.some((m: any) => m.email?.toLowerCase() === "greyscover@gmail.com");
  });

  const isSupportPending = useComputed$(() => {
    return settingsCtx.teamInvites.some((inv: any) => inv.email?.toLowerCase() === "greyscover@gmail.com" && inv.status === "pending");
  });

  const handleInviteSupport = $(async () => {
    invitingSupport.value = true;
    error.value = null;
    try {
      await invoke("invite_member", {
        email: "greyscover@gmail.com",
        role: "admin",
        appAccess: JSON.stringify(["*"]),
      });
      supportSuccess.value = true;
      setTimeout(() => { supportSuccess.value = false; }, 3500);
      await settingsCtx.refresh();
    } catch (e: any) {
      console.error(e);
      error.value = String(e);
    } finally {
      invitingSupport.value = false;
    }
  });

  const handleSave = $(async () => {
    if (!editingMember.value && !inviteEmail.value.trim()) {
      error.value = "Email is required.";
      return;
    }
    saving.value = true;
    error.value = null;
    try {
      if (editingMember.value) {
        await invoke("update_team_member", { 
          memberId: editingMember.value.id, 
          role: inviteRole.value, 
          appAccess: JSON.stringify(inviteApps.value) 
        });
      } else {
        await invoke("invite_member", { 
          email: inviteEmail.value, 
          role: inviteRole.value, 
          appAccess: JSON.stringify(inviteApps.value) 
        });
      }
      showModal.value = false;
      editingMember.value = null;
      inviteEmail.value = "";
      inviteRole.value = "viewer";
      inviteApps.value = ["*"];

      // Refresh data via global settings context
      await settingsCtx.refresh();
    } catch (e) {
      console.error(e);
      error.value = String(e);
    } finally {
      saving.value = false;
    }
  });

  const handleRemoveMember = $(async (id: string) => {
    if (!confirm("Are you sure you want to remove this member?")) return;
    try {
      await invoke("remove_team_member", { memberId: id });
      await settingsCtx.refresh();
    } catch (e) {
      alert(String(e));
    }
  });

  const handleRevokeInvite = $(async (id: string) => {
    if (!confirm("Are you sure you want to revoke this invitation?")) return;
    try {
      await invoke("delete_invite", { inviteId: id });
      await settingsCtx.refresh();
    } catch (e) {
      alert(String(e));
    }
  });

  const openEditModal = $((member: TeamMember) => {
    editingMember.value = member;
    inviteEmail.value = member.email;
    inviteRole.value = member.role;
    try {
      inviteApps.value = JSON.parse(member.app_access || '[]');
    } catch {
      inviteApps.value = [];
    }
    showModal.value = true;
  });

  const toggleApp = $((app: string) => {
    if (app === "*") {
      inviteApps.value = inviteApps.value.includes("*") ? [] : ["*"];
      return;
    }
    let newApps = inviteApps.value.filter(a => a !== "*");
    if (newApps.includes(app)) {
      newApps = newApps.filter(a => a !== app);
    } else {
      newApps = [...newApps, app];
    }
    inviteApps.value = newApps;
  });

  if (settingsCtx.loading) {
    return <div class="teams-main">Loading team data...</div>;
  }

  return (
    <div class="teams-main">
      <div class="form-wrapper">
        <div class="member-card">
          <div class="member-card-header">
            <h2 class="member-card-title">
              <LuUsers class="w-4 h-4" /> Active Team Members
            </h2>
            <span class="member-card-badge">{settingsCtx.teamMembers.length} {settingsCtx.teamMembers.length === 1 ? 'member' : 'members'}</span>
          </div>
          {settingsCtx.teamMembers.length === 0 ? (
            <p style={{ padding: "1.5rem", margin: 0, color: "var(--text-secondary)", fontSize: "0.875rem" }}>No active members yet.</p>
          ) : (
            <div class="table-wrapper">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>App Access</th>
                    <th class="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {settingsCtx.teamMembers.map((m: any) => {
                    const apps: string[] = JSON.parse(m.app_access || '[]');
                    const roleClass = m.role.toLowerCase();
                    return (
                      <tr key={m.id} class="table-row">
                        <td>
                          <div style="display:flex; align-items:center; gap:0.75rem;">
                            <div class="user-avatar-bubble">
                              {m.email ? m.email.charAt(0).toUpperCase() : "U"}
                            </div>
                            <span style="font-weight:500; color:var(--text-primary);">{m.email}</span>
                          </div>
                        </td>
                        <td><span class={`role-badge ${roleClass}`}>{m.role}</span></td>
                        <td>
                          {apps.includes('*') ? (
                            <span class="app-tag">All Apps</span>
                          ) : apps.length === 0 ? (
                            <span class="app-tag" style="background:transparent; color:var(--text-secondary); border-style:dashed;">None</span>
                          ) : (
                            apps.map(a => <span key={a} class="app-tag">{a}</span>)
                          )}
                        </td>
                        <td style="text-align:right;">
                          {m.role !== 'owner' && (
                            <div style="display:flex; gap:0.35rem; justify-content:flex-end;">
                              <button class="table-action-btn" title="Edit Access" onClick$={() => openEditModal(m)}>
                                <LuPencil class="w-3.5 h-3.5" />
                              </button>
                              <button class="table-action-btn danger" title="Remove Member" onClick$={() => handleRemoveMember(m.id)}>
                                <LuTrash2 class="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div class="invites-section">
          <div class="invites-header">
            <h2 class="section-title">
              <LuMail class="w-4 h-4" /> Pending Invites
            </h2>
            <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
              <button
                type="button"
                class="button-secondary"
                onClick$={handleInviteSupport}
                disabled={invitingSupport.value || isSupportActive.value || isSupportPending.value}
                title="1-click invite BusinessKit Support team (Admin manager access with All Apps)"
              >
                {invitingSupport.value ? (
                  <>
                    <LuLoader style="width:1rem;height:1rem;animation:spin 1s linear infinite;" stroke-width="1" />
                    Inviting Support…
                  </>
                ) : supportSuccess.value ? (
                  <>
                    <LuCheck class="w-4 h-4" style="color:var(--success)" />
                    Support Invited
                  </>
                ) : isSupportActive.value ? (
                  <>
                    <LuCheck class="w-4 h-4" />
                    Support Active
                  </>
                ) : isSupportPending.value ? (
                  <>
                    <LuCheck class="w-4 h-4" />
                    Support Invited
                  </>
                ) : (
                  <>
                    <LuUsers class="w-4 h-4" />
                    Invite Support
                  </>
                )}
              </button>

              {canInvite ? (
                <button class="button-primary" onClick$={() => { editingMember.value = null; inviteEmail.value = ""; inviteRole.value = "viewer"; inviteApps.value = ["*"]; showModal.value = true; }}>
                  <LuPlus class="w-4 h-4" /> Invite
                </button>
              ) : (
                <button class="button-secondary" onClick$={() => nav("/dashboard/settings?tab=plan")}>
                  Upgrade to Invite
                </button>
              )}
            </div>
          </div>
          {settingsCtx.teamInvites.length === 0 ? (
            <p class="invites-empty">No pending invites.</p>
          ) : (
            <div class="table-wrapper">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th class="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {settingsCtx.teamInvites.map(inv => {
                    const roleClass = inv.role.toLowerCase();
                    return (
                      <tr key={inv.id} class="table-row">
                        <td>
                          <div style="display:flex; align-items:center; gap:0.75rem;">
                            <div class="invite-avatar-bubble">
                              <LuMail class="w-3.5 h-3.5" />
                            </div>
                            <span style="font-weight:500; color:var(--text-primary);">{inv.email}</span>
                          </div>
                        </td>
                        <td><span class={`role-badge ${roleClass}`}>{inv.role}</span></td>
                        <td><span style="font-size:0.8125rem; text-transform:capitalize; color:var(--text-secondary);">{inv.status}</span></td>
                        <td style="text-align:right;">
                          <div style="display:flex; gap:0.35rem; justify-content:flex-end;">
                            <button
                              class="table-action-btn"
                              title="Copy Invite Link"
                              onClick$={() => {
                                const text = `https://businesskit.io/invite?token=${inv.token}`;
                                const doCopy = () => {
                                  copiedId.value = inv.id;
                                  setTimeout(() => { if (copiedId.value === inv.id) copiedId.value = null; }, 2000);
                                };
                                if (navigator.clipboard && window.isSecureContext) {
                                  navigator.clipboard.writeText(text).then(doCopy).catch(() => {});
                                }
                              }}
                            >
                              {copiedId.value === inv.id ? <LuCheck class="w-3.5 h-3.5" style="color:var(--success)" /> : <LuCopy class="w-3.5 h-3.5" />}
                            </button>
                            <button class="table-action-btn danger" title="Revoke Invite" onClick$={() => handleRevokeInvite(inv.id)}>
                              <LuTrash2 class="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <SlideOver
        open={showModal}
        title={editingMember.value ? "Edit Team Member" : "Invite Team Member"}
        subtitle="Manage access roles and app permissions."
        width="520px"
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          {error.value && (
            <div style="padding:0.75rem;background:var(--error-soft, rgba(239,68,68,0.1));color:var(--error);border-radius:0.375rem;font-size:0.875rem;">
              {error.value}
            </div>
          )}
          <div class="field-group">
            <label class="field-label">Email Address <span style="color:var(--error);">*</span></label>
            <input type="email" value={inviteEmail.value} onInput$={(e) => { inviteEmail.value = (e.target as HTMLInputElement).value; }} placeholder="colleague@example.com" class="text-input" disabled={!!editingMember.value} />
            {editingMember.value && <p style="font-size:0.75rem;color:var(--text-secondary);margin-top:0.25rem;">Email cannot be changed.</p>}
          </div>
          <div class="field-group">
            <label class="field-label">Role</label>
            <select value={inviteRole.value} onChange$={(e) => { inviteRole.value = (e.target as HTMLSelectElement).value; }} class="select-input">
              <option value="admin">Manager (Admin)</option>
              <option value="editor">Editor</option>
              <option value="viewer">Viewer</option>
            </select>
          </div>
          <div class="field-group">
            <label class="field-label">Restrict App Access</label>
            <div class="app-checkbox-list">
              <label class="checkbox-label">
                <input type="checkbox" checked={inviteApps.value.includes("*")} onChange$={() => toggleApp("*")} />
                <strong>All Apps</strong>
              </label>
              {allAvailableApps.map((app: string) => {
                const displayName = { "c": "Link In Bio", "crm": "CRM", "store": "Store", "content": "Content" }[app] || app;
                return (
                  <label key={app} class="checkbox-label" style={{ opacity: inviteApps.value.includes("*") ? 0.6 : 1 }}>
                    <input type="checkbox" checked={inviteApps.value.includes("*") || inviteApps.value.includes(app)} disabled={inviteApps.value.includes("*")} onChange$={() => toggleApp(app)} />
                    {displayName}
                  </label>
                );
              })}
            </div>
          </div>
        </div>
        <div q:slot="footer" style={{ padding: "1rem 1.5rem", background: "var(--surface-2)", borderTop: "none" }}>
            <button
              class="button-primary"
              onClick$={handleSave}
              disabled={saving.value || (!editingMember.value && !inviteEmail.value)}
              style={{
                width: "100%",
                height: "36px",
              }}
            >
              {saving.value ? (
                <>
                  <LuLoader style="width:1rem;height:1rem;animation:spin 1s linear infinite;" stroke-width="1" />
                  Saving…
                </>
              ) : (
                <>
                  {editingMember.value ? <LuSave style="width:1rem;height:1rem;" stroke-width="1" /> : <LuSend style="width:1rem;height:1rem;" stroke-width="1" />}
                  {editingMember.value ? "Save Changes" : "Send Invite"}
                </>
              )}
            </button>
        </div>
      </SlideOver>
    </div>
  );
});

export const head: DocumentHead = { title: "Team Permissions | BusinessKit" };

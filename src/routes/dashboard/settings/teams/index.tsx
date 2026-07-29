import { component$, useSignal, useVisibleTask$, useStylesScoped$, $, useContext } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import { LuPlus, LuTrash2, LuMail, LuLoader, LuSend, LuCopy, LuCheck } from "@qwikest/icons/lucide";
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

type TeamInvite = {
  id: string;
  email: string;
  role: string;
  app_access: string;
  status: string;
  token: string;
  created_at: number;
};

const inputStyle = {
  width: "100%",
  padding: "0.5rem 0.75rem",
  background: "var(--field-fill)",
  border: "1px solid var(--border)",
  borderRadius: "0.375rem",
  color: "var(--text-primary)",
  fontSize: "0.875rem",
  outline: "none",
  transition: "border-color 150ms ease",
  boxSizing: "border-box" as const,
};

const labelStyle = {
  display: "block",
  fontSize: "0.8125rem",
  fontWeight: "500" as const,
  color: "var(--text-secondary)",
  marginBottom: "0.375rem",
};

export default component$(() => {
  useStylesScoped$(styles);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const settingsCtx = useContext(SettingsContext);

  const members = useSignal<TeamMember[]>([]);
  const invites = useSignal<TeamInvite[]>([]);
  const installedApps = useSignal<string[]>([]);
  const loading = useSignal(true);
  const copiedId = useSignal<string | null>(null);

  const appCtx = useAppContext();
  const nav = useNavigate();
  const isLicensed = !!appCtx.license.value && ["active", "grace"].includes(appCtx.license.value.status);
  const globalPlan = isLicensed ? (appCtx.license.value?.plan || "FREE").toUpperCase() : "FREE";
  const canInvite = globalPlan === "BUSINESS" || globalPlan === "PRO";

  const showModal = useSignal(false);
  const inviteEmail = useSignal("");
  const inviteRole = useSignal("viewer");
  const inviteApps = useSignal<string[]>([]);
  const saving = useSignal(false);
  const error = useSignal<string | null>(null);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    try {
      const apps = await invoke<string[]>("get_installed_apps").catch(() => []);
      // Add default apps that are always available
      const defaultApps = ["store", "content", "c", "crm"];
      const allApps = Array.from(new Set([...defaultApps, ...apps]));

      installedApps.value = allApps;
      inviteApps.value = [...allApps]; // Select all by default

      members.value = [
        { id: "1", user_id: "u1", email: "owner@example.com", role: "owner", app_access: '["*"]', created_at: Date.now() }
      ];

      invites.value = await invoke<TeamInvite[]>("get_pending_invites").catch(() => []);
    } catch (e) {
      console.error("Failed to load team data", e);
    } finally {
      loading.value = false;
    }
  });

  const handleInvite = $(async () => {
    if (!inviteEmail.value.trim()) {
      error.value = "Email is required.";
      return;
    }
    saving.value = true;
    error.value = null;
    try {
      await invoke("invite_member", { email: inviteEmail.value, role: inviteRole.value, appAccess: JSON.stringify(inviteApps.value) });
      showModal.value = false;
      inviteEmail.value = "";
      inviteRole.value = "viewer";
      inviteApps.value = [];

      // Refresh invites
      invites.value = await invoke<TeamInvite[]>("get_pending_invites").catch(() => []);
    } catch (e) {
      console.error(e);
      error.value = String(e);
    } finally {
      saving.value = false;
    }
  });

  const toggleApp = $((app: string) => {
    if (inviteApps.value.includes(app)) {
      inviteApps.value = inviteApps.value.filter(a => a !== app);
    } else {
      inviteApps.value = [...inviteApps.value, app];
    }
  });

  if (loading.value) {
    return <div class="teams-main">Loading team data...</div>;
  }

  return (
    <div class="teams-main">
      <div class="form-wrapper">
        <div class="form-card" style={{ padding: "0" }}>
          {members.value.length === 0 ? (
            <p style={{ padding: "1.5rem" }}>No active members yet.</p>
          ) : (
            <div class="table-wrapper">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>App Access</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {members.value.map(m => {
                    const apps: string[] = JSON.parse(m.app_access || '[]');
                    return (
                      <tr key={m.id}>
                        <td>{m.email}</td>
                        <td><span class="role-badge">{m.role}</span></td>
                        <td>
                          {apps.includes('*') ? (
                            <span class="app-tag">All Apps</span>
                          ) : apps.length === 0 ? (
                            <span class="app-tag" style="background:var(--surface-3);color:var(--text-secondary)">None</span>
                          ) : (
                            apps.map(a => <span key={a} class="app-tag">{a}</span>)
                          )}
                        </td>
                        <td>
                          {m.role !== 'owner' && (
                            <button class="button-danger" title="Remove member"><LuTrash2 class="w-4 h-4" /></button>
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

        <div class="form-card">
          <h2 class="section-title" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
            <span style="display:flex; align-items:center; gap:0.5rem;"><LuMail class="w-5 h-5" /> Pending Invites</span>
            {canInvite ? (
              <button class="button-primary" style="height:2rem; padding:0 1rem;" onClick$={() => showModal.value = true}>
                <LuPlus class="w-4 h-4" /> Invite
              </button>
            ) : (
              <button class="button-primary" style="height:2rem; padding:0 1rem; background: var(--border);" onClick$={() => nav("/dashboard/settings?tab=plan")}>
                Upgrade to Invite
              </button>
            )}
          </h2>
          {invites.value.length === 0 ? (
            <p style="margin:0; color:var(--text-secondary);">No pending invites.</p>
          ) : (
            <div class="table-wrapper">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {invites.value.map(inv => (
                    <tr key={inv.id}>
                      <td>{inv.email}</td>
                      <td><span class="role-badge">{inv.role}</span></td>
                      <td>{inv.status}</td>
                      <td>
                        <div style="display:flex; gap:0.5rem;">
                          <button
                            class="button-secondary"
                            title="Copy link"
                            onClick$={() => {
                              const text = `https://businesskit.io/invite?token=${inv.token}`;

                              const doCopy = () => {
                                copiedId.value = inv.id;
                                setTimeout(() => {
                                  if (copiedId.value === inv.id) copiedId.value = null;
                                }, 2000);
                              };

                              if (navigator.clipboard && window.isSecureContext) {
                                navigator.clipboard.writeText(text).then(doCopy).catch(() => {
                                  const textArea = document.createElement("textarea");
                                  textArea.value = text;
                                  document.body.appendChild(textArea);
                                  textArea.select();
                                  document.execCommand("copy");
                                  document.body.removeChild(textArea);
                                  doCopy();
                                });
                              } else {
                                const textArea = document.createElement("textarea");
                                textArea.value = text;
                                document.body.appendChild(textArea);
                                textArea.select();
                                document.execCommand("copy");
                                document.body.removeChild(textArea);
                                doCopy();
                              }
                            }}
                            style="padding:0.25rem 0.5rem; height:auto;"
                          >
                            {copiedId.value === inv.id ? <LuCheck class="w-4 h-4" style="color:var(--success)" /> : <LuCopy class="w-4 h-4" />}
                          </button>
                          <button
                            class="button-danger"
                            title="Revoke invite"
                            onClick$={async () => {
                              await invoke("delete_invite", { inviteId: inv.id });
                              invites.value = invites.value.filter(i => i.id !== inv.id);
                            }}
                          >
                            <LuTrash2 class="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <SlideOver
        open={showModal}
        title="Invite Team Member"
        subtitle="Fill the details."
        width="520px"
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          {error.value && (
            <div
              style={{
                padding: "0.75rem 1rem",
                background: "rgba(239,68,68,0.08)",
                border: "1px solid rgba(239,68,68,0.25)",
                borderRadius: "0.375rem",
                color: "var(--error)",
                fontSize: "0.8125rem",
                lineHeight: "1.5",
              }}
            >
              {error.value}
            </div>
          )}

          <div>

            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div>
                <label style={labelStyle}>
                  Email Address <span style="color:var(--error);">*</span>
                </label>
                <input
                  type="email"
                  value={inviteEmail.value}
                  onInput$={(e) => { inviteEmail.value = (e.target as HTMLInputElement).value; }}
                  placeholder="colleague@example.com"
                  style={inputStyle}
                  onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                  onBlur$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                />
              </div>

              <div>
                <label style={labelStyle}>Role</label>
                <select
                  value={inviteRole.value}
                  onChange$={(e) => { inviteRole.value = (e.target as HTMLSelectElement).value; }}
                  style={{
                    ...inputStyle,
                    cursor: "pointer",
                    appearance: "none",
                    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23808080' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")`,
                    backgroundRepeat: "no-repeat",
                    backgroundPosition: "right 0.75rem center",
                    paddingRight: "2.25rem",
                  }}
                >
                  <option value="admin">Manager (Admin)</option>
                  <option value="editor">Editor</option>
                  <option value="viewer">Viewer</option>
                </select>
              </div>

              <div>
                <label style={labelStyle}>Restrict App Access</label>
                <p style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginBottom: "0.5rem", marginTop: 0 }}>Select which apps this user can access. Leave all unchecked for no apps.</p>
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "0.5rem",
                  maxHeight: "200px",
                  overflowY: "auto",
                  border: "1px solid var(--border)",
                  padding: "1rem",
                  borderRadius: "0.375rem",
                  background: "var(--field-fill)"
                }}>
                  {installedApps.value.map(app => {
                    let displayName = app.charAt(0).toUpperCase() + app.slice(1);
                    if (app === "c") displayName = "Link In Bio";
                    if (app === "gsc") displayName = "Google Search Console";
                    if (app === "crm") displayName = "CRM";
                    if (app === "store") displayName = "Store (Digital)";

                    return (
                      <label key={app} style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.875rem", cursor: "pointer", color: "var(--text-primary)" }}>
                        <input
                          type="checkbox"
                          checked={inviteApps.value.includes(app)}
                          onChange$={() => toggleApp(app)}
                        />
                        {displayName}
                      </label>
                    );
                  })}
                  {installedApps.value.length === 0 && (
                    <div style={{ gridColumn: "span 2", fontSize: "0.875rem", color: "var(--text-secondary)" }}>No apps installed in this workspace.</div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div
            style={{
              position: "sticky",
              bottom: "-1.5rem",
              margin: "0 -1.5rem -1.5rem",
              padding: "1rem 1.5rem",
              background: "var(--surface-2)",
              borderTop: "1px solid var(--border)",
            }}
          >
            <button
              onClick$={handleInvite}
              disabled={saving.value}
              style={{
                width: "100%",
                height: "2.625rem",
                background: saving.value ? "var(--muted)" : "var(--button-primary-bg, var(--text-primary))",
                color: saving.value ? "var(--text-secondary)" : "var(--button-primary-text, var(--surface-1))",
                border: "none",
                borderRadius: "0.375rem",
                fontSize: "0.875rem",
                fontWeight: "600",
                cursor: saving.value ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.5rem",
                transition: "background 150ms ease, opacity 150ms ease",
              }}
            >
              {saving.value ? (
                <>
                  <LuLoader style="width:1rem;height:1rem;animation:spin 1s linear infinite;" stroke-width="1" />
                  Sending…
                </>
              ) : (
                <>
                  <LuSend style="width:1rem;height:1rem;" stroke-width="1" />
                  Send Invite
                </>
              )}
            </button>
          </div>
        </div>
      </SlideOver>
    </div>
  );
});

export const head: DocumentHead = { title: "Team Permissions | BusinessKit" };

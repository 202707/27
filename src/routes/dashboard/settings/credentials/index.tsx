import { component$, useStylesScoped$, useSignal, $, useContext, useTask$ } from "@builder.io/qwik";
import { type DocumentHead } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import { SettingsContext } from "../layout";
import { LuLink, LuKey, LuUser, LuArrowRight, LuPencil } from "@qwikest/icons/lucide";
import tursoLogo from "~/assets/turso.svg?url";
import workosLogo from "~/assets/workos.svg?url";
import cloudflareLogo from "~/assets/cloudflare.svg?url";
import r2Logo from "~/assets/r2.svg?url";

const iconStyle = "width:1rem;height:1rem;flex-shrink:0;color:var(--text-secondary);";

const STYLES = `
  /* No-DB banner */
  .notice-banner { display:flex; flex-direction:column; align-items:center; gap:1rem; padding:2.5rem; background:var(--surface-2); border:1px solid var(--border); border-radius:0.875rem; text-align:center; }
  .notice-banner p { color:var(--text-secondary); font-size:0.9rem; margin:0; }
  
  /* Grid Layout */
  .cred-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 1.25rem; align-items: stretch; }
  @media(max-width:768px){ .cred-grid { grid-template-columns: 1fr; } }
  
  /* Section card */
  .cred-section { background:var(--surface-2); border:1px solid var(--border); border-radius:0.875rem; padding:1.5rem; margin-bottom:1.25rem; display: flex; flex-direction: column; }
  .section-header { display:flex; align-items:center; gap:0.75rem; margin-bottom:1rem; }
  .section-icon { font-size:1.25rem; flex-shrink:0; }
  .section-title { font-size:1rem; font-weight:700; color:var(--text-primary); }
  .section-badge { font-size:0.65rem; font-weight:700; text-transform:uppercase; letter-spacing:0.06em; padding:0.15rem 0.5rem; border-radius:0.35rem; background:color-mix(in srgb,#10b981 12%,var(--surface)); color:#059669; border:1px solid color-mix(in srgb,#10b981 25%,var(--border)); }
  .section-badge.warn { background:color-mix(in srgb,#f59e0b 12%,var(--surface)); color:#b45309; border-color:color-mix(in srgb,#f59e0b 25%,var(--border)); }

  /* Meta rows - Matching status/index.tsx */
  .meta-row { display:flex; align-items:center; gap:0.6rem; padding:0.4rem 0; width:100%; border-top:1px solid var(--border); }
  .meta-row:first-of-type { border-top:none; }
  .meta-label { color:var(--text-secondary); font-size:0.875rem; min-width:7rem; flex-shrink:0; font-weight:normal; text-transform:none; letter-spacing:normal; }
  .meta-value { font-size:0.78rem; background:var(--surface-1); padding:0.15rem 0.4rem; border-radius:4px; word-break:break-all; font-family:monospace; color:var(--text-primary); flex:1; overflow:hidden; text-overflow:ellipsis; max-width:100%; white-space:nowrap; }

  /* Divider */
  .section-divider { height:1px; background:var(--border); margin:1.25rem 0; }

  /* Collapsible update form */
  .update-details { border:1px solid var(--border); border-radius:0.625rem; overflow:hidden; }
  .update-details summary { padding:0.65rem 1rem; cursor:pointer; font-size:0.825rem; font-weight:600; color:var(--text-primary); background:var(--surface); user-select:none; list-style:none; display:flex; align-items:center; gap:0.4rem; }
  .update-details summary::-webkit-details-marker { display:none; }
  .update-details summary:hover { background:color-mix(in srgb,var(--accent) 5%,var(--surface)); }
  .update-details[open] summary { border-bottom:1px solid var(--border); color:var(--accent); }
  .update-form-body { padding:1rem; background:var(--surface-2); }

  /* Fields */
  .field { margin-bottom:0.875rem; }
  .field label { display:block; font-size:0.72rem; font-weight:700; text-transform:uppercase; letter-spacing:0.04em; color:var(--text-secondary); margin-bottom:0.3rem; }
  .field input { display:block; width:100%; box-sizing:border-box; padding:0.55rem 0.75rem; border:1px solid var(--border); border-radius:0.5rem; font-size:0.875rem; background:var(--surface); color:var(--text-primary); outline:none; transition:border-color 0.15s; }
  .field input:focus { border-color:var(--accent); }
  .field-row { display:grid; grid-template-columns:1fr 1fr; gap:0.75rem; }
  @media(max-width:520px){ .field-row { grid-template-columns:1fr; } }

  /* Messages */
  .msg-error   { background:#fee2e2; color:#991b1b; border:1px solid #fecaca; padding:0.5rem 0.75rem; border-radius:0.5rem; font-size:0.8rem; margin-bottom:0.75rem; }
  .msg-success { background:#dcfce7; color:#166534; border:1px solid #bbf7d0; padding:0.5rem 0.75rem; border-radius:0.5rem; font-size:0.8rem; margin-bottom:0.75rem; }

  /* Save button */
  .btn-save { padding:0.55rem 1.25rem; background:var(--accent); color:var(--button-primary-text); border:none; border-radius:0.5rem; font-size:0.825rem; font-weight:700; cursor:pointer; transition:opacity 0.15s; text-transform:capitalize; }
  .btn-save:hover:not(:disabled) { opacity:0.88; }
  .btn-save:disabled { opacity:0.4; cursor:not-allowed; }
`;

export default component$(() => {
  useStylesScoped$(STYLES);

  const settingsCtx = useContext(SettingsContext);
  const creds = settingsCtx.centralCredentials;
  const loading = settingsCtx.loading;
  const error = useSignal<string | null>(null);

  // Turso form
  const tursoUrlInput = useSignal("");
  const tursoTokenInput = useSignal("");
  const tursoLoading = useSignal(false);
  const tursoSuccess = useSignal(false);
  const tursoError = useSignal<string | null>(null);

  // WorkOS form
  const workosClientIdInput = useSignal("");
  const workosApiKeyInput = useSignal("");
  const workosRedirectUriInput = useSignal("");
  const workosLoading = useSignal(false);
  const workosSuccess = useSignal(false);
  const workosError = useSignal<string | null>(null);

  // CF API form
  const cfConnection = useSignal<any>(null);
  const cfAccountIdInput = useSignal("");
  const cfApiTokenInput = useSignal("");
  const cfLoading = useSignal(false);
  const cfSuccess = useSignal(false);
  const cfError = useSignal<string | null>(null);

  // R2 form
  const r2Connection = useSignal<any>(null);
  const r2AccountIdInput = useSignal("");
  const r2AccessKeyInput = useSignal("");
  const r2SecretKeyInput = useSignal("");
  const r2Loading = useSignal(false);
  const r2Success = useSignal(false);
  const r2Error = useSignal<string | null>(null);

  useTask$(async ({ track }) => {
    track(() => settingsCtx.centralCredentials);
    if (settingsCtx.centralCredentials) {
      tursoUrlInput.value = settingsCtx.centralCredentials.turso_url;
      workosClientIdInput.value = settingsCtx.centralCredentials.workos_client_id;
      workosRedirectUriInput.value = settingsCtx.centralCredentials.workos_redirect_uri;
      
      if (settingsCtx.centralCredentials.has_user_db) {
        try {
          const cfConns: any[] = await invoke("list_connections", { service: "cloudflare" });
          if (cfConns && cfConns.length > 0) {
            cfConnection.value = cfConns[0];
            cfAccountIdInput.value = cfConns[0].extra;
            // Access token masked for security, so empty it or let user re-enter?
            // Usually we leave it blank so they enter a new one to update.
          }
        } catch(e) {
          console.error("Failed to load CF connection:", e);
        }

        try {
          const conns: any[] = await invoke("list_connections", { service: "cloudflare_r2" });
          if (conns && conns.length > 0) {
            r2Connection.value = conns[0];
            r2AccountIdInput.value = conns[0].extra;
            r2AccessKeyInput.value = conns[0].access_token;
          }
        } catch(e) {
          console.error("Failed to load R2 connection:", e);
        }
      }
    }
  });

  const handleTursoUpdate = $(async () => {
    if (!tursoUrlInput.value.trim() || !tursoTokenInput.value.trim()) {
      tursoError.value = "URL and Token are required";
      return;
    }
    tursoLoading.value = true;
    tursoError.value = null;
    tursoSuccess.value = false;

    try {
      await invoke("update_turso_creds", {
        tursoUrl: tursoUrlInput.value.trim(),
        tursoToken: tursoTokenInput.value.trim(),
      });
      tursoSuccess.value = true;
      tursoTokenInput.value = "";
      await settingsCtx.refresh();
    } catch (e) {
      tursoError.value = String(e);
    } finally {
      tursoLoading.value = false;
    }
  });

  const handleWorkosUpdate = $(async () => {
    if (!workosClientIdInput.value.trim() || !workosApiKeyInput.value.trim()) {
      workosError.value = "Client ID and API Key are required";
      return;
    }
    workosLoading.value = true;
    workosError.value = null;
    workosSuccess.value = false;

    try {
      await invoke("update_workos_creds", {
        clientId: workosClientIdInput.value.trim(),
        apiKey: workosApiKeyInput.value.trim(),
        redirectUri: workosRedirectUriInput.value.trim(),
      });
      workosSuccess.value = true;
      workosApiKeyInput.value = "";
      await settingsCtx.refresh();
    } catch (e) {
      workosError.value = String(e);
    } finally {
      workosLoading.value = false;
    }
  });

  const handleCFUpdate = $(async () => {
    if (!cfAccountIdInput.value.trim() || !cfApiTokenInput.value.trim()) {
      cfError.value = "Account ID and API Token are required";
      return;
    }
    cfLoading.value = true;
    cfError.value = null;
    cfSuccess.value = false;

    try {
      // Validate with Cloudflare first (like in deploy page)
      await invoke("validate_cloudflare_connection", {
        cfAccountId: cfAccountIdInput.value.trim(),
        cfApiToken: cfApiTokenInput.value.trim()
      });

      if (cfConnection.value) {
        await invoke("delete_connection", { id: cfConnection.value.id });
      }
      
      await invoke("create_connection", {
        data: {
          name: "Cloudflare",
          service: "cloudflare",
          access_token: cfApiTokenInput.value.trim(),
          extra: cfAccountIdInput.value.trim(),
          provider: "cloudflare"
        }
      });
      
      cfSuccess.value = true;
      cfApiTokenInput.value = "";
      
      // refresh
      const cfConns: any[] = await invoke("list_connections", { service: "cloudflare" });
      if (cfConns && cfConns.length > 0) cfConnection.value = cfConns[0];
    } catch (e) {
      cfError.value = String(e);
    } finally {
      cfLoading.value = false;
    }
  });

  const handleR2Update = $(async () => {
    if (!r2AccountIdInput.value.trim() || !r2AccessKeyInput.value.trim() || !r2SecretKeyInput.value.trim()) {
      r2Error.value = "Account ID, Access Key ID, and Secret Access Key are required";
      return;
    }
    r2Loading.value = true;
    r2Error.value = null;
    r2Success.value = false;

    try {
      if (r2Connection.value) {
        await invoke("delete_connection", { id: r2Connection.value.id });
      }
      
      await invoke("create_connection", {
        data: {
          name: "Cloudflare R2",
          service: "cloudflare_r2",
          access_token: r2AccessKeyInput.value.trim(),
          refresh_token: r2SecretKeyInput.value.trim(),
          extra: r2AccountIdInput.value.trim(),
        }
      });
      
      r2Success.value = true;
      r2SecretKeyInput.value = "";
      
      // refresh
      const conns: any[] = await invoke("list_connections", { service: "cloudflare_r2" });
      if (conns && conns.length > 0) {
        r2Connection.value = conns[0];
      }
    } catch (e) {
      r2Error.value = String(e);
    } finally {
      r2Loading.value = false;
    }
  });

  return (
    <>
      <div>
        {loading && <div style="color:var(--text-secondary);">Loading...</div>}
        {error.value && <div class="msg-error">{error.value}</div>}

        {loading ? null : creds && (
          <>
            {!creds.has_user_db && (
              <div class="notice-banner">
                <div style="font-size:2rem;">🗄️</div>
                <p>No database connected yet. Contact admin to set up Turso.</p>
              </div>
            )}

            {creds.has_user_db && (
              <div class="cred-grid">
                {/* ── Turso Database ── */}
                <div class="cred-section" style="margin-bottom: 0;">
                  <div class="section-header">
                    <span class="section-icon">
                      <img src={tursoLogo} alt="Turso" width={24} height={24} />
                    </span>
                    <span class="section-title">Turso Database</span>
                    <span class="section-badge">Connected</span>
                  </div>

                  <div class="meta-row">
                    <LuLink style={iconStyle} />
                    <span class="meta-label">URL</span>
                    <span class="meta-value">{creds.turso_url}</span>
                  </div>
                  <div class="meta-row">
                    <LuKey style={iconStyle} />
                    <span class="meta-label">Token</span>
                    <span class="meta-value">{creds.turso_token_masked}</span>
                  </div>

                  <div style="flex: 1; min-height: 1rem;" />

                  <details class="update-details">
                    <summary><LuPencil style={iconStyle} /> Update Connection</summary>
                    <div class="update-form-body">
                      <div class="field">
                        <label>Database URL</label>
                        <input type="url" value={tursoUrlInput.value} onInput$={(e) => tursoUrlInput.value = (e.target as HTMLInputElement).value} required />
                      </div>
                      <div class="field">
                        <label>New Auth Token</label>
                        <input type="password" value={tursoTokenInput.value} onInput$={(e) => tursoTokenInput.value = (e.target as HTMLInputElement).value} placeholder="Paste new token to rotate" required />
                      </div>
                      {tursoError.value && <div class="msg-error">{tursoError.value}</div>}
                      {tursoSuccess.value && <div class="msg-success">✓ Database updated &amp; cache invalidated</div>}
                      <button onClick$={handleTursoUpdate} class="btn-save" disabled={tursoLoading.value}>
                        {tursoLoading.value ? "Testing & saving…" : "Test & Save"}
                      </button>
                    </div>
                  </details>
                </div>

                {/* ── WorkOS Auth ── */}
                <div class="cred-section" style="margin-bottom: 0;">
                  <div class="section-header">
                    <span class="section-icon">
                      <img src={workosLogo} alt="WorkOS" width={24} height={24} />
                    </span>
                    <span class="section-title">WorkOS Authentication</span>
                    {creds.has_workos
                      ? <span class="section-badge">Connected</span>
                      : <span class="section-badge warn">Not configured</span>
                    }
                  </div>

                  {creds.has_workos ? (
                    <>
                      <div class="meta-row">
                        <LuUser style={iconStyle} />
                        <span class="meta-label">Client ID</span>
                        <span class="meta-value">{creds.workos_client_id}</span>
                      </div>
                      <div class="meta-row">
                        <LuKey style={iconStyle} />
                        <span class="meta-label">API Key</span>
                        <span class="meta-value">{creds.workos_api_key_masked}</span>
                      </div>
                      {creds.workos_redirect_uri && (
                        <div class="meta-row">
                          <LuArrowRight style={iconStyle} />
                          <span class="meta-label">Redirect URI</span>
                          <span class="meta-value">{creds.workos_redirect_uri}</span>
                        </div>
                      )}
                    </>
                  ) : (
                    <p style="font-size:0.85rem;color:var(--text-secondary);margin:0 0 1rem;">
                      Required if you sell products or collect payments.{" "}
                      <a href="https://workos.com" target="_blank" rel="noopener noreferrer"
                        style="color:var(--accent);text-decoration:none;font-weight:600;">
                        Create a free WorkOS account ↗
                      </a>
                    </p>
                  )}

                  <div style="flex: 1; min-height: 1rem;" />

                  <details class="update-details">
                    <summary><LuPencil style={iconStyle} /> {creds.has_workos ? "Update Credentials" : "Add WorkOS Credentials"}</summary>
                    <div class="update-form-body">
                      <div class="field">
                        <label>Client ID</label>
                        <input type="text" value={workosClientIdInput.value} onInput$={(e) => workosClientIdInput.value = (e.target as HTMLInputElement).value} placeholder="client_01..." required />
                      </div>
                      <div class="field">
                        <label>API Key (Secret Key)</label>
                        <input type="password" value={workosApiKeyInput.value} onInput$={(e) => workosApiKeyInput.value = (e.target as HTMLInputElement).value} placeholder="sk_test_..." required />
                      </div>
                      <div class="field">
                        <label>Redirect URI</label>
                        <input type="url" value={workosRedirectUriInput.value} onInput$={(e) => workosRedirectUriInput.value = (e.target as HTMLInputElement).value} placeholder="https://yourdomain.com/auth/callback" />
                        <p style="font-size:0.72rem;color:var(--text-secondary);margin-top:0.3rem;">
                          Must match what you registered in WorkOS dashboard. Defaults to your platform's <code>/auth/callback</code> if left blank.
                        </p>
                      </div>
                      {workosError.value && <div class="msg-error">{workosError.value}</div>}
                      {workosSuccess.value && <div class="msg-success">✓ WorkOS credentials saved</div>}
                      <button onClick$={handleWorkosUpdate} class="btn-save" disabled={workosLoading.value}>
                        {workosLoading.value ? "Saving…" : "Save"}
                      </button>
                    </div>
                  </details>
                </div>

                {/* ── Cloudflare R2 ── */}
                <div class="cred-section" style="margin-bottom: 0;">
                  <div class="section-header">
                    <span class="section-icon">
                      <img src={r2Logo} alt="Cloudflare R2" width={24} height={24} />
                    </span>
                    <span class="section-title">Cloudflare R2</span>
                    {r2Connection.value
                      ? <span class="section-badge">Connected</span>
                      : <span class="section-badge warn">Not configured</span>
                    }
                  </div>

                  {r2Connection.value ? (
                    <>
                      <div class="meta-row">
                        <LuUser style={iconStyle} />
                        <span class="meta-label">Account ID</span>
                        <span class="meta-value">{r2Connection.value.extra}</span>
                      </div>
                      <div class="meta-row">
                        <LuKey style={iconStyle} />
                        <span class="meta-label">Access Key ID</span>
                        <span class="meta-value">{r2Connection.value.access_token}</span>
                      </div>
                      <div class="meta-row">
                        <LuLink style={iconStyle} />
                        <span class="meta-label">S3 Endpoint</span>
                        <span class="meta-value">https://{r2Connection.value.extra}.r2.cloudflarestorage.com</span>
                      </div>
                    </>
                  ) : (
                    <p style="font-size:0.85rem;color:var(--text-secondary);margin:0 0 1rem;">
                      Required for file, image, and video uploads. Create an API token with R2 permissions in your Cloudflare dashboard.
                    </p>
                  )}

                  <div style="flex: 1; min-height: 1rem;" />

                  <details class="update-details">
                    <summary><LuPencil style={iconStyle} /> {r2Connection.value ? "Update Credentials" : "Add R2 Credentials"}</summary>
                    <div class="update-form-body">
                      <div class="field">
                        <label>Account ID</label>
                        <input type="text" value={r2AccountIdInput.value} onInput$={(e) => r2AccountIdInput.value = (e.target as HTMLInputElement).value} placeholder="cf_account_id..." required />
                      </div>
                      <div class="field">
                        <label>Access Key ID</label>
                        <input type="text" value={r2AccessKeyInput.value} onInput$={(e) => r2AccessKeyInput.value = (e.target as HTMLInputElement).value} placeholder="Access Key ID..." required />
                      </div>
                      <div class="field">
                        <label>Secret Access Key</label>
                        <input type="password" value={r2SecretKeyInput.value} onInput$={(e) => r2SecretKeyInput.value = (e.target as HTMLInputElement).value} placeholder="Secret Access Key..." required />
                      </div>
                      {r2Error.value && <div class="msg-error">{r2Error.value}</div>}
                      {r2Success.value && <div class="msg-success">✓ Cloudflare R2 credentials saved</div>}
                      <button onClick$={handleR2Update} class="btn-save" disabled={r2Loading.value}>
                        {r2Loading.value ? "Saving…" : "Save"}
                      </button>
                    </div>
                  </details>
                </div>

                {/* ── Cloudflare API ── */}
                <div class="cred-section" style="margin-bottom: 0;">
                  <div class="section-header">
                    <span class="section-icon">
                      <img src={cloudflareLogo} alt="Cloudflare API" width={24} height={24} />
                    </span>
                    <span class="section-title">Cloudflare API</span>
                    {cfConnection.value
                      ? <span class="section-badge">Connected</span>
                      : <span class="section-badge warn">Not configured</span>
                    }
                  </div>

                  {cfConnection.value ? (
                    <>
                      <div class="meta-row">
                        <LuUser style={iconStyle} />
                        <span class="meta-label">Account ID</span>
                        <span class="meta-value">{cfConnection.value.extra}</span>
                      </div>
                      <div class="meta-row">
                        <LuKey style={iconStyle} />
                        <span class="meta-label">API Token</span>
                        <span class="meta-value">••••••••••••••••••••••••••••••••</span>
                      </div>
                    </>
                  ) : (
                    <p style="font-size:0.85rem;color:var(--text-secondary);margin:0 0 1rem;">
                      Required to deploy your frontend and manage custom domains automatically.
                    </p>
                  )}

                  <div style="flex: 1; min-height: 1rem;" />

                  <details class="update-details">
                    <summary><LuPencil style={iconStyle} /> {cfConnection.value ? "Update Credentials" : "Add CF Credentials"}</summary>
                    <div class="update-form-body">
                      <div class="field">
                        <label>Account ID</label>
                        <input type="text" value={cfAccountIdInput.value} onInput$={(e) => cfAccountIdInput.value = (e.target as HTMLInputElement).value} placeholder="cf_account_id..." required />
                      </div>
                      <div class="field">
                        <label>API Token (Edit/Deploy access)</label>
                        <input type="password" value={cfApiTokenInput.value} onInput$={(e) => cfApiTokenInput.value = (e.target as HTMLInputElement).value} placeholder="CF API Token..." required />
                      </div>
                      {cfError.value && <div class="msg-error">{cfError.value}</div>}
                      {cfSuccess.value && <div class="msg-success">✓ Cloudflare API credentials saved</div>}
                      <button onClick$={handleCFUpdate} class="btn-save" disabled={cfLoading.value}>
                        {cfLoading.value ? "Testing & saving…" : "Test & Save"}
                      </button>
                    </div>
                  </details>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
});

export const head: DocumentHead = {
  title: "Credentials | Settings",
};

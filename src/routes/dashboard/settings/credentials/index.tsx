import { component$, useStylesScoped$, useSignal, $, useVisibleTask$ } from "@builder.io/qwik";
import { type DocumentHead } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import tursoLogo from "~/assets/turso.svg";
import workosLogo from "~/assets/workos.svg";

const STYLES = `
  /* No-DB banner */
  .notice-banner { display:flex; flex-direction:column; align-items:center; gap:1rem; padding:2.5rem; background:var(--surface-2); border:1px solid var(--border); border-radius:0.875rem; text-align:center; }
  .notice-banner p { color:var(--text-secondary); font-size:0.9rem; margin:0; }
  
  /* Grid Layout */
  .cred-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 1.25rem; align-items: start; }
  @media(max-width:768px){ .cred-grid { grid-template-columns: 1fr; } }
  
  /* Section card */
  .cred-section { background:var(--surface-2); border:1px solid var(--border); border-radius:0.875rem; padding:1.5rem; margin-bottom:1.25rem; }
  .section-header { display:flex; align-items:center; gap:0.75rem; margin-bottom:1rem; }
  .section-icon { font-size:1.25rem; flex-shrink:0; }
  .section-title { font-size:1rem; font-weight:700; color:var(--text-primary); }
  .section-badge { font-size:0.65rem; font-weight:700; text-transform:uppercase; letter-spacing:0.06em; padding:0.15rem 0.5rem; border-radius:0.35rem; background:color-mix(in srgb,#10b981 12%,var(--surface)); color:#059669; border:1px solid color-mix(in srgb,#10b981 25%,var(--border)); }
  .section-badge.warn { background:color-mix(in srgb,#f59e0b 12%,var(--surface)); color:#b45309; border-color:color-mix(in srgb,#f59e0b 25%,var(--border)); }

  /* Meta rows */
  .meta-row { display:flex; align-items:center; gap:0.5rem; font-size:0.825rem; color:var(--text-primary); margin-bottom:0.35rem; flex-wrap:wrap; }
  .meta-label { font-weight:600; color:var(--text-secondary); min-width:90px; flex-shrink:0; font-size:0.78rem; text-transform:uppercase; letter-spacing:0.04em; }
  .meta-value { font-family:monospace; font-size:0.8rem; background:var(--surface); border:1px solid var(--border); border-radius:0.375rem; padding:0.15rem 0.5rem; color:var(--text-primary); overflow:hidden; text-overflow:ellipsis; max-width:440px; white-space:nowrap; }
  .status-dot { width:8px; height:8px; border-radius:50%; background:#10b981; flex-shrink:0; }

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

interface CentralCredentials {
  has_user_db: boolean;
  has_workos: boolean;
  turso_url: string;
  turso_token_masked: string;
  workos_client_id: string;
  workos_api_key_masked: string;
  workos_redirect_uri: string;
}

export default component$(() => {
  useStylesScoped$(STYLES);

  const creds = useSignal<CentralCredentials | null>(null);
  const loading = useSignal(true);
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

  const fetchCreds = $(async () => {
    try {
      loading.value = true;
      const data = await invoke<CentralCredentials>("get_central_credentials");
      creds.value = data;
      tursoUrlInput.value = data.turso_url;
      workosClientIdInput.value = data.workos_client_id;
      workosRedirectUriInput.value = data.workos_redirect_uri;
    } catch (e) {
      error.value = String(e);
    } finally {
      loading.value = false;
    }
  });

  useVisibleTask$(() => {
    fetchCreds();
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
      await fetchCreds();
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
      await fetchCreds();
    } catch (e) {
      workosError.value = String(e);
    } finally {
      workosLoading.value = false;
    }
  });

  return (
    <>
      <div>
        {loading.value && <div style="color:var(--text-secondary);">Loading...</div>}
        {error.value && <div class="msg-error">{error.value}</div>}

        {!loading.value && creds.value && (
          <>
            {!creds.value.has_user_db && (
              <div class="notice-banner">
                <div style="font-size:2rem;">🗄️</div>
                <p>No database connected yet. Contact admin to set up Turso.</p>
              </div>
            )}

            {creds.value.has_user_db && (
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
                    <span class="status-dot" />
                    <span class="meta-value" style="max-width:100%;">{creds.value.turso_url}</span>
                  </div>
                  <div class="meta-row">
                    <span class="meta-label">Token</span>
                    <span class="meta-value">{creds.value.turso_token_masked}</span>
                  </div>

                  <div class="section-divider" />

                  <details class="update-details">
                    <summary>✏️ Update Connection</summary>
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
                    {creds.value.has_workos
                      ? <span class="section-badge">Connected</span>
                      : <span class="section-badge warn">Not configured</span>
                    }
                  </div>

                  {creds.value.has_workos ? (
                    <>
                      <div class="meta-row">
                        <span class="meta-label">Client ID</span>
                        <span class="meta-value">{creds.value.workos_client_id}</span>
                      </div>
                      <div class="meta-row">
                        <span class="meta-label">API Key</span>
                        <span class="meta-value">{creds.value.workos_api_key_masked}</span>
                      </div>
                      {creds.value.workos_redirect_uri && (
                        <div class="meta-row">
                          <span class="meta-label">Redirect URI</span>
                          <span class="meta-value">{creds.value.workos_redirect_uri}</span>
                        </div>
                      )}
                      <div class="section-divider" />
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

                  <details class="update-details">
                    <summary>{creds.value.has_workos ? "✏️ Update Credentials" : "➕ Add WorkOS Credentials"}</summary>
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

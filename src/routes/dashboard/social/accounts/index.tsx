import { component$, useSignal, $, useStylesScoped$, useVisibleTask$ } from "@builder.io/qwik";
import { type DocumentHead, Link } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";

const STYLES = `
  .accounts-layout { display:grid; grid-template-columns:1fr 340px; gap:1.5rem; }
  @media(max-width:1024px){ .accounts-layout { grid-template-columns:1fr; } }

  .account-list { display:flex; flex-direction:column; gap:0.75rem; }
  .account-card { background:var(--surface-2); border:1px solid var(--border); border-radius:0.75rem; padding:1.25rem; display:flex; align-items:center; gap:1rem; }
  .account-avatar { width:3rem; height:3rem; border-radius:50%; border:1px solid var(--border); display:flex; align-items:center; justify-content:center; font-size:1.25rem; font-weight:700; background:var(--surface); color:var(--text-primary); flex-shrink:0; }
  .account-info { flex:1; min-width:0; }
  .account-name { font-size:0.95rem; font-weight:700; color:var(--text-primary); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .account-sub { font-size:0.75rem; color:var(--text-secondary); text-transform:capitalize; margin-top:0.15rem; }
  .account-badges { display:flex; gap:0.35rem; flex-wrap:wrap; margin-top:0.35rem; }
  .badge { padding:0.15rem 0.5rem; border-radius:1rem; font-size:0.68rem; font-weight:600; }
  .badge.connected { background:#dcfce7; color:#166534; }
  .badge.disconnected { background:#fee2e2; color:#991b1b; }
  .badge.byok { background:#dbeafe; color:#1d4ed8; }
  .badge.platform-key { background:#fef9c3; color:#92400e; }
  .account-actions { display:flex; gap:0.5rem; flex-shrink:0; }
  .btn-sm { padding:0.35rem 0.75rem; border-radius:0.5rem; font-size:0.775rem; font-weight:500; cursor:pointer; border:1px solid var(--border); background:var(--surface); color:var(--text-primary); transition:opacity 0.15s; }
  .btn-sm:hover { opacity:0.8; }
  .btn-danger { background:#fee2e2; color:#991b1b; border-color:#fecaca; }

  .connect-panel { background:var(--surface-2); border:1px solid var(--border); border-radius:0.75rem; padding:1.25rem; height:fit-content; position:sticky; top:calc(3rem + 2rem + 1rem); }
  .connect-panel-title { font-size:0.95rem; font-weight:700; color:var(--text-primary); margin-bottom:1rem; }
  .platform-grid { display:grid; grid-template-columns:1fr 1fr; gap:0.5rem; margin-bottom:1rem; }
  .platform-btn { padding:0.625rem 0.5rem; border:1px solid var(--border); border-radius:0.5rem; background:var(--surface); color:var(--text-primary); font-size:0.8rem; font-weight:500; cursor:pointer; text-align:center; display:flex; flex-direction:column; align-items:center; gap:0.25rem; transition:border-color 0.15s,background 0.15s; }
  .platform-btn:hover { border-color:var(--accent); background:color-mix(in srgb,var(--accent) 5%,var(--surface)); }
  .platform-btn.selected { border-color:var(--accent); background:color-mix(in srgb,var(--accent) 10%,var(--surface-2)); box-shadow:0 0 0 2px color-mix(in srgb,var(--accent) 20%,transparent); }
  .platform-icon { font-size:1.4rem; }

  .btn-oauth { width:100%; padding:0.7rem; border-radius:0.5rem; background:var(--button-primary-bg); color:var(--button-primary-text); font-size:0.9rem; font-weight:700; border:none; cursor:pointer; margin-bottom:1rem; display:flex; align-items:center; justify-content:center; gap:0.5rem; transition:opacity 0.15s,transform 0.1s; }
  .btn-oauth:hover { opacity:0.88; transform:translateY(-1px); }
  .btn-oauth:disabled { opacity:0.4; cursor:not-allowed; transform:none; }

  .divider { height:1px; background:var(--border); margin:1rem 0; }
  .byok-title { font-size:0.8rem; font-weight:700; color:var(--text-primary); margin-bottom:0.5rem; }
  .form-label { font-size:0.72rem; font-weight:600; text-transform:uppercase; letter-spacing:0.04em; color:var(--text-secondary); display:block; margin-bottom:0.3rem; margin-top:0.6rem; }
  .form-input { width:100%; padding:0.5rem 0.75rem; background:var(--surface); border:1px solid var(--border); border-radius:0.5rem; color:var(--text-primary); font-size:0.875rem; box-sizing:border-box; }
  .form-input:focus { outline:none; border-color:var(--accent); }
  .btn-full { width:100%; padding:0.625rem; border-radius:0.5rem; background:var(--button-primary-bg); color:var(--button-primary-text); font-size:0.875rem; font-weight:600; border:none; cursor:pointer; margin-top:0.75rem; transition:opacity 0.15s; }
  .btn-full:hover { opacity:0.88; }
  .btn-full:disabled { opacity:0.5; cursor:not-allowed; }

  .conn-list { display:flex; flex-direction:column; gap:0.5rem; margin-top:1rem; }
  .conn-item { display:flex; align-items:center; gap:0.5rem; padding:0.5rem 0.625rem; border:1px solid var(--border); border-radius:0.5rem; font-size:0.8rem; }
  .conn-name { flex:1; color:var(--text-primary); font-weight:500; }
  .conn-svc { color:var(--text-secondary); font-size:0.72rem; text-transform:capitalize; }
  .empty-state { text-align:center; padding:3rem; color:var(--text-secondary); }

  .success-banner { background:#dcfce7; color:#166534; border:1px solid #bbf7d0; border-radius:0.5rem; padding:0.625rem 1rem; font-size:0.825rem; font-weight:600; margin-bottom:1.25rem; display:flex; align-items:center; gap:0.5rem; }
  .error-banner  { background:#fee2e2; color:#991b1b; border:1px solid #fecaca; border-radius:0.5rem; padding:0.625rem 1rem; font-size:0.825rem; font-weight:600; margin-bottom:1.25rem; display:flex; align-items:center; gap:0.5rem; }
  .key-hint { background:color-mix(in srgb,var(--accent) 8%,var(--surface)); border:1px solid color-mix(in srgb,var(--accent) 30%,var(--border)); border-radius:0.5rem; padding:0.75rem; font-size:0.78rem; color:var(--text-secondary); line-height:1.5; margin-bottom:1rem; }
  .key-hint a { color:var(--accent); font-weight:600; text-decoration:none; }
  .key-hint a:hover { text-decoration:underline; }
`;

const PLATFORM_ICONS: Record<string, string> = {
  twitter:"𝕏", instagram:"📸", facebook:"📘", linkedin:"💼",
  tiktok:"🎵", youtube:"▶️", pinterest:"📌", threads:"🧵",
  reddit:"🤖", bluesky:"🦋", snapchat:"👻",
};
const PLATFORMS = Object.keys(PLATFORM_ICONS);

export default component$(() => {
  useStylesScoped$(STYLES);

  const accounts = useSignal<any[]>([]);
  const connections = useSignal<any[]>([]);
  const loading = useSignal(true);

  const selPlatform   = useSignal("");
  const byokName      = useSignal("My Zernio Key");
  const byokKey       = useSignal("");
  const savingByok    = useSignal(false);
  const disconnecting = useSignal<string | null>(null);

  const fetchData = $(async () => {
    loading.value = true;
    try {
      const [accs, conns] = await Promise.all([
        invoke("list_social_accounts"),
        invoke("list_connections", { service: "zernio" })
      ]);
      accounts.value = accs as any[];
      connections.value = conns as any[];
    } catch (err) {
      console.error("[dashboard/social/accounts] fetch error:", err);
    } finally {
      loading.value = false;
    }
  });

  useVisibleTask$(async () => {
    await fetchData();
  });

  const connectPlatform = $(async () => {
    if (!selPlatform.value) return;
    try {
      const { open } = await import("@tauri-apps/plugin-shell");
      await open(`https://zernio.com/api/social/connect/initiate?platform=${selPlatform.value}`);
    } catch (err) {
      console.error("Failed to open OAuth:", err);
    }
  });

  const saveByok = $(async () => {
    if (!byokKey.value.trim()) return;
    savingByok.value = true;
    try {
      await invoke("create_connection", {
        data: {
          name: byokName.value || "Zernio API Key",
          service: "zernio",
          client_id: byokKey.value
        }
      });
      byokKey.value = "";
      await fetchData();
    } catch (err) {
      console.error("Failed to save BYOK:", err);
    } finally {
      savingByok.value = false;
    }
  });

  const disconnect = $(async (id: string) => {
    disconnecting.value = id;
    try {
      await invoke("disconnect_social_account", { id });
      await fetchData();
    } catch (err) {
      console.error("Failed to disconnect:", err);
    } finally {
      disconnecting.value = null;
    }
  });

  return (
    <>
      {loading.value ? (
        <div class="empty-state">Loading accounts...</div>
      ) : (
        <div class="accounts-layout">
          {/* Accounts list */}
          <div>
            <div style="font-size:0.875rem;font-weight:700;color:var(--text-primary);margin-bottom:0.75rem;">
              Connected Accounts ({accounts.value.length})
            </div>
            {accounts.value.length === 0 ? (
              <div class="empty-state">No accounts connected yet. Use the panel to connect one.</div>
            ) : (
              <div class="account-list">
                {accounts.value.map((a: any) => (
                  <div class="account-card" key={a.id}>
                    <div class="account-avatar">{PLATFORM_ICONS[a.platform] || "🌐"}</div>
                    <div class="account-info">
                      <div class="account-name">{a.displayName || a.username || a.platform}</div>
                      <div class="account-sub">{a.platform} · {a.connectionMode || "zernio"}</div>
                      <div class="account-badges">
                        <span class={`badge ${a.isConnected ? "connected" : "disconnected"}`}>
                          {a.isConnected ? "Connected" : "Disconnected"}
                        </span>
                        {a.connectionMode === "byok" && <span class="badge byok">BYOK</span>}
                        {a.connectionMode === "platform" && <span class="badge platform-key">Platform</span>}
                        {a.connectionMode === "zernio" && <span class="badge byok">Zernio</span>}
                      </div>
                    </div>
                    <div class="account-actions">
                      <button class="btn-sm btn-danger" disabled={disconnecting.value === a.id} onClick$={() => disconnect(a.id)}>
                        {disconnecting.value === a.id ? "…" : "Disconnect"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {connections.value.length > 0 && (
              <>
                <div style="font-size:0.875rem;font-weight:700;color:var(--text-primary);margin:1.5rem 0 0.75rem;">
                  Zernio API Keys ({connections.value.length})
                </div>
                <div class="conn-list">
                  {connections.value.map((c: any) => (
                    <div class="conn-item" key={c.id}>
                      <div class="conn-name">{c.name || c.label}</div>
                      <div class="conn-svc">{c.service}</div>
                      <span style="font-size:0.7rem;background:#dcfce7;color:#166534;padding:0.15rem 0.4rem;border-radius:1rem;font-weight:600;">Active</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Connect panel */}
          <div class="connect-panel">
            <div class="connect-panel-title">🔗 Connect Account</div>

            <div class="key-hint">
              💡 Works with <strong>your own Zernio key</strong> (BYOK, no limits) or our <strong>platform key</strong> (free tier, rate-limited). Add BYOK below for full control.
            </div>

            <div style="font-size:0.72rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-secondary);margin-bottom:0.5rem;">
              1. Pick a Platform
            </div>
            <div class="platform-grid">
              {PLATFORMS.map((p) => (
                <button
                  key={p}
                  class={`platform-btn${selPlatform.value === p ? " selected" : ""}`}
                  onClick$={() => selPlatform.value = selPlatform.value === p ? "" : p}
                >
                  <span class="platform-icon">{PLATFORM_ICONS[p]}</span>
                  <span style="text-transform:capitalize;">{p}</span>
                </button>
              ))}
            </div>

            {selPlatform.value && (
              <button class="btn-oauth" onClick$={connectPlatform}>
                🔐 Connect {selPlatform.value.charAt(0).toUpperCase() + selPlatform.value.slice(1)} via Zernio
              </button>
            )}

            <div class="divider" />

            <div class="byok-title">2. Add Zernio API Key (BYOK)</div>
            <div style="font-size:0.78rem;color:var(--text-secondary);line-height:1.5;margin-bottom:0.75rem;">
              Get from <a href="https://zernio.com" target="_blank" rel="noopener" style="color:var(--accent);font-weight:600;">zernio.com</a> → Settings → API Keys. Format: <code>sk_...</code>
            </div>

            <label class="form-label">Label</label>
            <input class="form-input" type="text" placeholder="My Zernio Key" value={byokName.value}
              onInput$={(e) => byokName.value = (e.target as HTMLInputElement).value} />

            <label class="form-label">API Key</label>
            <input class="form-input" type="password" placeholder="sk_..." value={byokKey.value}
              onInput$={(e) => byokKey.value = (e.target as HTMLInputElement).value} />

            <button class="btn-full" disabled={!byokKey.value.trim() || savingByok.value} onClick$={saveByok}>
              {savingByok.value ? "Saving…" : "Save API Key"}
            </button>
          </div>
        </div>
      )}
    </>
  );
});

export const head: DocumentHead = {
  title: "Accounts — Social",
  meta: [{ name: "description", content: "Connect and manage your social media accounts and Zernio API keys." }],
};

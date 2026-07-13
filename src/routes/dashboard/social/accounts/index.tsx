import { component$, useSignal, $, useStylesScoped$, useContext } from "@builder.io/qwik";
import { type DocumentHead, useNavigate } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import { SocialContext } from "../layout";
import zernioLogo from "~/assets/zernio.svg?raw";
import { svg as twitterSvg } from "thesvg/twitter";
import { svg as instagramSvg } from "thesvg/instagram";
import { svg as facebookSvg } from "thesvg/facebook";
import { svg as linkedinSvg } from "thesvg/linkedin";
import { svg as tiktokSvg } from "thesvg/tiktok";
import { svg as youtubeSvg } from "thesvg/youtube";
import { svg as pinterestSvg } from "thesvg/pinterest";
import { svg as threadsSvg } from "thesvg/threads";
import { svg as redditSvg } from "thesvg/reddit";
import { svg as blueskySvg } from "thesvg/bluesky";
import { svg as snapchatSvg } from "thesvg/snapchat";

const STYLES = `
  .accounts-layout { display:grid; grid-template-columns:1fr 340px; gap:1.5rem; }
  @media(max-width:1024px){ .accounts-layout { grid-template-columns:1fr; } }
  .account-list { display:flex; flex-direction:column; gap:0.75rem; }
  .account-card { background:var(--surface-2); border:1px solid var(--border); border-radius:0.75rem; padding:0.7rem; display:flex; align-items:center; gap:1rem; }
  .account-avatar { width:2.5rem; height:2.5rem; border-radius:0.5rem; border:1px solid var(--border); padding:0.4rem; display:flex; align-items:center; justify-content:center; font-size:1.25rem; font-weight:700; background:var(--surface-1); color:var(--text-primary); flex-shrink:0; }
  .account-avatar :global(svg) { width:1.5rem !important; height:1.5rem !important; display:block; }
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
  .platform-grid { display:grid; grid-template-columns:repeat(3, 1fr); gap:0.5rem; margin-bottom:1rem; }
  .platform-btn { padding:0.625rem 0.5rem; border:1px solid var(--border); border-radius:0.5rem; background:var(--surface); color:var(--text-primary); font-size:0.8rem; font-weight:500; cursor:pointer; text-align:center; display:flex; flex-direction:column; align-items:center; gap:0.25rem; transition:border-color 0.15s,background 0.15s; }
  .platform-btn:hover { border-color:var(--border-hover); background:var(--surface-3); }
  .platform-btn.selected { border-color:var(--accent); background:color-mix(in srgb,var(--accent) 8%,var(--surface)); color:var(--accent); font-weight:700; }
  .platform-icon { font-size:1.15rem; display:flex; align-items:center; justify-content:center; }
  .platform-icon :global(svg) { width:1.5rem !important; height:1.5rem !important; }
  .btn-oauth { width:100%; padding:0.7rem; border-radius:0.5rem; background:var(--button-primary-bg); color:var(--button-primary-text); font-size:0.9rem; font-weight:700; border:none; cursor:pointer; margin-bottom:1rem; display:flex; align-items:center; justify-content:center; gap:0.5rem; transition:opacity 0.15s,transform 0.1s; }
  .btn-oauth:hover { opacity:0.88; transform:translateY(-1px); }
  .btn-oauth:disabled { opacity:0.4; cursor:not-allowed; transform:none; }
  .divider { height:1px; background:var(--border); margin:1rem 0; }
  .btn-full { width:100%; padding:0.625rem; border-radius:0.5rem; background:var(--button-primary-bg); color:var(--button-primary-text); font-size:0.875rem; font-weight:600; border:none; cursor:pointer; margin-top:0.75rem; transition:opacity 0.15s; }
  .btn-full:hover { opacity:0.88; }
  .btn-full:disabled { opacity:0.5; cursor:not-allowed; }
  .skeleton { background:var(--surface-3); border-radius:0.25rem; animation:pulse 1.5s infinite; }
  @keyframes pulse { 0% { opacity:0.6; } 50% { opacity:1; } 100% { opacity:0.6; } }
  @keyframes spin { 100% { transform:rotate(360deg); } }
`;

const wrapIcon = (svg: string) => svg.replace('<svg ', '<svg style="width:100%;height:100%;display:block;" ');
const PLATFORM_ICONS: Record<string, string> = {
  twitter: wrapIcon(twitterSvg), instagram: wrapIcon(instagramSvg), facebook: wrapIcon(facebookSvg),
  linkedin: wrapIcon(linkedinSvg), tiktok: wrapIcon(tiktokSvg), youtube: wrapIcon(youtubeSvg),
  pinterest: wrapIcon(pinterestSvg), threads: wrapIcon(threadsSvg), reddit: wrapIcon(redditSvg),
  bluesky: wrapIcon(blueskySvg), snapchat: wrapIcon(snapchatSvg),
};
const PLATFORMS = Object.keys(PLATFORM_ICONS);
const ZERNIO_LOGO_WRAPPED = wrapIcon(zernioLogo);

export default component$(() => {
  useStylesScoped$(STYLES);
  const store = useContext(SocialContext);
  const syncingConn = useSignal<string | null>(null);
  const syncError = useSignal("");
  const disconnecting = useSignal<string | null>(null);
  const selPlatform = useSignal("");
  const nav = useNavigate();

  const connectPlatform = $(async (connectionId?: string) => {
    if (!selPlatform.value) return;
    try {
      const conn = store.connections.find((c: any) => c.id === connectionId);
      if (!conn) return;
      const apiKey = conn.client_id || conn.clientId;
      if (!apiKey) { alert("Missing API key."); return; }
      
      let externalProfileId = conn.external_profile_id || conn.externalProfileId;
      const ZERNIO_BASE = "https://zernio.com/api/v1";
      
      if (!externalProfileId) {
        try {
          const createResp = await fetch(`${ZERNIO_BASE}/profiles`, {
            method: "POST",
            headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
            body: JSON.stringify({ name: "Desktop App User", description: "Created via Desktop App" }),
          });
          if (createResp.ok) {
            const body = await createResp.json();
            externalProfileId = body.profile?._id || body._id;
          }
        } catch (err) { console.warn(err); }
      }
      
      if (!externalProfileId) { alert("Could not create Zernio Profile."); return; }
      
      const connectParams = new URLSearchParams();
      connectParams.set("profileId", externalProfileId);
      connectParams.set("state", btoa(JSON.stringify({ platform: selPlatform.value, ts: Date.now(), mode: "desktop" })));
      
      // Attempting to use a deep link for the desktop app so it doesn't redirect to the webapp's /signin
      connectParams.set("redirectUri", "businesskit://oauth-callback");
      
      const res = await fetch(`${ZERNIO_BASE}/connect/${selPlatform.value}?${connectParams.toString()}`, {
        headers: { "Authorization": `Bearer ${apiKey}` }
      });
      
      if (res.ok) {
        const data = await res.json();
        if (data.authUrl) {
          const { open } = await import("@tauri-apps/plugin-shell");
          await open(data.authUrl);
        }
      }
    } catch (err) { console.error(err); }
  });

  const disconnect = $(async (id: string) => {
    disconnecting.value = id;
    try {
      await invoke("disconnect_social_account", { id });
      await store.refresh();
    } finally { disconnecting.value = null; }
  });

  const syncConnection = $(async (connId: string) => {
    syncingConn.value = connId;
    syncError.value = "";
    try {
      const conn = store.connections.find(c => c.id === connId);
      if (!conn) { syncError.value = "Connection not found locally."; return; }
      if (!conn.service?.toLowerCase().includes("zernio")) return;
      
      const apiKey = conn.client_id || conn.clientId;
      if (!apiKey) { syncError.value = "Missing API key in connection row."; return; }
      
      const profileId = conn.external_profile_id || conn.externalProfileId;
      const url = profileId 
        ? `https://zernio.com/api/v1/accounts?profileId=${profileId}`
        : "https://zernio.com/api/v1/accounts";
        
      const res = await fetch(url, {
        headers: { "Authorization": `Bearer ${apiKey}`, "Accept": "application/json" }
      });
      
      if (res.ok) {
        const body = await res.json();
        const accounts = body.accounts || body.data || [];
        if (accounts.length === 0) {
          syncError.value = "Zernio returned 0 accounts! (No connected accounts on profile)";
        } else {
          let errs = [];
          for (const acc of accounts) {
            try {
              await invoke("upsert_social_account", {
                platform: (acc.platform || "unknown").toLowerCase(),
                platformUserId: acc._id || acc.id || "",
                username: acc.username || acc.handle || null,
                displayName: acc.displayName || acc.display_name || null,
                avatarUrl: acc.avatarUrl || acc.avatar_url || acc.avatar || null,
              });
            } catch (err: any) {
              errs.push(String(err));
            }
          }
          if (errs.length > 0) syncError.value = "DB Save Errors: " + errs.join(", ");
        }
      } else {
        const text = await res.text();
        syncError.value = `Zernio API Error ${res.status}: ${text}`;
      }
      await store.refresh();
    } catch (err: any) {
      syncError.value = `Network or unexpected error: ${err.message || err}`;
    } finally { syncingConn.value = null; }
  });

  return (
    <>
      {store.loading ? (
        <div class="account-list">
          {[1, 2, 3].map((i) => <div key={i} class="account-card"><div class="skeleton" style="width:3rem;height:3rem;border-radius:50%" /><div class="skeleton" style="height:1rem;width:40%" /></div>)}
        </div>
      ) : (
        <div class="accounts-layout">
          <div>
            {store.accounts.length === 0 ? (
              <div class="empty-state">No accounts connected yet.</div>
            ) : (
              <div class="account-list">
                {store.accounts.map((a: any) => (
                  <div class="account-card" key={a.id}>
                    <div class="account-avatar"><div style="width:1.5rem;height:1.5rem;" dangerouslySetInnerHTML={PLATFORM_ICONS[a.platform] || PLATFORM_ICONS.twitter} /></div>
                    <div class="account-info">
                      <div class="account-name">{a.displayName || a.username || a.platform}</div>
                      <div class="account-sub">{a.platform}</div>
                    </div>
                    <span style={`padding:0.15rem 0.45rem;border-radius:1rem;font-size:0.68rem;font-weight:700;flex-shrink:0;margin-left:0.5rem;${a.isConnected ? "background:var(--success-soft);color:var(--success);" : "background:var(--surface-1);color:var(--text-secondary);"}`}>
                      {a.isConnected ? "Connected" : "Disconnected"}
                    </span>
                    <div class="account-actions" style="margin-left:0.5rem;">
                      <button type="button" preventdefault:click class="btn-sm btn-danger" disabled={disconnecting.value === a.id} onClick$={() => disconnect(a.id)}>
                        {disconnecting.value === a.id ? "…" : "Disconnect"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {store.connections.length > 0 && (
              <>
                <div style="font-size:0.875rem;font-weight:700;color:var(--text-primary);margin:1.5rem 0 0.75rem;">
                  API Keys ({store.connections.length})
                </div>
                {syncError.value && (
                  <div style="background:var(--error-soft);border:1px solid var(--error);color:var(--error);padding:0.75rem 1rem;border-radius:var(--radius-md);font-size:0.8rem;margin-bottom:1rem;font-weight:600;white-space:pre-wrap;">
                    {syncError.value}
                  </div>
                )}
                <div style="display:flex;flex-direction:column;gap:0.625rem;margin-bottom:1.5rem;">
                  {store.connections.map((c: any) => (
                    <div key={c.id} style="background:var(--surface-3);border-radius:var(--radius-md);border:1px solid var(--border);padding:0.7rem;display:flex;align-items:center;gap:1rem;">
                      <div style="width:2.5rem;height:2.5rem;border-radius:0.5rem;border:1px solid var(--border);background:var(--surface-1);display:flex;align-items:center;justify-content:center;flex-shrink:0;padding:0.4rem;">
                        <div style="width:1.5rem;height:1.5rem;" dangerouslySetInnerHTML={c.service?.toLowerCase().includes("zernio") ? ZERNIO_LOGO_WRAPPED : (PLATFORM_ICONS[c.service?.toLowerCase()] || ZERNIO_LOGO_WRAPPED)} />
                      </div>
                      
                      <div style="flex:1;min-width:0;">
                        <div style="font-size:0.9rem;font-weight:600;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">{c.name || c.label || "API Key"}</div>
                        <div style="font-size:0.75rem;color:var(--text-secondary);text-transform:capitalize;margin-top:0.1rem;">{c.service}</div>
                        {c.label && <div style="font-size:0.7rem;color:var(--text-secondary);margin-top:0.15rem;">{c.label}</div>}
                      </div>

                      <span style={`padding:0.15rem 0.45rem;border-radius:1rem;font-size:0.68rem;font-weight:700;flex-shrink:0;margin-left:0.5rem;${c.is_active !== false ? "background:var(--success-soft);color:var(--success);" : "background:var(--surface-1);color:var(--text-secondary);"}`}>
                        {c.is_active !== false ? "Active" : "Inactive"}
                      </span>
                      
                      <div style="display:flex;gap:0.4rem;flex-shrink:0;margin-left:0.5rem;">
                        {c.service?.toLowerCase().includes("zernio") && (
                          <button
                            type="button" preventdefault:click
                            onClick$={() => syncConnection(c.id)}
                            disabled={syncingConn.value === c.id}
                            title="Sync connected accounts from Zernio"
                            style="background:var(--surface);color:var(--text-primary);border:1px solid var(--border);padding:0.35rem 0.7rem;border-radius:var(--radius-sm);cursor:pointer;font-size:0.75rem;font-weight:600;transition:all 0.15s;display:flex;align-items:center;gap:0.35rem;"
                          >
                            {syncingConn.value === c.id ? (
                              <svg style="animation:spin 1s linear infinite;" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
                            ) : (
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
                            )}
                            Sync
                          </button>
                        )}
                        <button
                          type="button" preventdefault:click
                          onClick$={() => nav("/dashboard/settings/connections")}
                          title="Manage Connection"
                          style="background:transparent;color:var(--text-secondary);border:1px solid var(--border);padding:0.35rem 0.7rem;border-radius:var(--radius-sm);cursor:pointer;font-size:0.75rem;font-weight:600;transition:all 0.15s;"
                        >
                          Manage
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
          <div class="connect-panel">
            <div class="connect-panel-title">🔗 Connect Account</div>
            <div class="platform-grid">
              {PLATFORMS.map((p) => (
                <button type="button" preventdefault:click key={p} class={`platform-btn${selPlatform.value === p ? " selected" : ""}`} onClick$={() => selPlatform.value = selPlatform.value === p ? "" : p}>
                  <span class="platform-icon" dangerouslySetInnerHTML={PLATFORM_ICONS[p]} />
                  <span style="text-transform:capitalize;">{p}</span>
                </button>
              ))}
            </div>
            {selPlatform.value && (
              <div style="margin-top:1rem;margin-bottom:1rem;">
                <div style="font-size:0.72rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-secondary);margin-bottom:0.5rem;">
                  2. Select Connection
                </div>
                {(() => {
                  const validConns = store.connections.filter((c: any) => {
                    const svc = c.service?.toLowerCase() || "";
                    return svc.includes("zernio") || svc === selPlatform.value.toLowerCase();
                  });
                  return validConns.length > 0 ? validConns.map((c: any) => {
                    const isZernio = c.service?.toLowerCase().includes("zernio");
                    const icon = isZernio ? ZERNIO_LOGO_WRAPPED : (PLATFORM_ICONS[c.service?.toLowerCase()] || ZERNIO_LOGO_WRAPPED);
                    const providerName = isZernio ? "Zernio" : (c.service?.charAt(0).toUpperCase() + c.service?.slice(1));
                    return (
                      <button type="button" preventdefault:click key={c.id} class="btn-oauth" onClick$={() => connectPlatform(c.id)}>
                        <span style="display:flex;align-items:center;justify-content:center;width:1.2rem;height:1.2rem;margin-right:0.3rem;" dangerouslySetInnerHTML={icon} /> 
                        Connect {selPlatform.value.charAt(0).toUpperCase() + selPlatform.value.slice(1)} via {c.name || c.label || providerName}
                      </button>
                    );
                  }) : (
                    <div style="font-size:0.8rem;color:var(--text-secondary);margin-bottom:1rem;text-align:center;">
                      No connections found. Add one below.
                    </div>
                  );
                })()}
              </div>
            )}
            
            <div class="divider" />
            
            <button class="btn-full" style="background:var(--surface);color:var(--text-primary);border:1px solid var(--border);margin-top:0;" onClick$={() => nav("/dashboard/settings/connections")}>
              ➕ Add Connection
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

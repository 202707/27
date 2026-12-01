import { component$, useSignal, useVisibleTask$, $, useStylesScoped$, useContext } from "@builder.io/qwik";
import { type DocumentHead, useNavigate } from "@builder.io/qwik-city";
import { LuTrash } from "@qwikest/icons/lucide";
import { invoke } from "@tauri-apps/api/core";
import { SocialContext } from "../layout";
import { ConnectionsModal } from "~/components/ConnectionsModal";
import { composioCreateLink } from "~/lib/ipc";

import { svg as xFormerlyTwitterSvg } from "thesvg/x-formerly-twitter";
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
import { svg as whatsappSvg } from "thesvg/whatsapp";

import zernioLogo from "~/assets/zernio.svg?raw";
import composioLogo from "~/assets/composio.svg?raw";
import googleBusinessLogo from "~/assets/google-business.svg?raw";

const wrapIcon = (svg: string) => svg.replace('<svg ', '<svg style="width:100%;height:100%;display:block;" ');

const STYLES = `
  .accounts-layout { display:grid; grid-template-columns:minmax(0, 1fr) 340px; gap:1.5rem; align-items:start; width:100%; max-width:100%; box-sizing:border-box; }
  .accounts-main { min-width:0; width:100%; box-sizing:border-box; }
  
  .connect-panel { background:var(--surface-2); border:1px solid var(--border); border-radius:0.75rem; padding:1.5rem; position:sticky; top:0; margin-top:0; width:100%; max-width:100%; min-width:0; box-sizing:border-box; }
  
  .account-list { display:flex; flex-direction:column; gap:0.75rem; width:100%; min-width:0; }
  .account-card { background:var(--surface-2); border:1px solid var(--border); border-radius:0.75rem; padding:0.7rem; display:flex; align-items:center; gap:0.85rem; width:100%; max-width:100%; min-width:0; box-sizing:border-box; }
  .account-avatar { width:2.5rem; height:2.5rem; border-radius:0.5rem; border:1px solid var(--border); padding:0.4rem; display:flex; align-items:center; justify-content:center; font-size:1.25rem; font-weight:700; background:var(--surface-1); color:var(--text-primary); flex-shrink:0; }
  .account-info { flex:1; min-width:0; }
  .account-name { font-size:0.9rem; font-weight:600; color:var(--text-primary); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .account-sub { font-size:0.75rem; color:var(--text-secondary); margin-top:0.15rem; display:flex; align-items:center; flex-wrap:wrap; gap:0.25rem 0.45rem; min-width:0; }
  .account-sub-text { min-width:0; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .account-conn-desktop { display:flex; align-items:center; gap:0.35rem; margin-left:auto; flex-shrink:0; min-width:0; }
  .account-conn-inline { display:none; align-items:center; gap:0.3rem; max-width:100%; min-width:0; }
  .account-conn-icons { display:flex; align-items:center; gap:0.25rem; flex-shrink:0; }
  .account-conn-chip { padding:0.15rem 0.5rem; border-radius:1rem; font-size:0.68rem; font-weight:700; flex-shrink:0; max-width:11rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .account-actions { flex-shrink:0; }
  .account-del-btn { background:transparent; border:none; color:var(--error); padding:0.4rem; border-radius:var(--radius-sm); display:flex; align-items:center; justify-content:center; cursor:pointer; opacity:0.85; transition:opacity 0.15s; }
  .account-del-btn:hover:not(:disabled) { opacity:1; }
  .account-del-btn:disabled { opacity:0.45; cursor:not-allowed; }

  .conn-list { display:flex; flex-direction:column; gap:0.625rem; margin-bottom:1.5rem; width:100%; min-width:0; }
  .conn-card { background:var(--surface-3); border-radius:var(--radius-md); border:1px solid var(--border); padding:0.7rem; display:flex; align-items:center; gap:0.85rem; width:100%; max-width:100%; min-width:0; box-sizing:border-box; }
  .conn-card-main { display:flex; align-items:center; gap:0.85rem; flex:1; min-width:0; }
  .conn-card-meta { flex:1; min-width:0; }
  .conn-card-actions { display:flex; align-items:center; gap:0.4rem; flex-shrink:0; }
  .conn-status-pill { padding:0.15rem 0.45rem; border-radius:1rem; font-size:0.68rem; font-weight:700; flex-shrink:0; }
  
  .connect-panel-title { font-size:1rem; font-weight:600; color:var(--text-primary); margin-bottom:1rem; }
  .platform-grid { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:0.5rem; width:100%; }
  .platform-btn { background:var(--surface); border:1px solid var(--border); border-radius:var(--radius-sm); padding:0.75rem 0.5rem; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:0.5rem; cursor:pointer; font-size:0.7rem; font-weight:600; color:var(--text-secondary); transition:all 0.15s; text-align:center; line-height:1.2; min-width:0; box-sizing:border-box; overflow:hidden; }
  .platform-btn:hover { border-color:var(--text-primary); color:var(--text-primary); }
  .platform-btn.selected { background:var(--surface-3); border-color:var(--text-primary); color:var(--text-primary); }
  .platform-icon { width:1.5rem; height:1.5rem; display:flex; align-items:center; justify-content:center; opacity:0.9; }
  
  .btn-oauth { width:100%; padding:0.6rem; border-radius:var(--radius-sm); background:var(--surface-3); border:1px solid var(--border); color:var(--text-primary); font-size:0.8rem; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; margin-bottom:0.5rem; transition:all 0.15s; box-sizing:border-box; max-width:100%; white-space:normal; text-align:center; word-break:break-word; }
  .btn-oauth:hover { border-color:var(--text-primary); }
  
  .btn-full { width:100%; padding:0.6rem; border-radius:var(--radius-sm); background:var(--button-primary-bg); color:var(--button-primary-text); font-size:0.8rem; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; transition:all 0.15s; margin-top:1rem; border:none; box-sizing:border-box; max-width:100%; white-space:normal; text-align:center; }
  .btn-full:hover { opacity:0.9; }

  .empty-state { text-align:center; padding:3rem; color:var(--text-secondary); font-size:0.875rem; background:var(--surface-2); border:1px solid var(--border); border-radius:var(--radius-lg); width:100%; max-width:100%; box-sizing:border-box; }

  .skeleton { background:var(--surface-3); border-radius:0.25rem; animation:pulse 1.5s infinite; }
  @keyframes pulse { 0% { opacity: 0.6; } 50% { opacity: 1; } 100% { opacity: 0.6; } }

  @media(max-width:900px){
    .accounts-layout { grid-template-columns:minmax(0, 1fr); gap:1rem; }
    .connect-panel { position:static; }
  }
  @media(max-width:768px){
    .account-card { gap:0.75rem; align-items:flex-start; }
    .account-conn-desktop { display:none; }
    .account-conn-inline { display:inline-flex; }
    .account-conn-chip { max-width:9.5rem; font-size:0.65rem; padding:0.12rem 0.45rem; }
    .conn-card { flex-wrap:wrap; gap:0.65rem; }
    .conn-card-main { flex:1 1 10rem; min-width:0; }
    .conn-card-actions { margin-left:auto; flex-wrap:wrap; }
    .connect-panel { padding:1rem; }
    .empty-state { padding:2rem 1rem; }
  }
`;

const PLATFORM_ICONS: Record<string, string> = {
  twitter: wrapIcon(xFormerlyTwitterSvg), x: wrapIcon(xFormerlyTwitterSvg), instagram: wrapIcon(instagramSvg), facebook: wrapIcon(facebookSvg),
  linkedin: wrapIcon(linkedinSvg), tiktok: wrapIcon(tiktokSvg), youtube: wrapIcon(youtubeSvg),
  pinterest: wrapIcon(pinterestSvg), threads: wrapIcon(threadsSvg), reddit: wrapIcon(redditSvg),
  bluesky: wrapIcon(blueskySvg), snapchat: wrapIcon(snapchatSvg),
  googlebusiness: wrapIcon(googleBusinessLogo), google_business_profile: wrapIcon(googleBusinessLogo),
  whatsapp: wrapIcon(whatsappSvg),
  composio: wrapIcon(composioLogo),
};
const PLATFORM_LABELS: Record<string, string> = {
  twitter: "Twitter",
  x: "X",
  instagram: "Instagram",
  facebook: "Facebook",
  linkedin: "LinkedIn",
  tiktok: "TikTok",
  youtube: "YouTube",
  pinterest: "Pinterest",
  threads: "Threads",
  reddit: "Reddit",
  bluesky: "Bluesky",
  snapchat: "Snapchat",
  googlebusiness: "Google Business",
  google_business_profile: "Google Business",
  whatsapp: "WhatsApp",
};
const formatPlatformLabel = (p: string) =>
  PLATFORM_LABELS[p.toLowerCase()] || (p.charAt(0).toUpperCase() + p.slice(1));
const PLATFORMS = ["twitter", "instagram", "facebook", "linkedin", "tiktok", "youtube", "pinterest", "threads", "reddit", "bluesky", "snapchat", "googlebusiness", "whatsapp"];
const SOCIAL_PLATFORM_SET = new Set(["x", "google_business_profile", "googlemybusiness", "google_my_business", "whatsapp_business", ...PLATFORMS]);
const ZERNIO_LOGO_WRAPPED = wrapIcon(zernioLogo);
const COMPOSIO_LOGO_WRAPPED = wrapIcon(composioLogo);

export default component$(() => {
  useStylesScoped$(STYLES);
  const nav = useNavigate();
  const store = useContext(SocialContext);
  
  const selPlatform = useSignal<string>("");
  const disconnecting = useSignal<string | null>(null);
  
  const syncingConn = useSignal<string | null>(null);
  const connectingConn = useSignal<string | null>(null);
  const avatarErrors = useSignal<Record<string, boolean>>({});
  const syncError = useSignal<string>("");
  const syncNotice = useSignal<string>("");
  const pendingConnect = useSignal<{
    connId: string;
    platform: string;
    connectedAccountId?: string | null;
    startedAt: number;
  } | null>(null);

  const modalOpen = useSignal(false);
  const editingConnection = useSignal<any>(null);

  const openComposioModal = $(() => {
    editingConnection.value = {
      name: "Composio Platform",
      service: "composio",
      label: "",
      client_id: "",
      client_secret: "",
      access_token: "",
      url: "",
      extra: "{}",
    };
    modalOpen.value = true;
  });

  const syncConnection = $(async (connId: string, fromAutoReturn = false) => {
    syncingConn.value = connId;
    syncError.value = "";
    if (!fromAutoReturn) syncNotice.value = "";
    let syncedCount = 0;
    try {
      const conn = store.connections.find(c => c.id === connId);
      if (!conn) { syncError.value = "Connection not found locally."; return 0; }
      
      const isZernio = conn.service?.toLowerCase().includes("zernio");
      const isComposio = conn.service?.toLowerCase().includes("composio");
      if (!isZernio && !isComposio) return 0;
      
      const apiKey = conn.access_token || conn.accessToken || conn.client_id || conn.clientId;
      if (!apiKey) { syncError.value = "Missing API key in connection row."; return 0; }
      
      let url = "";
      let headers: any = {};
      
      if (isComposio) {
          url = "https://backend.composio.dev/api/v3.1/connected_accounts?limit=100";
          headers = { "x-api-key": apiKey, "Accept": "application/json" };
      } else {
          const profileId = conn.external_profile_id || conn.externalProfileId;
          url = profileId 
            ? `https://zernio.com/api/v1/accounts?profileId=${profileId}`
            : "https://zernio.com/api/v1/accounts";
          headers = { "Authorization": `Bearer ${apiKey}`, "Accept": "application/json" };
      }
        
      const res = await fetch(url, { headers });
      
      if (res.ok) {
        const body = await res.json();
        let accounts = [];
        if (isComposio) {
            accounts = body.items || body.data || body.connectedAccounts || body || [];
        } else {
            accounts = body.accounts || body.data || body.social_accounts || body.socialAccounts || body || [];
        }

        if (!Array.isArray(accounts) || accounts.length === 0) {
          if (!fromAutoReturn) {
            syncError.value = "Provider returned 0 accounts! (No connected accounts on profile)";
          }
        } else {
          const errs = [];
          const syncedExternalIds: string[] = [];
          const syncedPlatforms = new Set<string>();
          for (const acc of accounts) {
            let platform = "unknown";
            let platformUserId = "";
            let username = null;
            let displayName = null;
            let avatarUrl = null;
            let bio = null;
            let verified = 0;
            let platformData = "";
            let followerCount = 0;
            let followingCount = 0;
            let postCount = 0;
            let accId = "";
            let profileId = null;
            let externalUserId = null;

            if (isComposio) {
                if (acc.status && acc.status !== "ACTIVE") continue; // Skip non-active
                const uid = String(acc.user_id || acc.entity_id || "");
                if (uid.startsWith("pg-test-")) continue; // Skip Composio Playground test accounts

                platform = (acc.toolkit?.slug || acc.appName || "composio_unknown").toLowerCase();
                if (platform === "google_business_profile" || platform === "googlemybusiness" || platform === "google_my_business") {
                  platform = "googlebusiness";
                } else if (platform === "whatsapp_business") {
                  platform = "whatsapp";
                }
                if (!SOCIAL_PLATFORM_SET.has(platform)) continue; // Skip non-social toolkits (gmail, outlook, etc.)
                if (platform === "x") platform = "twitter";

                accId = acc.id || acc.nanoid || "";
                profileId = acc.auth_config?.id || acc.authConfig?.id || null;
                externalUserId = uid || null;

                const metaDisplayName =
                  acc.state?.val?.displayName ||
                  acc.state?.val?.verified_name ||
                  acc.data?.displayName ||
                  acc.state?.val?.name ||
                  acc.alias ||
                  null;
                const metaUsername =
                  acc.alias ||
                  acc.state?.val?.username ||
                  acc.state?.val?.display_phone_number ||
                  acc.state?.val?.phone_number ||
                  acc.state?.val?.email ||
                  metaDisplayName ||
                  null;

                let resolvedUserId =
                  acc.state?.val?.account_id ||
                  acc.state?.val?.phone_number_id ||
                  acc.state?.val?.id ||
                  accId;
                let resolvedUsername = metaUsername;
                let resolvedDisplayName = metaDisplayName;
                let resolvedAvatarUrl = acc.state?.val?.avatarUrl || acc.state?.val?.picture || null;
                let resolvedBio = null;

                const proxyEndpoints: Record<string, string> = {
                  instagram: "https://graph.instagram.com/v21.0/me?fields=id,username,profile_picture_url",
                  linkedin: "https://api.linkedin.com/v2/userinfo",
                  twitter: "https://api.twitter.com/2/users/me?user.fields=profile_image_url,description,verified",
                  facebook: "https://graph.facebook.com/me?fields=id,name,email,picture",
                  youtube: "https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true",
                  reddit: "https://oauth.reddit.com/api/v1/me",
                  pinterest: "https://api.pinterest.com/v5/user_account",
                  tiktok: "https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,avatar_url,username",
                  threads: "https://graph.threads.net/v1.0/me?fields=id,username,threads_profile_picture_url",
                  googlebusiness: "https://mybusinessaccountmanagement.googleapis.com/v1/accounts",
                };

                const proxyEndpoint = proxyEndpoints[platform];
                if (proxyEndpoint && accId) {
                    try {
                        const proxyRes = await fetch("https://backend.composio.dev/api/v3.1/tools/execute/proxy", {
                            method: "POST",
                            headers: { "x-api-key": apiKey, "Content-Type": "application/json" },
                            body: JSON.stringify({
                                connected_account_id: accId,
                                user_id: externalUserId || undefined,
                                endpoint: proxyEndpoint,
                                method: "GET"
                            })
                        });
                        if (proxyRes.ok) {
                            const proxyBody = await proxyRes.json();
                            let parsed = proxyBody?.data || {};
                            if (typeof parsed === 'string') {
                                try { parsed = JSON.parse(parsed); } catch { /* ignore */ }
                            }
                            if (platform === "instagram") {
                                if (parsed?.id) resolvedUserId = parsed.id;
                                if (parsed?.username) resolvedUsername = parsed.username;
                                if (parsed?.profile_picture_url) resolvedAvatarUrl = parsed.profile_picture_url;
                            } else if (platform === "linkedin") {
                                if (parsed?.sub || parsed?.id) resolvedUserId = parsed.sub || parsed.id;
                                if (parsed?.name) resolvedDisplayName = parsed.name;
                                if (parsed?.email || parsed?.name) resolvedUsername = parsed.email || parsed.name;
                                if (parsed?.picture) resolvedAvatarUrl = parsed.picture;
                            } else if (platform === "twitter") {
                                const tw = parsed?.data || parsed;
                                if (tw?.id) resolvedUserId = tw.id;
                                if (tw?.username) resolvedUsername = tw.username;
                                if (tw?.name) resolvedDisplayName = tw.name;
                                if (tw?.profile_image_url) resolvedAvatarUrl = tw.profile_image_url;
                                if (tw?.description) resolvedBio = tw.description;
                            } else if (platform === "facebook") {
                                if (parsed?.id) resolvedUserId = parsed.id;
                                if (parsed?.name) resolvedDisplayName = parsed.name;
                                if (parsed?.email || parsed?.name) resolvedUsername = parsed.email || parsed.name;
                                if (parsed?.picture?.data?.url) resolvedAvatarUrl = parsed.picture.data.url;
                            } else if (platform === "youtube") {
                                const ch = parsed?.items?.[0];
                                if (ch?.id) resolvedUserId = ch.id;
                                if (ch?.snippet?.title) resolvedDisplayName = ch.snippet.title;
                                if (ch?.snippet?.customUrl || ch?.snippet?.title) resolvedUsername = ch.snippet.customUrl || ch.snippet.title;
                                if (ch?.snippet?.thumbnails?.default?.url) resolvedAvatarUrl = ch.snippet.thumbnails.default.url;
                            } else if (platform === "reddit") {
                                if (parsed?.id) resolvedUserId = parsed.id;
                                if (parsed?.name) { resolvedUsername = parsed.name; resolvedDisplayName = parsed.name; }
                                if (parsed?.icon_img) resolvedAvatarUrl = parsed.icon_img;
                            } else if (platform === "pinterest") {
                                if (parsed?.username) { resolvedUserId = parsed.username; resolvedUsername = parsed.username; }
                                if (parsed?.business_name || parsed?.username) resolvedDisplayName = parsed.business_name || parsed.username;
                                if (parsed?.profile_image) resolvedAvatarUrl = parsed.profile_image;
                            } else if (platform === "tiktok") {
                                const tk = parsed?.data?.user || parsed;
                                if (tk?.open_id) resolvedUserId = tk.open_id;
                                if (tk?.username) resolvedUsername = tk.username;
                                if (tk?.display_name) resolvedDisplayName = tk.display_name;
                                if (tk?.avatar_url) resolvedAvatarUrl = tk.avatar_url;
                            } else if (platform === "threads") {
                                if (parsed?.id) resolvedUserId = parsed.id;
                                if (parsed?.username) { resolvedUsername = parsed.username; resolvedDisplayName = parsed.username; }
                                if (parsed?.threads_profile_picture_url) resolvedAvatarUrl = parsed.threads_profile_picture_url;
                            } else if (platform === "googlebusiness") {
                                const gbp = parsed?.accounts?.[0];
                                if (gbp?.name) resolvedUserId = gbp.name;
                                if (gbp?.accountName) { resolvedDisplayName = gbp.accountName; resolvedUsername = gbp.accountName; }
                            }
                        }
                    } catch (e) { console.error("Composio proxy error", e); }
                }

                platformUserId = resolvedUserId;
                username = resolvedUsername;
                displayName = resolvedDisplayName || resolvedUsername || acc.word_id || platform;
                avatarUrl = resolvedAvatarUrl;
                bio = resolvedBio;
                platformData = JSON.stringify(acc);
            } else {
                accId = acc._id || acc.id || acc.accountId;
                profileId = conn.external_profile_id || conn.externalProfileId || null;
                const profileData = acc.profile || acc.metadata?.profile || acc.raw || acc;
                const extraData = acc.metadata || {};
                
                platform = (acc.platform || "unknown").toLowerCase();
                platformUserId = acc.platformUserId || acc.platform_user_id || acc.metadata?.platformUserId || acc.metadata?.id || profileData.id || profileData.profileId || accId;
                followerCount = profileData.followerCount ?? profileData.followers_count ?? extraData.followerCount ?? 0;
                followingCount = profileData.followingCount ?? profileData.following_count ?? extraData.followingCount ?? 0;
                postCount = extraData.mediaCount ?? extraData.tweetCount ?? extraData.videoCount ?? 0;
                bio = profileData.bio || acc.metadata?.userProfile?.bio || null;
                verified = (extraData.isPremium || extraData.verifiedType) ? 1 : 0;
                platformData = JSON.stringify(extraData);
                username = acc.username || acc.handle || null;
                displayName = acc.displayName || acc.display_name || null;
                avatarUrl = acc.profilePicture || acc.profile_picture || acc.avatarUrl || acc.avatar_url || null;
            }

            try {
              await invoke("upsert_social_account", {
                platform: platform,
                platformUserId: platformUserId || "",
                username: username,
                displayName: displayName,
                avatarUrl: avatarUrl,
                platformBio: bio,
                platformVerified: verified,
                platformData: platformData,
                followerCount: followerCount,
                followingCount: followingCount,
                postCount: postCount,
                connectionId: connId,
                externalAccountId: accId || null,
                externalProfileId: profileId || null,
                externalUserId: externalUserId,
                tokenExpiresAt: 0,
              });
              syncedCount += 1;
              if (accId) syncedExternalIds.push(accId);
              syncedPlatforms.add(platform);
            } catch (err: any) {
              errs.push(String(err));
            }
          }
          if (errs.length > 0) syncError.value = "DB Save Errors: " + errs.join(", ");

          await store.refresh();

          const pending = pendingConnect.value;
          const pendingNormalized =
            pending?.platform === "x"
              ? "twitter"
              : pending?.platform === "google_business_profile"
                ? "googlebusiness"
                : pending?.platform;
          const matchedPending =
            pending &&
            pending.connId === connId &&
            (pending.connectedAccountId
              ? syncedExternalIds.includes(pending.connectedAccountId)
              : syncedPlatforms.has(pendingNormalized || ""));

          if (matchedPending) {
            const pName = pending.platform;
            pendingConnect.value = null;
            syncNotice.value = `Connected and synced ${formatPlatformLabel(pName)} account.`;
          } else if (syncedCount > 0 && !fromAutoReturn) {
            syncNotice.value = `Synced ${syncedCount} social account${syncedCount === 1 ? "" : "s"}.`;
          } else if (!fromAutoReturn && !syncError.value) {
            syncNotice.value = "Sync completed (0 matching social accounts found).";
          }
          return syncedCount;
        }
      } else {
        const text = await res.text();
        syncError.value = `Provider API Error ${res.status}: ${text}`;
      }
      await store.refresh();

      if (!fromAutoReturn && !syncError.value && !syncNotice.value) {
        syncNotice.value = "Sync completed (0 matching social accounts found).";
      }
      return syncedCount;
    } catch (err: any) {
      syncError.value = `Network or unexpected error: ${err.message || err}`;
      return 0;
    } finally { syncingConn.value = null; }
  });

  const connectPlatform = $(async (connId: string) => {
    connectingConn.value = connId;
    syncError.value = "";
    syncNotice.value = "";
    try {
      const conn = store.connections.find(c => c.id === connId);
      if (!conn) { syncError.value = "Connection not found"; return; }
      
      const apiKey = conn.access_token || conn.accessToken || conn.client_id || conn.clientId;
      if (!apiKey) { syncError.value = "Connection missing API Key"; return; }

      const isZernio = conn.service?.toLowerCase().includes("zernio");
      const isComposio = conn.service?.toLowerCase().includes("composio");
      const ZERNIO_BASE = "https://zernio.com/api/v1";
      
      if (!isZernio && !isComposio) {
        alert("Native OAuth connecting not yet implemented. Please connect via Zernio or Composio.");
        return;
      }
      
      if (isComposio) {
        const linkRes = await composioCreateLink(connId, selPlatform.value);
        pendingConnect.value = {
          connId,
          platform: selPlatform.value,
          connectedAccountId: linkRes.connectedAccountId ?? null,
          startedAt: Date.now(),
        };
        const { open } = await import("@tauri-apps/plugin-shell");
        await open(linkRes.redirectUrl);
        syncNotice.value = `Opened ${formatPlatformLabel(selPlatform.value)} sign-in in your browser. Accounts will auto-sync as soon as you return to the app.`;
        return;
      }
      
      let externalProfileId = conn.external_profile_id || conn.externalProfileId;
      if (!externalProfileId) {
        const createRes = await fetch(`${ZERNIO_BASE}/profiles`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ name: "BusinessKit Desktop App" })
        });
        if (createRes.ok) {
          const profileData = await createRes.json();
          externalProfileId = profileData.id || profileData.profileId;
          try {
            await invoke("update_connection_profile_id", { id: connId, profileId: externalProfileId });
          } catch(e) { console.error("Could not update local db", e); }
        }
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
          pendingConnect.value = { connId, platform: selPlatform.value, startedAt: Date.now() };
          const { open } = await import("@tauri-apps/plugin-shell");
          await open(data.authUrl);
          syncNotice.value = `Opened ${formatPlatformLabel(selPlatform.value)} sign-in in your browser. Accounts will auto-sync when you return.`;
        }
      } else {
        const errText = await res.text().catch(() => "");
        syncError.value = `Provider API Error ${res.status}${errText ? `: ${errText}` : ""}`;
      }
    } catch (err: any) {
      syncError.value = `Failed to initiate connection: ${err?.message || String(err)}`;
    } finally {
      connectingConn.value = null;
    }
  });

  // Auto-sync when returning from browser OAuth (deep-link, focus, or 2s polling while pending)
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    let autoInFlight = false;
    let unlistenScheme: (() => void) | undefined;

    const tryAutoSync = async () => {
      const pending = pendingConnect.value;
      if (!pending || autoInFlight) return;
      if (Date.now() - pending.startedAt > 120_000) {
        pendingConnect.value = null;
        return;
      }
      autoInFlight = true;
      try {
        await syncConnection(pending.connId, true);
      } finally {
        autoInFlight = false;
      }
    };

    const pollTimer = setInterval(() => {
      if (pendingConnect.value && document.visibilityState === "visible") {
        void tryAutoSync();
      }
    }, 2500);

    const onFocus = () => {
      void tryAutoSync();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void tryAutoSync();
      }
    };

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);

    import("@tauri-apps/api/event")
      .then(({ listen }) =>
        listen<string>("scheme-request-received", () => {
          void tryAutoSync();
        })
      )
      .then((unlisten) => {
        unlistenScheme = unlisten;
      })
      .catch(() => {});

    cleanup(() => {
      clearInterval(pollTimer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      unlistenScheme?.();
    });
  });

  const disconnect = $(async (id: string) => {
    disconnecting.value = id;
    syncError.value = "";
    try {
      await invoke("delete_social_account", { accountId: id });
      await store.refresh();
    } catch (err: any) {
      syncError.value = `Failed to delete social account: ${err?.message || String(err)}`;
    } finally { disconnecting.value = null; }
  });

  return (
    <>
      {store.loading ? (
        <div class="account-list">
          {[1, 2, 3].map((i) => <div key={i} class="account-card"><div class="skeleton" style="width:3rem;height:3rem;border-radius:50%" /><div class="skeleton" style="height:1rem;width:40%" /></div>)}
        </div>
      ) : (
        <div class="accounts-layout">
          <div class="accounts-main">
            {store.accounts.length === 0 ? (
              <div class="empty-state">No accounts connected yet.</div>
            ) : (
              <div class="account-list">
                {(() => {
                  const uniqueAccounts = store.accounts.filter((a: any, idx: number, arr: any[]) => arr.findIndex(x => x.id === a.id) === idx);
                  return uniqueAccounts.map((a: any) => {
                    const matchingAccounts = store.accounts.filter((acc: any) => acc.id === a.id);
                    const connIds = matchingAccounts.map((acc: any) => acc.connectionId || acc.connection_id).filter(Boolean);
                    const conns = connIds.map(cId => store.connections.find((c: any) => c.id === cId)).filter(Boolean);
                    
                    const avatarSrc = a.avatarUrl || a.platform_avatar_url || "";
                    const showAvatarImg = Boolean(avatarSrc) && !avatarErrors.value[a.id];
                    const connNames = conns.map((c: any) => c.name || c.label || c.service).filter(Boolean).join(", ");
                    const chipTitle = a.isConnected ? (connNames ? `Connected via ${connNames}` : "Connected") : "Disconnected";
                    const chipStyle = a.isConnected ? "background:var(--success-soft);color:var(--success);" : "background:var(--surface-1);color:var(--text-secondary);";
                    const chipLabel = a.isConnected ? (connNames || "Connected") : "Disconnected";

                    return (
                      <div class="account-card" key={a.id}>
                        <div class="account-avatar" style="position:relative;padding:0;overflow:visible;">
                          {showAvatarImg ? (
                            <img
                              src={avatarSrc}
                              alt={a.displayName || a.username || a.platform}
                              width={40}
                              height={40}
                              style="width:100%;height:100%;border-radius:0.5rem;object-fit:cover;display:block;"
                              onError$={() => {
                                avatarErrors.value = { ...avatarErrors.value, [a.id]: true };
                              }}
                            />
                          ) : (
                            <div style="width:1.5rem;height:1.5rem;" dangerouslySetInnerHTML={PLATFORM_ICONS[a.platform] || PLATFORM_ICONS.twitter} />
                          )}
                          {showAvatarImg && (
                            <div
                              style="position:absolute;right:-4px;bottom:-4px;width:1.05rem;height:1.05rem;border-radius:999px;background:var(--surface-1);border:1px solid var(--border);padding:0.15rem;display:flex;align-items:center;justify-content:center;box-sizing:border-box;"
                              dangerouslySetInnerHTML={PLATFORM_ICONS[a.platform] || PLATFORM_ICONS.twitter}
                            />
                          )}
                        </div>
                        <div class="account-info">
                          <div class="account-name">{a.displayName || a.username || formatPlatformLabel(a.platform)}</div>
                          <div class="account-sub">
                            <span class="account-sub-text">
                              <span>{formatPlatformLabel(a.platform)}</span>
                              {a.username && a.username !== a.displayName && (
                                <span style="opacity:0.85;"> · {a.username}</span>
                              )}
                            </span>
                            <span class="account-conn-inline">
                              {conns.length > 0 && (
                                <span class="account-conn-icons" title="Connections">
                                  {conns.map((c: any, i: number) => {
                                    const isZernio = c.service?.toLowerCase().includes("zernio");
                                    const isComposio = c.service?.toLowerCase().includes("composio");
                                    const icon = isZernio ? ZERNIO_LOGO_WRAPPED : (isComposio ? COMPOSIO_LOGO_WRAPPED : (PLATFORM_ICONS[c.service?.toLowerCase()] || ZERNIO_LOGO_WRAPPED));
                                    return <span key={c.id || i} style="width:0.85rem;height:0.85rem;display:inline-flex;opacity:0.85;" dangerouslySetInnerHTML={icon} title={`Connected via ${c.name || c.service}`} />;
                                  })}
                                </span>
                              )}
                              <span class="account-conn-chip" title={chipTitle} style={chipStyle}>
                                {chipLabel}
                              </span>
                            </span>
                          </div>
                        </div>
                        <div class="account-conn-desktop">
                          {conns.length > 0 && (
                            <div class="account-conn-icons" title="Connections">
                              {conns.map((c: any, i: number) => {
                                const isZernio = c.service?.toLowerCase().includes("zernio");
                                const isComposio = c.service?.toLowerCase().includes("composio");
                                const icon = isZernio ? ZERNIO_LOGO_WRAPPED : (isComposio ? COMPOSIO_LOGO_WRAPPED : (PLATFORM_ICONS[c.service?.toLowerCase()] || ZERNIO_LOGO_WRAPPED));
                                return <div key={c.id || i} style="width:1rem;height:1rem;display:flex;opacity:0.85;" dangerouslySetInnerHTML={icon} title={`Connected via ${c.name || c.service}`} />;
                              })}
                            </div>
                          )}
                          <span class="account-conn-chip" title={chipTitle} style={chipStyle}>
                            {chipLabel}
                          </span>
                        </div>
                        <div class="account-actions">
                          <button type="button" preventdefault:click class="account-del-btn" disabled={disconnecting.value === a.id} onClick$={() => disconnect(a.id)} title="Delete Account">
                            {disconnecting.value === a.id ? "…" : <LuTrash style="width:1rem;height:1rem;" />}
                          </button>
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            )}

            {store.connections.length > 0 && (
              <>
                <div style="font-size:0.875rem;font-weight:700;color:var(--text-primary);margin:1.5rem 0 0.75rem;">
                  API Keys ({store.connections.length})
                </div>
                {syncError.value && (
                  <div style="background:var(--error-soft);border:1px solid var(--error);color:var(--error);padding:0.75rem 1rem;border-radius:var(--radius-md);font-size:0.8rem;margin-bottom:1rem;font-weight:600;white-space:pre-wrap;overflow-wrap:anywhere;box-sizing:border-box;">
                    {syncError.value}
                  </div>
                )}
                {syncNotice.value && (
                  <div style="background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.25);color:var(--success);padding:0.75rem 1rem;border-radius:var(--radius-md);font-size:0.8rem;margin-bottom:1rem;font-weight:600;overflow-wrap:anywhere;box-sizing:border-box;">
                    {syncNotice.value}
                  </div>
                )}
                <div class="conn-list">
                  {store.connections.map((c: any) => (
                    <div key={c.id} class="conn-card">
                      <div class="conn-card-main">
                        <div style="width:2.5rem;height:2.5rem;border-radius:0.5rem;border:1px solid var(--border);background:var(--surface-1);display:flex;align-items:center;justify-content:center;flex-shrink:0;padding:0.4rem;box-sizing:border-box;">
                          <div style="width:1.5rem;height:1.5rem;" dangerouslySetInnerHTML={c.service?.toLowerCase().includes("zernio") ? ZERNIO_LOGO_WRAPPED : (c.service?.toLowerCase().includes("composio") ? COMPOSIO_LOGO_WRAPPED : (PLATFORM_ICONS[c.service?.toLowerCase()] || ZERNIO_LOGO_WRAPPED))} />
                        </div>
                        
                        <div class="conn-card-meta">
                          <div style="font-size:0.9rem;font-weight:600;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">{c.name || c.label || "API Key"}</div>
                          <div style="font-size:0.75rem;color:var(--text-secondary);text-transform:capitalize;margin-top:0.1rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">{c.service}</div>
                          {c.label && <div style="font-size:0.7rem;color:var(--text-secondary);margin-top:0.15rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">{c.label}</div>}
                        </div>
                      </div>

                      <div class="conn-card-actions">
                        {c.is_active === false && (
                          <span class="conn-status-pill" style="background:var(--surface-1);color:var(--text-secondary);">
                            Inactive
                          </span>
                        )}
                        
                        <div style="display:flex;gap:0.4rem;flex-shrink:0;">
                          {(c.service?.toLowerCase().includes("zernio") || c.service?.toLowerCase().includes("composio")) && (
                            <button
                              type="button" preventdefault:click
                              onClick$={() => syncConnection(c.id)}
                              disabled={syncingConn.value === c.id}
                              title="Sync connected accounts"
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
                  <span>{formatPlatformLabel(p)}</span>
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
                    return svc.includes("zernio") || svc.includes("composio") || svc === selPlatform.value.toLowerCase();
                  });
                  return validConns.length > 0 ? validConns.map((c: any) => {
                    const isZernio = c.service?.toLowerCase().includes("zernio");
                    const isComposio = c.service?.toLowerCase().includes("composio");
                    const icon = isZernio ? ZERNIO_LOGO_WRAPPED : (isComposio ? COMPOSIO_LOGO_WRAPPED : (PLATFORM_ICONS[c.service?.toLowerCase()] || ZERNIO_LOGO_WRAPPED));
                    const providerName = isZernio ? "Zernio" : (isComposio ? "Composio" : (c.service?.charAt(0).toUpperCase() + c.service?.slice(1)));
                    const pLabel = formatPlatformLabel(selPlatform.value);
                    return (
                      <button type="button" preventdefault:click key={c.id} class="btn-oauth" disabled={connectingConn.value === c.id} onClick$={() => connectPlatform(c.id)}>
                        <span style="display:flex;align-items:center;justify-content:center;width:1.2rem;height:1.2rem;margin-right:0.35rem;flex-shrink:0;" dangerouslySetInnerHTML={icon} /> 
                        {connectingConn.value === c.id ? `Connecting ${pLabel}...` : `Connect ${pLabel} via ${c.name || c.label || providerName}`}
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

            {pendingConnect.value && (
              <div style="margin-top:0.75rem;padding:0.65rem 0.75rem;border-radius:var(--radius-sm);background:rgba(99,102,241,0.08);border:1px solid rgba(99,102,241,0.25);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;box-sizing:border-box;">
                <span style="font-size:0.75rem;color:var(--text-primary);line-height:1.3;">
                  Waiting for browser authorization…
                </span>
                <button
                  type="button"
                  preventdefault:click
                  disabled={syncingConn.value === pendingConnect.value.connId}
                  onClick$={() => {
                    if (pendingConnect.value) {
                      void syncConnection(pendingConnect.value.connId);
                    }
                  }}
                  style="background:var(--accent);color:#fff;border:none;border-radius:0.3rem;padding:0.3rem 0.55rem;font-size:0.7rem;font-weight:600;cursor:pointer;white-space:nowrap;"
                >
                  {syncingConn.value === pendingConnect.value.connId ? "Syncing…" : "Sync Now"}
                </button>
              </div>
            )}
            
            <div class="divider" />
            
            <button type="button" preventdefault:click class="btn-full" style="background:var(--surface);color:var(--text-primary);border:1px solid var(--border);margin-top:0.75rem;" onClick$={openComposioModal}>
              <span style="display:inline-flex;width:1rem;height:1rem;margin-right:0.35rem;" dangerouslySetInnerHTML={COMPOSIO_LOGO_WRAPPED} />
              Add Composio Connection
            </button>
            <button type="button" preventdefault:click class="btn-full" style="background:var(--surface);color:var(--text-primary);border:1px solid var(--border);margin-top:0.5rem;" onClick$={() => nav("/dashboard/settings/connections")}>
              ➕ Manage All Connections
            </button>
          </div>
        </div>
      )}

      <ConnectionsModal
        open={modalOpen}
        editingConnection={editingConnection}
        onSaved$={store.refresh}
      />
    </>
  );
});

export const head: DocumentHead = {
  title: "Accounts — Social",
  meta: [{ name: "description", content: "Connect and manage your social media accounts and Zernio API keys." }],
};

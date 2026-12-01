import { component$, useSignal, useVisibleTask$, $, useContext, useStylesScoped$ } from "@builder.io/qwik";
import { type DocumentHead } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import { ConnectionsModal } from "~/components/ConnectionsModal";
import { LuPencil, LuTrash2 } from "@qwikest/icons/lucide";
import { SettingsContext } from "../layout";
import { detectDefaultAiConnection } from "~/lib/agent-config";
import { composioCreateLink, composioSyncConnections } from "~/lib/ipc";
import composioLogoUrl from "~/assets/composio.svg?url";
import composioLogoRaw from "~/assets/composio.svg?raw";

const LOGO_TOKEN = "pk_IDWh7HGRQeK9H368zgbzTw";

const SERVICE_DOMAINS: Record<string, string> = {
  zernio:         "zernio.com",
  composio:       "composio.dev",
  gmail:          "gmail.com",
  outlook:        "outlook.com",
  googlecalendar: "calendar.google.com",
  openrouter:     "openrouter.ai",
  gemini:         "google.com",
  anthropic:      "anthropic.com",
  openai:         "openai.com",
  deepseek:       "deepseek.com",
  groq:           "groq.com",
  mistral:        "mistral.ai",
  xai:            "x.ai",
  grok:           "x.ai",
  spacexai:       "x.ai",
  gst_einvoice:   "gst.gov.in",
  razorpay:       "razorpay.com",
  payu:           "payu.in",
  cashfree:       "cashfree.com",
  stripe:         "stripe.com",
  paddle:         "paddle.com",
  twilio:         "twilio.com",
  sendgrid:       "sendgrid.com",
  mailchimp:      "mailchimp.com",
  google:         "google.com",
  slack:          "slack.com",
  notion:         "notion.so",
  airtable:       "airtable.com",
  hubspot:        "hubspot.com",
  salesforce:     "salesforce.com",
  zapier:         "zapier.com",
  shopify:        "shopify.com",
  webflow:        "webflow.com",
  aws_ses:        "aws.amazon.com",
  ses:            "aws.amazon.com",
  github:         "github.com",
  twitter:        "twitter.com",
  instagram:      "instagram.com",
  linkedin:       "linkedin.com",
  youtube:        "youtube.com",
  tiktok:         "tiktok.com",
  pinterest:      "pinterest.com",
};

const wrapIcon = (svg: string) =>
  svg.replace("<svg ", '<svg style="width:100%;height:100%;display:block;" ');

const COMPOSIO_LOGO_WRAPPED = wrapIcon(composioLogoRaw);

const GMAIL_SVG = wrapIcon(
  `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M20 18h-2V9.25L12 13 6 9.25V18H4V6h1.2l6.8 4.25L18.8 6H20v12z" fill="#EA4335"/><path d="M4 6v12h2V9.25L4 6z" fill="#4285F4"/><path d="M20 6v12h-2V9.25L20 6z" fill="#34A853"/><path d="M6 9.25L12 13l6-3.75V6l-6 3.75L6 6v3.25z" fill="#FBBC05"/></svg>`
);

const OUTLOOK_SVG = wrapIcon(
  `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="5" width="18" height="14" rx="2" fill="#0078D4"/><path d="M3 7l9 6 9-6" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`
);

const GCAL_SVG = wrapIcon(
  `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="4" width="18" height="17" rx="2.5" stroke="#4285F4" stroke-width="1.8" fill="var(--surface-1)"/><path d="M3 9h18" stroke="#4285F4" stroke-width="1.8"/><path d="M8 2.5v3M16 2.5v3" stroke="#34A853" stroke-width="1.8" stroke-linecap="round"/><text x="12" y="17.5" text-anchor="middle" font-size="7.5" font-weight="700" fill="#EA4335" font-family="system-ui,sans-serif">31</text></svg>`
);

const WORKSPACE_APP_ICONS: Record<string, string> = {
  gmail: GMAIL_SVG,
  outlook: OUTLOOK_SVG,
  googlecalendar: GCAL_SVG,
  composio: COMPOSIO_LOGO_WRAPPED,
};

const COMPOSIO_WORKSPACE_APPS: { slug: string; label: string }[] = [
  { slug: "gmail", label: "Gmail" },
  { slug: "outlook", label: "Outlook" },
  { slug: "googlecalendar", label: "Google Calendar" },
];

const STYLES = `
  .connections-layout { display:grid; grid-template-columns:1fr 340px; gap:1.5rem; align-items:start; }
  @media(max-width:900px){ .connections-layout { grid-template-columns:1fr; } }

  .connect-panel { background:var(--surface-2); border:1px solid var(--border); border-radius:0.75rem; padding:1.5rem; position:sticky; top:0; margin-top:0; }
  .connect-panel-title { font-size:1rem; font-weight:600; color:var(--text-primary); margin-bottom:0.35rem; }
  .connect-panel-sub { font-size:0.75rem; color:var(--text-secondary); margin-bottom:1rem; line-height:1.4; }
  .platform-grid { display:grid; grid-template-columns:repeat(3, 1fr); gap:0.5rem; }
  .platform-btn { background:var(--surface); border:1px solid var(--border); border-radius:var(--radius-sm); padding:0.75rem 0.4rem; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:0.45rem; cursor:pointer; font-size:0.7rem; font-weight:600; color:var(--text-secondary); transition:all 0.15s; text-align:center; }
  .platform-btn:hover { border-color:var(--text-primary); color:var(--text-primary); }
  .platform-btn.selected { background:var(--surface-3); border-color:var(--text-primary); color:var(--text-primary); }
  .platform-icon { width:1.5rem; height:1.5rem; display:flex; align-items:center; justify-content:center; }

  .btn-oauth { width:100%; padding:0.6rem 0.75rem; border-radius:var(--radius-sm); background:var(--surface-3); border:1px solid var(--border); color:var(--text-primary); font-size:0.8rem; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:0.4rem; margin-bottom:0.5rem; transition:all 0.15s; }
  .btn-oauth:hover { border-color:var(--text-primary); }
  .btn-oauth:disabled { opacity:0.6; cursor:not-allowed; }

  .btn-full { width:100%; padding:0.6rem; border-radius:var(--radius-sm); background:var(--surface); color:var(--text-primary); border:1px solid var(--border); font-size:0.8rem; font-weight:600; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:0.4rem; transition:all 0.15s; margin-top:0.75rem; }
  .btn-full:hover { border-color:var(--text-primary); }
`;

function logoUrl(service: string) {
  if (service === "composio") return composioLogoUrl;
  const domain = SERVICE_DOMAINS[service.toLowerCase()] ?? `${service.toLowerCase()}.com`;
  return `https://img.logo.dev/${domain}?token=${LOGO_TOKEN}`;
}

function serviceDisplayLabel(service: string) {
  const s = service.toLowerCase();
  if (s === "googlecalendar") return "Google Calendar";
  if (s === "aws_ses" || s === "ses") return "AWS SES";
  return service;
}

export default component$(() => {
  useStylesScoped$(STYLES);
  const settingsCtx = useContext(SettingsContext);
  const loading = settingsCtx.loading;
  const connections = settingsCtx.connections || [];
  
  const modalOpen = useSignal(false);
  const editingConnection = useSignal<any>(null);
  const searchQuery = useSignal("");
  const deleting = useSignal<string | null>(null);
  const imgErrors = useSignal<Record<string, boolean>>({});

  // Composio OAuth & Sync state
  const selApp = useSignal<string>("");
  const syncingConn = useSignal<string | null>(null);
  const connectingConn = useSignal<string | null>(null);
  const syncError = useSignal<string>("");
  const syncNotice = useSignal<string>("");
  const pendingConnect = useSignal<{
    connId: string;
    app: string;
    connectedAccountId?: string | null;
    startedAt: number;
  } | null>(null);

  const openCreateModal = $(() => {
    editingConnection.value = null;
    modalOpen.value = true;
  });

  const openPresetModal = $((service: string, defaultName: string, defaultModel?: string) => {
    editingConnection.value = {
      name: defaultName,
      service: service,
      label: defaultModel || "",
      client_id: "",
      client_secret: "",
      access_token: "",
      url: service === "aws_ses" ? "us-east-1" : "",
      email: "",
      extra: defaultModel ? JSON.stringify({ default_model: defaultModel }) : "{}",
    };
    modalOpen.value = true;
  });

  const openEditModal = $((conn: any) => {
    editingConnection.value = conn;
    modalOpen.value = true;
  });

  const deleteConn = $(async (id: string) => {
    deleting.value = id;
    try {
      await invoke("delete_connection", { id });
      await settingsCtx.refresh();
      try {
        const remaining: any = await invoke("list_connections");
        if (Array.isArray(remaining)) {
          const def = detectDefaultAiConnection(remaining);
          localStorage.setItem("bk-agent-provider", def.provider);
          localStorage.setItem("bk-agent-model", def.model);
          localStorage.removeItem("bk-agent-model-manual");
          if (typeof window !== "undefined") {
            window.dispatchEvent(
              new CustomEvent("bk-ai-connection-updated", {
                detail: { provider: def.provider, model: def.model },
              })
            );
          }
        }
      } catch {
        // ignore connection sync error
      }
    } catch (err) {
      console.error("Error deleting connection:", err);
    } finally {
      deleting.value = null;
    }
  });

  const syncComposioConnection = $(async (connId: string, fromAutoReturn = false) => {
    syncingConn.value = connId;
    syncError.value = "";
    if (!fromAutoReturn) syncNotice.value = "";
    try {
      const result = await composioSyncConnections(connId, [
        "gmail",
        "outlook",
        "googlecalendar",
      ]);
      if (result.errors && result.errors.length > 0) {
        syncError.value = "Sync Errors: " + result.errors.join(", ");
      }
      await settingsCtx.refresh();

      const pending = pendingConnect.value;
      const matchedPending =
        pending &&
        pending.connId === connId &&
        result.accounts.some(
          (a) =>
            (pending.connectedAccountId && a.externalAccountId === pending.connectedAccountId) ||
            a.service === pending.app
        );

      if (matchedPending) {
        pendingConnect.value = null;
        const appLabel =
          COMPOSIO_WORKSPACE_APPS.find((a) => a.slug === pending.app)?.label ?? pending.app;
        syncNotice.value = `Connected and synced ${appLabel} into Connections.`;
      } else if (!fromAutoReturn) {
        if (result.synced === 0 && (!result.errors || result.errors.length === 0)) {
          syncNotice.value =
            "Composio returned 0 active Gmail, Outlook, or Google Calendar accounts. Connect an account in the right panel first, then click Sync.";
        } else if (result.synced > 0) {
          syncNotice.value = `Synced ${result.synced} connection${result.synced === 1 ? "" : "s"} from Composio into Connections.`;
        }
      }
      return result;
    } catch (err: any) {
      syncError.value = `Composio Sync Error: ${err?.message || String(err)}`;
      return null;
    } finally {
      syncingConn.value = null;
    }
  });

  const connectViaComposio = $(async (connId: string) => {
    if (!selApp.value) return;
    connectingConn.value = connId;
    syncError.value = "";
    syncNotice.value = "";
    try {
      const linkRes = await composioCreateLink(connId, selApp.value);
      pendingConnect.value = {
        connId,
        app: selApp.value,
        connectedAccountId: linkRes.connectedAccountId ?? null,
        startedAt: Date.now(),
      };
      const { open } = await import("@tauri-apps/plugin-shell");
      await open(linkRes.redirectUrl);
      const appName = COMPOSIO_WORKSPACE_APPS.find((a) => a.slug === selApp.value)?.label ?? selApp.value;
      syncNotice.value = `Opened ${appName} sign-in in your browser. Connections will auto-sync as soon as you return to the app.`;
    } catch (err: any) {
      syncError.value = `Failed to initiate Composio connection: ${err?.message || String(err)}`;
    } finally {
      connectingConn.value = null;
    }
  });

  // Auto-sync Composio connection when the user returns from browser OAuth (deep-link, focus, or 2.5s poll while pending)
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
        await syncComposioConnection(pending.connId, true);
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

  const filteredConnections = connections.filter((c: any) => 
    c.name.toLowerCase().includes(searchQuery.value.toLowerCase()) || 
    (c.service || "").toLowerCase().includes(searchQuery.value.toLowerCase()) ||
    (c.label || "").toLowerCase().includes(searchQuery.value.toLowerCase()) ||
    (c.email || "").toLowerCase().includes(searchQuery.value.toLowerCase())
  );

  const composioConnections = connections.filter((c: any) =>
    (c.service || "").toLowerCase().includes("composio")
  );

  const totalConns = connections.length;
  const activeConns = connections.filter((c: any) => c.is_active).length;
  const inactiveConns = totalConns - activeConns;

  return (
    <>
      {/* Stats Grid */}
      <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; margin-bottom: 1.5rem;">
        <div style="padding: 1.25rem; border-radius: 0.75rem; background: linear-gradient(145deg, var(--surface-2), var(--surface-3)); border: 1px solid var(--border);">
          <div style="display: flex; align-items: center; gap: 0.5rem; color: var(--text-secondary); margin-bottom: 0.5rem; font-size: 0.875rem;">
            Total Connections
          </div>
          <div style="font-size: 2rem; font-weight: 700; color: var(--text-primary);">
            {totalConns}
          </div>
        </div>

        <div style="padding: 1.25rem; border-radius: 0.75rem; background: linear-gradient(145deg, var(--accent), var(--accent-hover)); color: var(--surface-1);">
          <div style="display: flex; align-items: center; gap: 0.5rem; opacity: 0.9; margin-bottom: 0.5rem; font-size: 0.875rem;">
            Active Integrations
          </div>
          <div style="font-size: 2rem; font-weight: 700; color: var(--surface-1);">
            {activeConns}
          </div>
        </div>

        <div style="padding: 1.25rem; border-radius: 0.75rem; background: linear-gradient(145deg, var(--surface-2), var(--surface-3)); border: 1px solid var(--border);">
          <div style="display: flex; align-items: center; gap: 0.5rem; color: var(--text-secondary); margin-bottom: 0.5rem; font-size: 0.875rem;">
            Inactive
          </div>
          <div style="font-size: 2rem; font-weight: 700; color: var(--text-primary);">
            {inactiveConns}
          </div>
        </div>
      </div>

      <div>
        <div style="margin-bottom:1rem;display:flex;align-items:center;justify-content:space-between;gap:1rem;">
          <input
            type="text"
            placeholder="Search connections..."
            value={searchQuery.value}
            onInput$={(e) => { searchQuery.value = (e.target as HTMLInputElement).value; }}
            style="flex: 1; max-width: 300px; padding: 0.5rem 0.75rem; background: var(--field-fill); border: 1px solid var(--border); border-radius: 0.375rem; color: var(--text-primary); font-size: 0.875rem; outline: none; transition: border-color 150ms ease;"
            onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
            onBlur$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
          />
          <button
            onClick$={openCreateModal}
            style="background:var(--button-primary-bg);color:var(--button-primary-text);border:none;padding:0.5rem 1rem;border-radius:var(--radius-sm);font-weight:500;cursor:pointer;font-size:0.875rem;display:flex;align-items:center;gap:0.4rem;white-space:nowrap;"
          >
            <span>➕</span> Add Connection
          </button>
        </div>

        {/* Quick Connect Presets */}
        <div style="display: flex; gap: 0.5rem; flex-wrap: nowrap; overflow-x: auto; margin-bottom: 1.25rem; padding-bottom: 0.25rem; scrollbar-width: none; -ms-overflow-style: none; -webkit-overflow-scrolling: touch;">
          <button type="button" onClick$={() => openPresetModal("composio", "Composio Platform")}
            style="padding: 0.35rem 0.75rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; font-size: 0.75rem; font-weight: 600; color: var(--text-primary); cursor: pointer; display: flex; align-items: center; gap: 0.4rem; flex-shrink: 0; white-space: nowrap; transition: all 150ms ease;">
            <span>🔗</span> Connect Composio
          </button>
          <button type="button" onClick$={() => openPresetModal("aws_ses", "AWS SES")}
            style="padding: 0.35rem 0.75rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; font-size: 0.75rem; font-weight: 600; color: var(--text-primary); cursor: pointer; display: flex; align-items: center; gap: 0.4rem; flex-shrink: 0; white-space: nowrap; transition: all 150ms ease;">
            <span>✉️</span> Connect AWS SES
          </button>
          <button type="button" onClick$={() => openPresetModal("openrouter", "OpenRouter AI Gateway", "google/gemini-3.5-flash-lite")}
            style="padding: 0.35rem 0.75rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; font-size: 0.75rem; font-weight: 600; color: var(--text-primary); cursor: pointer; display: flex; align-items: center; gap: 0.4rem; flex-shrink: 0; white-space: nowrap; transition: all 150ms ease;">
            <span>🌐</span> Connect OpenRouter
          </button>
          <button type="button" onClick$={() => openPresetModal("gemini", "Google Gemini (AI Studio)", "gemini-3.5-flash-lite")}
            style="padding: 0.35rem 0.75rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; font-size: 0.75rem; font-weight: 600; color: var(--text-primary); cursor: pointer; display: flex; align-items: center; gap: 0.4rem; flex-shrink: 0; white-space: nowrap; transition: all 150ms ease;">
            <span>✨</span> Connect Gemini
          </button>
          <button type="button" onClick$={() => openPresetModal("anthropic", "Anthropic Claude", "claude-haiku-5-5")}
            style="padding: 0.35rem 0.75rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; font-size: 0.75rem; font-weight: 600; color: var(--text-primary); cursor: pointer; display: flex; align-items: center; gap: 0.4rem; flex-shrink: 0; white-space: nowrap; transition: all 150ms ease;">
            <span>🧠</span> Connect Anthropic
          </button>
          <button type="button" onClick$={() => openPresetModal("openai", "OpenAI API", "gpt-5.4-nano")}
            style="padding: 0.35rem 0.75rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; font-size: 0.75rem; font-weight: 600; color: var(--text-primary); cursor: pointer; display: flex; align-items: center; gap: 0.4rem; flex-shrink: 0; white-space: nowrap; transition: all 150ms ease;">
            <span>⚡</span> Connect OpenAI
          </button>
          <button type="button" onClick$={() => openPresetModal("xai", "SpaceXAI (Grok)", "grok-4.3")}
            style="padding: 0.35rem 0.75rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; font-size: 0.75rem; font-weight: 600; color: var(--text-primary); cursor: pointer; display: flex; align-items: center; gap: 0.4rem; flex-shrink: 0; white-space: nowrap; transition: all 150ms ease;">
            <span>🚀</span> Connect SpaceXAI (Grok)
          </button>
          <button type="button" onClick$={() => openPresetModal("mistral", "Mistral AI", "mistralai/mistral-small-4")}
            style="padding: 0.35rem 0.75rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; font-size: 0.75rem; font-weight: 600; color: var(--text-primary); cursor: pointer; display: flex; align-items: center; gap: 0.4rem; flex-shrink: 0; white-space: nowrap; transition: all 150ms ease;">
            <span>🌪️</span> Connect Mistral
          </button>
          <button type="button" onClick$={() => openPresetModal("deepseek", "DeepSeek API", "deepseek-chat")}
            style="padding: 0.35rem 0.75rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; font-size: 0.75rem; font-weight: 600; color: var(--text-primary); cursor: pointer; display: flex; align-items: center; gap: 0.4rem; flex-shrink: 0; white-space: nowrap; transition: all 150ms ease;">
            <span>🐳</span> Connect DeepSeek
          </button>
          <button type="button" onClick$={() => openPresetModal("groq", "Groq Cloud (LPU)", "openai/gpt-oss-120b")}
            style="padding: 0.35rem 0.75rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; font-size: 0.75rem; font-weight: 600; color: var(--text-primary); cursor: pointer; display: flex; align-items: center; gap: 0.4rem; flex-shrink: 0; white-space: nowrap; transition: all 150ms ease;">
            <span>⚡</span> Connect Groq
          </button>
          <button type="button" onClick$={() => openPresetModal("gst_einvoice", "GST Portal / GSP E-Invoice")}
            style="padding: 0.35rem 0.75rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; font-size: 0.75rem; font-weight: 600; color: var(--text-primary); cursor: pointer; display: flex; align-items: center; gap: 0.4rem; flex-shrink: 0; white-space: nowrap; transition: all 150ms ease;">
            <span>🇮🇳</span> Connect GST / E-Invoice
          </button>
          <button type="button" onClick$={() => openPresetModal("razorpay", "Razorpay Payment Gateway")}
            style="padding: 0.35rem 0.75rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; font-size: 0.75rem; font-weight: 600; color: var(--text-primary); cursor: pointer; display: flex; align-items: center; gap: 0.4rem; flex-shrink: 0; white-space: nowrap; transition: all 150ms ease;">
            <span>💳</span> Connect Razorpay
          </button>
          <button type="button" onClick$={() => openPresetModal("payu", "PayU Gateway")}
            style="padding: 0.35rem 0.75rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; font-size: 0.75rem; font-weight: 600; color: var(--text-primary); cursor: pointer; display: flex; align-items: center; gap: 0.4rem; flex-shrink: 0; white-space: nowrap; transition: all 150ms ease;">
            <span>💳</span> Connect PayU
          </button>
          <button type="button" onClick$={() => openPresetModal("stripe", "Stripe International")}
            style="padding: 0.35rem 0.75rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; font-size: 0.75rem; font-weight: 600; color: var(--text-primary); cursor: pointer; display: flex; align-items: center; gap: 0.4rem; flex-shrink: 0; white-space: nowrap; transition: all 150ms ease;">
            <span>🌐</span> Connect Stripe
          </button>
        </div>

        {syncError.value && (
          <div style="background:var(--error-soft);border:1px solid var(--error);color:var(--error);padding:0.75rem 1rem;border-radius:var(--radius-md);font-size:0.8rem;margin-bottom:1rem;font-weight:600;white-space:pre-wrap;">
            {syncError.value}
          </div>
        )}

        {syncNotice.value && (
          <div style="background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.25);color:var(--success);padding:0.75rem 1rem;border-radius:var(--radius-md);font-size:0.8rem;margin-bottom:1rem;font-weight:600;">
            {syncNotice.value}
          </div>
        )}

        <div class="connections-layout">
          <div>
            {loading ? (
              <div style="background:var(--surface-2);border-radius:var(--radius-md);border:1px solid var(--border);padding:3rem;text-align:center;color:var(--text-secondary);">
                Loading...
              </div>
            ) : filteredConnections.length === 0 ? (
              <div style="background:var(--surface-2);border-radius:var(--radius-md);border:1px solid var(--border);padding:3rem;text-align:center;color:var(--text-secondary);margin-bottom:1.5rem;">
                <div style="font-size:2.5rem;margin-bottom:0.75rem;">🔌</div>
                <div>No connections found.</div>
              </div>
            ) : (
              <div style="display:flex;flex-direction:column;gap:0.625rem;margin-bottom:1.5rem;">
                {filteredConnections.map((c: any) => {
                  const svcLower = (c.service || "").toLowerCase();
                  const isComposioConn = svcLower.includes("composio");
                  const isViaComposio = (c.provider || "").toLowerCase() === "composio";
                  const parentConn = c.parent_id
                    ? connections.find((p: any) => p.id === c.parent_id)
                    : null;
                  const inlineSvg = WORKSPACE_APP_ICONS[svcLower];

                  return (
                    <div key={c.id} style="background:var(--surface-2);border-radius:var(--radius-md);border:1px solid var(--border);padding:1.25rem 1.5rem;display:flex;align-items:center;gap:1rem;">
                      {inlineSvg ? (
                        <div style="width:2.5rem;height:2.5rem;border-radius:0.5rem;border:1px solid var(--border);background:var(--surface-1);display:flex;align-items:center;justify-content:center;flex-shrink:0;padding:0.4rem;box-sizing:border-box;">
                          <div style="width:1.5rem;height:1.5rem;" dangerouslySetInnerHTML={inlineSvg} />
                        </div>
                      ) : imgErrors.value[c.service] ? (
                        <div style="width:2.5rem;height:2.5rem;border-radius:0.5rem;border:1px solid var(--border);background:var(--surface-1);display:flex;align-items:center;justify-content:center;font-size:1rem;flex-shrink:0;">🔑</div>
                      ) : (
                        <img
                          src={logoUrl(c.service)}
                          alt={c.service}
                          width={40}
                          height={40}
                          style="width:2.5rem;height:2.5rem;border-radius:0.5rem;border:1px solid var(--border);object-fit:cover;background:var(--surface-1);flex-shrink:0;box-sizing:border-box;"
                          onError$={() => {
                            imgErrors.value = { ...imgErrors.value, [c.service]: true };
                          }}
                        />
                      )}

                      <div style="flex:1;min-width:0;">
                        <div style="font-size:0.9rem;font-weight:600;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">{c.name}</div>
                        <div style="font-size:0.75rem;color:var(--text-secondary);text-transform:capitalize;margin-top:0.1rem;">{serviceDisplayLabel(c.service || "")}</div>
                        {(c.email || c.label) && (
                          <div style="font-size:0.7rem;color:var(--text-secondary);margin-top:0.15rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                            {c.email || c.label}
                          </div>
                        )}
                      </div>

                      {isViaComposio && (
                        <span
                          style="padding:0.15rem 0.45rem;border-radius:1rem;font-size:0.68rem;font-weight:700;flex-shrink:0;background:var(--surface-3);color:var(--text-secondary);border:1px solid var(--border);display:flex;align-items:center;gap:0.25rem;max-width:11rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"
                          title={parentConn ? `Synced via ${parentConn.name}` : "Synced via Composio"}
                        >
                          <span style="width:0.75rem;height:0.75rem;display:inline-flex;flex-shrink:0;" dangerouslySetInnerHTML={COMPOSIO_LOGO_WRAPPED} />
                          <span style="overflow:hidden;text-overflow:ellipsis;">
                            {parentConn ? parentConn.name : "Composio"}
                          </span>
                        </span>
                      )}

                      {(() => {
                        let isPrim = Boolean(c.is_primary);
                        try {
                          const extra = typeof c.extra === "string" ? JSON.parse(c.extra || "{}") : c.extra || {};
                          if (extra.is_primary === true || extra.primary === true) isPrim = true;
                        } catch {
                          // ignore extra json parse error
                        }
                        return isPrim ? (
                          <span style="padding:0.15rem 0.5rem;border-radius:1rem;font-size:0.68rem;font-weight:700;flex-shrink:0;background:var(--accent-soft, rgba(99,102,241,0.15));color:var(--accent);border:1px solid rgba(99,102,241,0.25);">
                            Primary
                          </span>
                        ) : null;
                      })()}

                      <span style={`padding:0.15rem 0.45rem;border-radius:1rem;font-size:0.68rem;font-weight:700;flex-shrink:0;${c.is_active ? "background:var(--success-soft);color:var(--success);" : "background:var(--surface-1);color:var(--text-secondary);"}`}>
                        {c.is_active ? "Active" : "Inactive"}
                      </span>

                      <div style="display:flex;gap:0.4rem;flex-shrink:0;">
                        {isComposioConn && (
                          <button
                            type="button"
                            preventdefault:click
                            onClick$={() => syncComposioConnection(c.id)}
                            disabled={syncingConn.value === c.id}
                            title="Sync Gmail, Outlook & Google Calendar accounts from Composio"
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
                          onClick$={() => openEditModal(c)}
                          title="Edit Connection"
                          style="background:transparent;color:var(--text-secondary);border:1px solid var(--border);padding:0.35rem;border-radius:var(--radius-sm);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all 0.15s;"
                          onMouseOver$={(e) => { 
                            (e.currentTarget as HTMLElement).style.color = 'var(--text-primary)'; 
                            (e.currentTarget as HTMLElement).style.borderColor = 'var(--text-secondary)'; 
                          }}
                          onMouseOut$={(e) => { 
                            (e.currentTarget as HTMLElement).style.color = 'var(--text-secondary)'; 
                            (e.currentTarget as HTMLElement).style.borderColor = 'var(--border)'; 
                          }}
                        >
                          <LuPencil style="width:1rem;height:1rem;" />
                        </button>
                        <button
                          disabled={deleting.value === c.id}
                          onClick$={() => deleteConn(c.id)}
                          title="Revoke Connection"
                          style="background:transparent;color:var(--error,#EF4444);border:1px solid var(--error-soft);padding:0.35rem;border-radius:var(--radius-sm);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all 0.15s;"
                          onMouseOver$={(e) => { 
                            (e.currentTarget as HTMLElement).style.color = 'white'; 
                            (e.currentTarget as HTMLElement).style.background = 'var(--error, #EF4444)'; 
                            (e.currentTarget as HTMLElement).style.borderColor = 'var(--error, #EF4444)'; 
                          }}
                          onMouseOut$={(e) => { 
                            (e.currentTarget as HTMLElement).style.color = 'var(--error, #EF4444)'; 
                            (e.currentTarget as HTMLElement).style.background = 'transparent'; 
                            (e.currentTarget as HTMLElement).style.borderColor = 'var(--error-soft)'; 
                          }}
                        >
                          {deleting.value === c.id ? "…" : <LuTrash2 style="width:1rem;height:1rem;" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div class="connect-panel">
            <div class="connect-panel-title">🔗 Connect via Composio</div>
            <div class="connect-panel-sub">
              Authorize Gmail, Outlook, or Google Calendar using your Composio API key, then click Sync to add them to Connections.
            </div>

            <div class="platform-grid">
              {COMPOSIO_WORKSPACE_APPS.map((app) => (
                <button
                  type="button"
                  preventdefault:click
                  key={app.slug}
                  class={`platform-btn${selApp.value === app.slug ? " selected" : ""}`}
                  onClick$={() => {
                    selApp.value = selApp.value === app.slug ? "" : app.slug;
                  }}
                >
                  <span class="platform-icon" dangerouslySetInnerHTML={WORKSPACE_APP_ICONS[app.slug]} />
                  <span>{app.label}</span>
                </button>
              ))}
            </div>

            {selApp.value && (
              <div style="margin-top:1rem;margin-bottom:0.5rem;">
                <div style="font-size:0.72rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-secondary);margin-bottom:0.5rem;">
                  2. Select Connection
                </div>
                {composioConnections.length > 0 ? (
                  composioConnections.map((c: any) => {
                    const appLabel =
                      COMPOSIO_WORKSPACE_APPS.find((a) => a.slug === selApp.value)?.label ?? selApp.value;
                    return (
                      <button
                        type="button"
                        preventdefault:click
                        key={c.id}
                        class="btn-oauth"
                        disabled={connectingConn.value === c.id}
                        onClick$={() => connectViaComposio(c.id)}
                      >
                        <span
                          style="display:flex;align-items:center;justify-content:center;width:1.15rem;height:1.15rem;flex-shrink:0;"
                          dangerouslySetInnerHTML={COMPOSIO_LOGO_WRAPPED}
                        />
                        {connectingConn.value === c.id
                          ? `Connecting ${appLabel}...`
                          : `Connect ${appLabel} via ${c.name || c.label || "Composio"}`}
                      </button>
                    );
                  })
                ) : (
                  <div style="font-size:0.8rem;color:var(--text-secondary);margin-bottom:0.75rem;text-align:center;">
                    No Composio connections found. Add your Composio API key below.
                  </div>
                )}
              </div>
            )}

            {pendingConnect.value && (
              <div style="margin-top:0.75rem;padding:0.65rem 0.75rem;border-radius:var(--radius-sm);background:rgba(99,102,241,0.08);border:1px solid rgba(99,102,241,0.25);display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                <span style="font-size:0.75rem;color:var(--text-primary);line-height:1.3;">
                  Waiting for browser authorization…
                </span>
                <button
                  type="button"
                  preventdefault:click
                  disabled={syncingConn.value === pendingConnect.value.connId}
                  onClick$={() => {
                    if (pendingConnect.value) {
                      void syncComposioConnection(pendingConnect.value.connId);
                    }
                  }}
                  style="background:var(--accent);color:#fff;border:none;border-radius:0.3rem;padding:0.3rem 0.55rem;font-size:0.7rem;font-weight:600;cursor:pointer;white-space:nowrap;"
                >
                  {syncingConn.value === pendingConnect.value.connId ? "Syncing…" : "Sync Now"}
                </button>
              </div>
            )}

            <button
              type="button"
              class="btn-full"
              onClick$={() => openPresetModal("composio", "Composio Platform")}
            >
              ➕ Add Composio Connection
            </button>
          </div>
        </div>
      </div>

      <ConnectionsModal
        open={modalOpen}
        editingConnection={editingConnection}
        onSaved$={settingsCtx.refresh}
      />
    </>
  );
});

export const head: DocumentHead = {
  title: "API Connections — Settings",
  meta: [{ name: "description", content: "Manage your BYOK API keys and service integrations." }],
};

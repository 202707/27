// src/components/inbox/MailboxSetupWizard.tsx
//
// WHAT: Multi-step SlideOver wizard to connect a new mailbox.
//       Step 0 — choose provider kind (Gmail / Outlook / Gmail App Password / Hosted / Alias)
//       Step 1 — select an existing connection from `connections` (synced via Composio)
//                or connect a new account via Composio / Hosted / App Password
//       Step 2 — confirm & submit (creates/links `inbox_mailboxes` row)
//
// HOW:  Pure Qwik — uses shared SlideOver shell, 1px borders throughout, and
//       --surface-2 body with --surface-3 reserved only for subtle nested accents.
//
// RULES: No server$, no routeLoader$. safeInvoke 1500ms on all IPC calls.
//        Calls onSuccess$ with created InboxMailbox on completion.
//        Calls onClose$ on cancel.

import {
  component$,
  useSignal,
  useComputed$,
  useTask$,
  useVisibleTask$,
  useStylesScoped$,
  type PropFunction,
  $,
} from "@builder.io/qwik";
import { useNavigate } from "@builder.io/qwik-city";
import {
  LuCheck,
  LuRefreshCw,
  LuKeyRound,
  LuCornerUpRight,
  LuArrowRight,
  LuArrowLeft,
  LuLoader,
  LuServer,
  LuInfo,
} from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import composioLogoRaw from "~/assets/composio.svg?raw";
import cfLogoRaw from "~/assets/cloudflare.svg?raw";
import type { InboxMailbox } from "../../lib/types";
import { safeInvoke } from "../insights/types";
import {
  inboxConnectGmailImap,
  inboxConnectCustomImap,
  inboxConnectFromConnection,
  composioCreateLink,
  composioSyncConnections,
} from "../../lib/ipc";

type ProviderKind = "gmail" | "outlook" | "hosted" | "custom_imap" | "alias" | "gmail_imap";

export interface MailboxSetupWizardProps {
  open: boolean;
  onClose$: PropFunction<() => void>;
  onSuccess$: PropFunction<(mb: InboxMailbox) => void>;
}

const wrapIcon = (svg: string) =>
  svg.replace("<svg ", '<svg style="width:100%;height:100%;display:block;" ');

const COMPOSIO_SVG = wrapIcon(composioLogoRaw);
const CF_SVG = wrapIcon(cfLogoRaw);

const GMAIL_SVG = wrapIcon(
  `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M20 18h-2V9.25L12 13 6 9.25V18H4V6h1.2l6.8 4.25L18.8 6H20v12z" fill="#EA4335"/><path d="M4 6v12h2V9.25L4 6z" fill="#4285F4"/><path d="M20 6v12h-2V9.25L20 6z" fill="#34A853"/><path d="M6 9.25L12 13l6-3.75V6l-6 3.75L6 6v3.25z" fill="#FBBC05"/></svg>`
);

const OUTLOOK_SVG = wrapIcon(
  `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="5" width="18" height="14" rx="2" fill="#0078D4"/><path d="M3 7l9 6 9-6" stroke="#fff" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
);

const STYLES = `
  .wizard-stack {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
  }

  .stepper {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.5rem;
  }

  .step-pill {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.75rem;
    font-weight: 500;
    color: var(--text-secondary);
  }
  .step-pill[data-active="true"] {
    color: var(--text-primary);
    font-weight: 600;
  }
  .step-pill[data-done="true"] {
    color: var(--success);
  }

  .step-num {
    width: 1.25rem;
    height: 1.25rem;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 0.6875rem;
    font-weight: 600;
    border: 1px solid var(--border);
    color: var(--text-secondary);
    flex-shrink: 0;
  }
  .step-pill[data-active="true"] .step-num {
    background: var(--button-primary-bg);
    border-color: var(--button-primary-bg);
    color: var(--button-primary-text);
  }
  .step-pill[data-done="true"] .step-num {
    background: var(--success-soft);
    border-color: var(--success);
    color: var(--success);
  }

  .section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.75rem;
  }

  .section-label {
    font-size: 0.75rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-secondary);
  }

  .provider-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.75rem;
  }

  .provider-card {
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    padding: 0.875rem 1rem;
    cursor: pointer;
    background: transparent;
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
    transition: border-color 150ms ease, background 150ms ease;
  }
  .provider-card:hover {
    border-color: var(--text-secondary);
  }
  .provider-card[data-selected="true"] {
    border-color: var(--border);
    background: var(--border);
  }

  .provider-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .provider-icon-box {
    width: 2rem;
    height: 2rem;
    border-radius: 0.375rem;
    background: var(--field-fill);
    border: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0.35rem;
    box-sizing: border-box;
    color: var(--text-secondary);
    flex-shrink: 0;
  }
  .provider-card[data-selected="true"] .provider-icon-box,
  .conn-option[data-selected="true"] .provider-icon-box {
    background: var(--surface-2);
    border-color: var(--border);
    color: var(--text-primary);
  }

  .provider-name {
    font-size: 0.875rem;
    font-weight: 600;
    color: var(--text-primary);
    line-height: 1.3;
  }
  .provider-desc {
    font-size: 0.75rem;
    color: var(--text-secondary);
    line-height: 1.4;
    margin-top: 0.125rem;
  }
  .provider-count {
    font-size: 0.6875rem;
    font-weight: 600;
    padding: 0.125rem 0.45rem;
    border-radius: 999px;
    background: var(--success-soft);
    color: var(--success);
  }

  .conn-list {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .conn-option {
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    padding: 0.75rem 0.875rem;
    cursor: pointer;
    background: transparent;
    text-align: left;
    display: flex;
    align-items: center;
    gap: 0.75rem;
    transition: border-color 150ms ease, background 150ms ease;
    width: 100%;
    box-sizing: border-box;
  }
  .conn-option:hover { border-color: var(--text-secondary); }
  .conn-option[data-selected="true"] {
    border-color: var(--border);
    background: var(--border);
  }

  .conn-radio {
    width: 1rem;
    height: 1rem;
    border-radius: 999px;
    border: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    background: transparent;
    transition: border-color 150ms ease, background 150ms ease;
  }
  .conn-option[data-selected="true"] .conn-radio {
    border-color: var(--button-primary-bg);
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
  }

  .conn-main { min-width: 0; flex: 1; }
  .conn-email {
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .conn-sub {
    font-size: 0.75rem;
    color: var(--text-secondary);
    margin-top: 0.1rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .conn-badges { display: flex; align-items: center; gap: 0.375rem; flex-shrink: 0; }
  .conn-badge {
    font-size: 0.6875rem;
    font-weight: 500;
    padding: 0.15rem 0.5rem;
    border-radius: 999px;
    background: transparent;
    color: var(--text-secondary);
    border: 1px solid var(--border);
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
  }
  .conn-badge-primary {
    background: var(--success-soft);
    color: var(--success);
    border-color: rgba(16, 185, 129, 0.25);
  }

  .field-group { display: flex; flex-direction: column; gap: 0.375rem; }
  .field-label { font-size: 0.8125rem; font-weight: 500; color: var(--text-secondary); }

  .field-input {
    width: 100%;
    padding: 0.5rem 0.75rem;
    background: var(--field-fill);
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    color: var(--text-primary);
    font-size: 0.875rem;
    outline: none;
    transition: border-color 150ms ease;
    box-sizing: border-box;
  }
  .field-input:focus { border-color: var(--accent); }

  .email-compose-row {
    display: flex;
    align-items: center;
    background: var(--field-fill);
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    overflow: hidden;
    transition: border-color 150ms ease;
  }
  .email-compose-row:focus-within { border-color: var(--accent); }
  .email-local-input {
    flex: 1;
    min-width: 0;
    padding: 0.5rem 0.75rem;
    background: transparent;
    border: none;
    color: var(--text-primary);
    font-size: 0.875rem;
    outline: none;
  }
  .email-domain-tag {
    padding: 0.5rem 0.75rem;
    font-size: 0.8125rem;
    font-weight: 500;
    color: var(--text-secondary);
    background: var(--surface-1);
    border-left: 1px solid var(--border);
    white-space: nowrap;
    max-width: 55%;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .cf-connect-card {
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    padding: 0.875rem 1rem;
    background: var(--field-fill);
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .field-select {
    width: 100%;
    height: 2.25rem;
    padding: 0 2rem 0 0.75rem;
    background: var(--field-fill);
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    color: var(--text-primary);
    font-size: 0.875rem;
    outline: none;
    cursor: pointer;
    appearance: none;
    background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%239ca3af' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e");
    background-repeat: no-repeat;
    background-position: right 0.65rem center;
    background-size: 0.9rem;
    box-sizing: border-box;
  }
  .field-select:focus { border-color: var(--accent); }

  .empty-box {
    padding: 0.875rem 1rem;
    border: 1px dashed var(--border);
    border-radius: 0.375rem;
    text-align: center;
    color: var(--text-secondary);
    font-size: 0.8125rem;
    line-height: 1.5;
  }

  .composio-btn {
    width: 100%;
    height: 2rem;
    padding: 0 0.875rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--field-fill);
    color: var(--text-primary);
    font-size: 0.8125rem;
    font-weight: 500;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    transition: border-color 150ms ease, background 150ms ease;
  }
  .composio-btn:hover { border-color: var(--accent); background: var(--surface-1); }
  .composio-btn:disabled { opacity: 0.5; cursor: not-allowed; }

  .summary-card {
    background: var(--field-fill);
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    padding: 0.875rem 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
  }

  .summary-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    font-size: 0.8125rem;
  }
  .summary-k { color: var(--text-secondary); }
  .summary-v { color: var(--text-primary); font-weight: 500; text-align: right; }

  .link-btn {
    background: none;
    border: none;
    color: var(--text-primary);
    font-size: 0.75rem;
    font-weight: 500;
    cursor: pointer;
    padding: 0;
    text-decoration: underline;
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
  }
  .link-btn:hover { opacity: 0.75; }

  .wizard-footer {
    padding: 1rem 1.5rem;
    border-top: 1px solid var(--border);
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    background: var(--surface-2);
  }

  .btn {
    height: 2rem;
    padding: 0 0.875rem;
    border-radius: 0.375rem;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid transparent;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.45rem;
    transition: opacity 150ms ease, border-color 150ms ease;
  }
  .btn-ghost {
    background: var(--field-fill);
    border-color: var(--border);
    color: var(--text-primary);
    font-weight: 500;
  }
  .btn-ghost:hover { border-color: var(--text-secondary); }
  .btn-primary {
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
  }
  .btn-primary:hover { opacity: 0.9; }
  .btn-primary:disabled {
    background: var(--muted);
    color: var(--text-secondary);
    cursor: not-allowed;
    opacity: 1;
  }

  .error-banner {
    padding: 0.75rem 1rem;
    background: rgba(239, 68, 68, 0.08);
    border: 1px solid rgba(239, 68, 68, 0.25);
    border-radius: 0.375rem;
    color: var(--error);
    font-size: 0.8125rem;
    line-height: 1.5;
  }

  .notice-banner {
    padding: 0.75rem 1rem;
    background: var(--success-soft);
    border: 1px solid rgba(16, 185, 129, 0.28);
    border-radius: 0.375rem;
    color: var(--success);
    font-size: 0.8125rem;
    line-height: 1.5;
  }

  @keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }

  @media (max-width: 640px) {
    .provider-grid { grid-template-columns: 1fr; }
    .wizard-footer { padding: 0.875rem 1rem; }
  }
`;

const PROVIDERS: { kind: ProviderKind; name: string; desc: string }[] = [
  { kind: "gmail", name: "Gmail", desc: "Google Workspace & personal" },
  { kind: "outlook", name: "Outlook", desc: "Microsoft 365 & Outlook.com" },
  { kind: "gmail_imap", name: "Gmail (App Password)", desc: "IMAP / SMTP app password" },
  { kind: "hosted", name: "Cloudflare Emails", desc: "Custom domain via Email Routing" },
  { kind: "custom_imap", name: "Custom IMAP / SMTP", desc: "Zoho, Fastmail, cPanel, any host" },
  { kind: "alias", name: "Alias", desc: "Forward from Gmail / Outlook" },
];

const CUSTOM_IMAP_PRESETS: { label: string; imap: string; imapPort: number; smtp: string; smtpPort: number }[] = [
  { label: "Zoho Mail", imap: "imap.zoho.com", imapPort: 993, smtp: "smtp.zoho.com", smtpPort: 587 },
  { label: "Fastmail", imap: "imap.fastmail.com", imapPort: 993, smtp: "smtp.fastmail.com", smtpPort: 587 },
  { label: "Hostinger", imap: "imap.hostinger.com", imapPort: 993, smtp: "smtp.hostinger.com", smtpPort: 587 },
  { label: "PrivateEmail", imap: "mail.privateemail.com", imapPort: 993, smtp: "mail.privateemail.com", smtpPort: 587 },
];

const pickPreferredWorker = (list: string[], preferred: string): string => {
  if (preferred && list.includes(preferred)) return preferred;
  const profileWorker = list.find((w) => w.startsWith("businesskit-") && w !== "businesskit-email");
  if (profileWorker) return profileWorker;
  if (list.includes("businesskit-email")) return "businesskit-email";
  return list[0] || preferred || "";
};

export const MailboxSetupWizard = component$<MailboxSetupWizardProps>((props) => {
  useStylesScoped$(STYLES);
  const nav = useNavigate();

  const slideOpen = useSignal(props.open);
  const step = useSignal(0);
  const kind = useSignal<ProviderKind>("gmail");
  const address = useSignal("");
  const displayName = useSignal("");
  const error = useSignal("");
  const notice = useSignal("");
  const loading = useSignal(false);
  // P2 — Gmail IMAP fields
  const gmailImapEmail = useSignal("");
  const gmailImapPassword = useSignal("");
  // Custom IMAP / SMTP fields
  const customEmail = useSignal("");
  const customDisplayName = useSignal("");
  const customImapHost = useSignal("");
  const customImapPort = useSignal("993");
  const customSmtpHost = useSignal("");
  const customSmtpPort = useSignal("587");
  const customUsername = useSignal("");
  const customPassword = useSignal("");

  // Connections table integration
  const connections = useSignal<any[]>([]);
  const loadingConns = useSignal(false);
  const selectedConnectionId = useSignal<string>("");
  const connectingComposio = useSignal<string | null>(null);
  const pendingComposio = useSignal<{
    connId: string;
    service: string;
    connectedAccountId?: string | null;
    startedAt: number;
  } | null>(null);

  // Hosted Domain (Cloudflare zones + Email Routing rule setup) integration
  const selectedCfConnId = useSignal<string>("");
  const cfZones = useSignal<{ id: string; name: string }[]>([]);
  const cfAccountName = useSignal<string>("");
  const selectedZoneName = useSignal<string>("");
  const cfSubdomain = useSignal<string>("");
  const loadingZones = useSignal(false);
  const checkingHosted = useSignal(false);
  const activatingDns = useSignal(false);
  const replaceDnsConflicts = useSignal(true);
  const localPart = useSignal("");
  const cfAccountIdInput = useSignal("");
  const cfApiTokenInput = useSignal("");
  const connectingCf = useSignal(false);
  const cfWorkers = useSignal<string[]>([]);
  const cfDestAddrs = useSignal<string[]>([]);
  const deployedWorkerName = useSignal<string>("");
  const routingMode = useSignal<"address" | "catch_all">("catch_all");
  const routingAction = useSignal<"forward" | "worker" | "drop" | "skip">("forward");
  const routingTarget = useSignal("");
  const hostedSendProvider = useSignal<"cf_email" | "ses" | "gmail">("cf_email");
  const selectedSesConnId = useSignal<string>("");
  const selectedGmailAliasConnId = useSignal<string>("");
  const aliasSetupCfRule = useSignal<boolean>(true);
  const onboardCfSending = useSignal<boolean>(true);
  const startWarmup14d = useSignal<boolean>(false);
  const existingMailboxes = useSignal<InboxMailbox[]>([]);
  const hostedSetupStatus = useSignal<{
    zone_found: boolean;
    email_routing_enabled: boolean;
    catch_all_configured: boolean;
    catch_all_action?: string | null;
    rule_configured?: boolean;
    zone_id?: string | null;
    workers?: string[];
    destination_addresses?: string[];
    email_sending_enabled?: boolean;
    email_sending_note?: string | null;
    sending_domain?: string;
    sending_subdomain_id?: string | null;
    sending_dns_records?: {
      record_type: string;
      name: string;
      content: string;
      priority: number | null;
      exists_in_dns: boolean;
      conflict_id: string | null;
      conflict_content: string | null;
    }[];
    notes: string;
  } | null>(null);

  const loadZoneRoutingMeta$ = $(async (cfConn: any, domainName: string) => {
    if (!cfConn?.extra || !cfConn?.access_token || !domainName) return;
    try {
      const st = await safeInvoke<any>(
        "inbox_setup_hosted_mailbox",
        {
          domain: domainName,
          cfAccountId: cfConn.extra || "",
          cfApiToken: cfConn.access_token || "",
          autoEnable: false,
          sendingSubdomain: cfSubdomain.value.trim().replace(/^\.+|\.+$/g, "") || null,
        },
        null as any,
        15000
      );
      if (st) {
        hostedSetupStatus.value = st;
        const rawWorkers: string[] = Array.isArray(st.workers) ? st.workers : [];
        const pref = deployedWorkerName.value;
        cfWorkers.value = [...rawWorkers].sort((a, b) => {
          if (pref && a === pref) return -1;
          if (pref && b === pref) return 1;
          const aBk = a.startsWith("businesskit-") ? 0 : 1;
          const bBk = b.startsWith("businesskit-") ? 0 : 1;
          return aBk - bBk;
        });
        cfDestAddrs.value = Array.isArray(st.destination_addresses) ? st.destination_addresses : [];
        if (!routingTarget.value) {
          if (routingAction.value === "worker") {
            routingTarget.value = pickPreferredWorker(cfWorkers.value, pref);
          } else if (routingAction.value === "forward") {
            const gmailOrOutlook = connections.value.find(
              (c: any) =>
                ((c.service || "").toLowerCase() === "gmail" || (c.service || "").toLowerCase() === "outlook") &&
                c.email
            );
            routingTarget.value = cfDestAddrs.value[0] || gmailOrOutlook?.email || "";
          }
        }
      }
    } catch {
      // ignore passive check errors
    }
  });

  const loadCfZones$ = $(async (cfConn: any) => {
    if (!cfConn?.extra || !cfConn?.access_token) {
      cfZones.value = [];
      cfAccountName.value = "";
      selectedZoneName.value = "";
      return;
    }
    loadingZones.value = true;
    try {
      const info = await safeInvoke<{ account_name: string; zones: { id: string; name: string }[]; workers?: string[] }>(
        "validate_cloudflare_connection",
        { cfAccountId: cfConn.extra, cfApiToken: cfConn.access_token },
        null as any,
        10000
      );
      const zones = Array.isArray(info?.zones) ? info.zones : [];
      const acctWorkers = Array.isArray(info?.workers) ? info.workers : [];
      const pref = deployedWorkerName.value;
      if (acctWorkers.length > 0) {
        cfWorkers.value = [...acctWorkers].sort((a, b) => {
          if (pref && a === pref) return -1;
          if (pref && b === pref) return 1;
          const aBk = a.startsWith("businesskit-") ? 0 : 1;
          const bBk = b.startsWith("businesskit-") ? 0 : 1;
          return aBk - bBk;
        });
        if (routingAction.value === "worker" && !routingTarget.value) {
          routingTarget.value = pickPreferredWorker(cfWorkers.value, pref);
        }
      }
      cfAccountName.value = info?.account_name || "";
      cfZones.value = zones;
      if (zones.length > 0 && !zones.some((z) => z.name === selectedZoneName.value)) {
        selectedZoneName.value = zones[0].name;
      } else if (zones.length === 0) {
        selectedZoneName.value = "";
      }
      if (selectedZoneName.value) {
        void loadZoneRoutingMeta$(cfConn, selectedZoneName.value);
      }
    } catch {
      cfZones.value = [];
    } finally {
      loadingZones.value = false;
    }
  });

  const loadConnections$ = $(async () => {
    loadingConns.value = true;
    try {
      const [list, dep, mbList] = await Promise.all([
        safeInvoke<any[]>("list_connections", {}, [], 2000),
        safeInvoke<any>("get_deployment_status", {}, null as any, 2000),
        safeInvoke<InboxMailbox[]>("inbox_list_mailboxes", {}, [], 2000),
      ]);
      connections.value = Array.isArray(list) ? list : [];
      existingMailboxes.value = Array.isArray(mbList) ? mbList : [];
      if (dep?.worker_name) {
        deployedWorkerName.value = dep.worker_name;
      } else if (dep?.deployment_id) {
        const orgDeps = await safeInvoke<any[]>("get_org_deployments", {}, [], 2000);
        const parent = Array.isArray(orgDeps) ? orgDeps.find((d: any) => d.id === dep.deployment_id) : null;
        if (parent?.cf_worker_name) deployedWorkerName.value = parent.cf_worker_name;
      }
    } catch {
      connections.value = [];
    } finally {
      loadingConns.value = false;
    }
  });

  // Sync SlideOver open signal & load connections when opened
  useTask$(({ track }) => {
    const isOpen = track(() => props.open);
    slideOpen.value = isOpen;
    if (typeof window !== "undefined" && isOpen) {
      void loadConnections$();
    }
  });

  // Auto-select matching connection (Gmail / Outlook / Cloudflare / Alias) when provider or connections change
  useTask$(({ track }) => {
    const k = track(() => kind.value);
    const list = track(() => connections.value);
    const gmailMatches = list.filter(
      (c: any) => (c.service || "").toLowerCase() === "gmail" && c.is_active !== false
    );
    if (gmailMatches.length > 0) {
      const stillGmail = gmailMatches.find((m: any) => m.id === selectedGmailAliasConnId.value);
      selectedGmailAliasConnId.value = (
        stillGmail ?? gmailMatches.find((m: any) => m.is_primary) ?? gmailMatches[0]
      ).id;
    } else {
      selectedGmailAliasConnId.value = "";
    }

    if (k === "hosted" || k === "alias") {
      selectedConnectionId.value = "";
      if (k === "hosted") {
        const sesMatches = list.filter((c: any) => {
          const s = (c.service || "").toLowerCase();
          return (s === "aws_ses" || s === "ses") && c.is_active !== false;
        });
        if (sesMatches.length > 0) {
          const stillSes = sesMatches.find((m: any) => m.id === selectedSesConnId.value);
          selectedSesConnId.value = (stillSes ?? sesMatches.find((m: any) => m.is_primary) ?? sesMatches[0]).id;
        } else {
          selectedSesConnId.value = "";
        }
      }
      const cfMatches = list.filter(
        (c: any) => (c.service || "").toLowerCase() === "cloudflare" && c.is_active !== false
      );
      if (cfMatches.length > 0) {
        const stillValid = cfMatches.find((m: any) => m.id === selectedCfConnId.value);
        const chosen = stillValid ?? cfMatches.find((m: any) => m.is_primary) ?? cfMatches[0];
        selectedCfConnId.value = chosen.id;
        if (typeof window !== "undefined") {
          void loadCfZones$(chosen);
        }
      } else {
        selectedCfConnId.value = "";
        cfZones.value = [];
        cfAccountName.value = "";
        selectedZoneName.value = "";
      }
      return;
    }
    if (k !== "gmail" && k !== "outlook") {
      selectedConnectionId.value = "";
      return;
    }
    const matches = list.filter(
      (c: any) => (c.service || "").toLowerCase() === k && c.is_active !== false
    );
    if (matches.length > 0) {
      const stillValid = matches.some((m: any) => m.id === selectedConnectionId.value);
      if (!stillValid) {
        const primary = matches.find((m: any) => m.is_primary) ?? matches[0];
        selectedConnectionId.value = primary.id;
      }
    } else {
      selectedConnectionId.value = "";
    }
  });

  const syncAfterComposio$ = $(async (composioConnId: string, service: string) => {
    try {
      const res = await composioSyncConnections(composioConnId, [service]);
      await loadConnections$();
      const pending = pendingComposio.value;
      const matched =
        pending &&
        pending.connId === composioConnId &&
        res.accounts.find(
          (a) =>
            (pending.connectedAccountId && a.externalAccountId === pending.connectedAccountId) ||
            a.service === service
        );
      if (matched) {
        pendingComposio.value = null;
        if (kind.value === "hosted" || kind.value === "alias") {
          selectedGmailAliasConnId.value = matched.connectionId;
          if (kind.value === "hosted" && routingAction.value === "forward" && !routingTarget.value && matched.email) {
            routingTarget.value = matched.email;
          }
          notice.value = `Connected ${matched.email || "Gmail"} from Composio.`;
        } else {
          selectedConnectionId.value = matched.connectionId;
          notice.value = `Connected ${matched.email || service} from Composio. Click Next to add it to Inbox.`;
        }
      }
    } catch (e: any) {
      error.value = e?.message || String(e);
    }
  });

  // Poll / listen for OAuth return while connecting via Composio inside the wizard
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    let inFlight = false;
    const trySync = async () => {
      const pending = pendingComposio.value;
      if (!pending || inFlight) return;
      if (Date.now() - pending.startedAt > 120_000) {
        pendingComposio.value = null;
        return;
      }
      inFlight = true;
      try {
        await syncAfterComposio$(pending.connId, pending.service);
      } finally {
        inFlight = false;
      }
    };

    const poll = setInterval(() => {
      if (pendingComposio.value && document.visibilityState === "visible") {
        void trySync();
      }
    }, 2500);

    const onFocus = () => { void trySync(); };
    window.addEventListener("focus", onFocus);

    let unlistenScheme: (() => void) | undefined;
    import("@tauri-apps/api/event")
      .then(({ listen }) => listen<string>("scheme-request-received", () => { void trySync(); }))
      .then((u) => { unlistenScheme = u; })
      .catch(() => { });

    cleanup(() => {
      clearInterval(poll);
      window.removeEventListener("focus", onFocus);
      unlistenScheme?.();
    });
  });

  const reset$ = $(() => {
    step.value = 0;
    kind.value = "gmail";
    address.value = "";
    displayName.value = "";
    error.value = "";
    notice.value = "";
    loading.value = false;
    gmailImapEmail.value = "";
    gmailImapPassword.value = "";
    customEmail.value = "";
    customDisplayName.value = "";
    customImapHost.value = "";
    customImapPort.value = "993";
    customSmtpHost.value = "";
    customSmtpPort.value = "587";
    customUsername.value = "";
    customPassword.value = "";
    selectedConnectionId.value = "";
    pendingComposio.value = null;
    selectedCfConnId.value = "";
    cfZones.value = [];
    cfAccountName.value = "";
    selectedZoneName.value = "";
    cfSubdomain.value = "";
    activatingDns.value = false;
    replaceDnsConflicts.value = true;
    localPart.value = "";
    cfAccountIdInput.value = "";
    cfApiTokenInput.value = "";
    connectingCf.value = false;
    checkingHosted.value = false;
    cfWorkers.value = [];
    cfDestAddrs.value = [];
    routingMode.value = "catch_all";
    routingAction.value = "forward";
    routingTarget.value = "";
    hostedSendProvider.value = "cf_email";
    selectedSesConnId.value = "";
    selectedGmailAliasConnId.value = "";
    aliasSetupCfRule.value = true;
    onboardCfSending.value = true;
    hostedSetupStatus.value = null;
  });

  const handleClose$ = $(async () => {
    slideOpen.value = false;
    await reset$();
    props.onClose$();
  });

  const connectCloudflareInWizard$ = $(async () => {
    const accId = cfAccountIdInput.value.trim();
    const token = cfApiTokenInput.value.trim();
    if (!accId || !token) {
      error.value = "Cloudflare Account ID and API Token are required.";
      return;
    }
    connectingCf.value = true;
    error.value = "";
    notice.value = "";
    try {
      const info = await safeInvoke<{ account_name: string; zones: { id: string; name: string }[] }>(
        "validate_cloudflare_connection",
        { cfAccountId: accId, cfApiToken: token },
        null as any,
        8000
      );
      if (!info) throw new Error("Failed to validate Cloudflare credentials.");

      await safeInvoke(
        "create_connection",
        {
          data: {
            name: info.account_name ? `Cloudflare (${info.account_name})` : "Cloudflare",
            service: "cloudflare",
            access_token: token,
            extra: accId,
            provider: "cloudflare",
          },
        },
        null as any,
        3000
      );
      await loadConnections$();
      cfAccountIdInput.value = "";
      cfApiTokenInput.value = "";
      notice.value = `Connected Cloudflare (${info.zones.length} zone${info.zones.length === 1 ? "" : "s"}).`;
    } catch (e: any) {
      error.value = e?.message || String(e) || "Failed to connect Cloudflare.";
    } finally {
      connectingCf.value = false;
    }
  });

  const activateSendingDns$ = $(async () => {
    const st = hostedSetupStatus.value;
    const cfConn = connections.value.find((c: any) => c.id === selectedCfConnId.value);
    if (!st?.zone_id || !cfConn?.access_token) return;
    activatingDns.value = true;
    error.value = "";
    try {
      const res = await safeInvoke<any>(
        "inbox_activate_cf_sending_dns",
        {
          zoneId: st.zone_id,
          sendingDomain: st.sending_domain || selectedZoneName.value,
          subdomainId: st.sending_subdomain_id || null,
          cfApiToken: cfConn.access_token || "",
          replaceConflicts: replaceDnsConflicts.value,
        },
        null as any,
        12000
      );
      if (res && hostedSetupStatus.value) {
        hostedSetupStatus.value = {
          ...hostedSetupStatus.value,
          email_sending_enabled: res.email_sending_enabled,
          sending_domain: res.sending_domain,
          sending_subdomain_id: res.sending_subdomain_id,
          sending_dns_records: res.sending_dns_records,
          email_sending_note: res.notes,
          notes: res.notes,
        };
      }
    } catch (e: any) {
      error.value = e?.message || String(e) || "Failed to verify/activate DNS records.";
    } finally {
      activatingDns.value = false;
    }
  });

  const handleNext$ = $(async () => {
    error.value = "";
    notice.value = "";
    if (step.value === 1 && kind.value === "hosted") {
      const cleanSub = cfSubdomain.value.trim().replace(/^\.+|\.+$/g, "");
      const effDomain = selectedZoneName.value
        ? cleanSub
          ? `${cleanSub}.${selectedZoneName.value}`
          : selectedZoneName.value
        : "";
      if (effDomain) {
        const cleanLocal = localPart.value.trim().replace(/@.*$/, "");
        if (!cleanLocal) {
          error.value = "Enter the email prefix (e.g. hello or support).";
          return;
        }
        address.value = `${cleanLocal}@${effDomain}`;
      } else if (!address.value.trim() || !address.value.includes("@")) {
        error.value = "Select a Cloudflare domain or enter a valid email address.";
        return;
      }

      const cfConn = connections.value.find((c: any) => c.id === selectedCfConnId.value);
      if (cfConn && routingAction.value === "forward" && !routingTarget.value.trim()) {
        error.value = "Enter a destination email for 'Send to an email' (or choose Skip).";
        return;
      }
      if (cfConn && routingAction.value === "worker" && !routingTarget.value.trim()) {
        error.value = "Select or enter a Cloudflare Worker name for 'Send to a Worker'.";
        return;
      }

      if (hostedSendProvider.value === "ses" && !selectedSesConnId.value) {
        error.value = "Connect AWS SES in Settings → Connections first (or choose another outbound provider).";
        return;
      }
      if (hostedSendProvider.value === "gmail" && !selectedGmailAliasConnId.value) {
        error.value = "Select or connect a Gmail account for Gmail Send-As.";
        return;
      }

      const zoneDomain = selectedZoneName.value || (address.value.trim().split("@")[1] || "");
      hostedSetupStatus.value = null;
      if (cfConn && zoneDomain) {
        checkingHosted.value = true;
        try {
          const st = await safeInvoke<any>(
            "inbox_setup_hosted_mailbox",
            {
              domain: zoneDomain,
              cfAccountId: cfConn.extra || "",
              cfApiToken: cfConn.access_token || "",
              autoEnable: true,
              onboardSending: hostedSendProvider.value === "cf_email" && onboardCfSending.value,
              sendingSubdomain: cleanSub || null,
              routingMode: routingMode.value,
              routingAction: routingAction.value === "skip" ? null : routingAction.value,
              routingTarget: routingTarget.value.trim() || null,
              customAddress: address.value.trim(),
            },
            null as any,
            12000
          );
          if (st) hostedSetupStatus.value = st;
        } catch (e: any) {
          error.value = e?.message || String(e) || "Failed to configure Cloudflare Email Routing";
          checkingHosted.value = false;
          return;
        } finally {
          checkingHosted.value = false;
        }
      }
    }
    if (step.value === 1 && kind.value === "alias") {
      const trimmedAlias = address.value.trim().toLowerCase();
      if (!trimmedAlias || !trimmedAlias.includes("@")) {
        error.value = "Enter a valid custom alias email address (e.g. kumar@businesskit.io).";
        return;
      }
      address.value = trimmedAlias;
      if (!selectedGmailAliasConnId.value) {
        error.value = "Select or connect the target Gmail account.";
        return;
      }
      hostedSetupStatus.value = null;
      const aliasDomain = trimmedAlias.split("@")[1] || "";
      const cfConn = connections.value.find((c: any) => c.id === selectedCfConnId.value);
      const gmailConn = connections.value.find((c: any) => c.id === selectedGmailAliasConnId.value);
      const gmailEmail = (gmailConn?.email || "").trim();
      const matchedZone = cfZones.value.find(
        (z) => aliasDomain === z.name || aliasDomain.endsWith(`.${z.name}`)
      );
      if (aliasSetupCfRule.value && cfConn && matchedZone && gmailEmail) {
        checkingHosted.value = true;
        try {
          const st = await safeInvoke<any>(
            "inbox_setup_hosted_mailbox",
            {
              domain: matchedZone.name,
              cfAccountId: cfConn.extra || "",
              cfApiToken: cfConn.access_token || "",
              autoEnable: true,
              onboardSending: false,
              sendingSubdomain: null,
              routingMode: "address",
              routingAction: "forward",
              routingTarget: gmailEmail,
              customAddress: trimmedAlias,
            },
            null as any,
            12000
          );
          if (st) hostedSetupStatus.value = st;
        } catch (e: any) {
          error.value = e?.message || String(e) || "Failed to configure Cloudflare Email Routing rule.";
          checkingHosted.value = false;
          return;
        } finally {
          checkingHosted.value = false;
        }
      }
    }
    if (step.value === 1 && kind.value === "gmail_imap") {
      if (!gmailImapEmail.value.trim()) { error.value = "Gmail address is required."; return; }
      if (!gmailImapPassword.value.trim()) { error.value = "App password is required."; return; }
    }
    if (step.value === 1 && kind.value === "custom_imap") {
      if (!customEmail.value.trim() || !customEmail.value.includes("@")) {
        error.value = "Valid email address is required.";
        return;
      }
      if (!customImapHost.value.trim()) { error.value = "IMAP host is required."; return; }
      if (!customSmtpHost.value.trim()) { error.value = "SMTP host is required."; return; }
      if (!customPassword.value.trim()) { error.value = "Password or app password is required."; return; }
    }
    if (step.value === 1 && (kind.value === "gmail" || kind.value === "outlook")) {
      if (!selectedConnectionId.value) {
        error.value = `Select a ${kind.value === "gmail" ? "Gmail" : "Outlook"} account above or connect one via Composio.`;
        return;
      }
    }
    step.value = Math.min(step.value + 1, 2);
  });

  const handleBack$ = $(() => {
    error.value = "";
    notice.value = "";
    step.value = Math.max(step.value - 1, 0);
  });

  const connectComposioInWizard$ = $(async (composioConnId: string, serviceOverride?: "gmail" | "outlook") => {
    const svc = serviceOverride ?? (kind.value === "outlook" ? "outlook" : kind.value === "gmail" || kind.value === "hosted" || kind.value === "alias" ? "gmail" : null);
    if (!svc) return;
    connectingComposio.value = composioConnId;
    error.value = "";
    notice.value = "";
    try {
      const linkRes = await composioCreateLink(composioConnId, svc);
      pendingComposio.value = {
        connId: composioConnId,
        service: svc,
        connectedAccountId: linkRes.connectedAccountId ?? null,
        startedAt: Date.now(),
      };
      const { open } = await import("@tauri-apps/plugin-shell");
      await open(linkRes.redirectUrl);
      notice.value = `Opened ${svc === "gmail" ? "Gmail" : "Outlook"} sign-in in your browser. It will auto-appear here once authorized.`;
    } catch (e: any) {
      error.value = e?.message || String(e);
    } finally {
      connectingComposio.value = null;
    }
  });

  const handleSubmit$ = $(async () => {
    if (kind.value === "gmail" || kind.value === "outlook") {
      if (!selectedConnectionId.value) {
        error.value = `Select a ${kind.value === "gmail" ? "Gmail" : "Outlook"} connection first.`;
        return;
      }
      loading.value = true;
      error.value = "";
      try {
        const mb = await inboxConnectFromConnection(selectedConnectionId.value, "general");
        await reset$();
        props.onSuccess$(mb);
      } catch (e: any) {
        error.value =
          e?.message ||
          String(e) ||
          `Failed to connect ${kind.value} — verify the account in Settings → Connections.`;
      } finally {
        loading.value = false;
      }
      return;
    }
    if (kind.value === "gmail_imap") {
      loading.value = true;
      error.value = "";
      try {
        // 30s timeout for IMAP auth
        const result = await Promise.race([
          inboxConnectGmailImap(gmailImapEmail.value.trim(), gmailImapPassword.value.trim()),
          new Promise<string>((_, reject) => setTimeout(() => reject(new Error("timeout")), 30000)),
        ]) as string;
        if (!result) throw new Error("No response from server");
        await reset$();
        props.onClose$();
      } catch (e: any) {
        error.value = e?.message === "timeout"
          ? "Connection timed out — check your app password and try again."
          : "Failed to connect Gmail IMAP — verify your app password and that 2-Step Verification is enabled.";
      } finally {
        loading.value = false;
      }
      return;
    }
    if (kind.value === "custom_imap") {
      loading.value = true;
      error.value = "";
      try {
        const mb = await inboxConnectCustomImap({
          email: customEmail.value.trim(),
          displayName: customDisplayName.value.trim() || null,
          imapHost: customImapHost.value.trim(),
          imapPort: Number(customImapPort.value) || 993,
          smtpHost: customSmtpHost.value.trim(),
          smtpPort: Number(customSmtpPort.value) || 587,
          username: customUsername.value.trim() || null,
          password: customPassword.value,
        });
        await reset$();
        props.onSuccess$(mb);
      } catch (e: any) {
        error.value = e?.message || String(e) || "Failed to connect custom IMAP/SMTP mailbox.";
      } finally {
        loading.value = false;
      }
      return;
    }
    if (kind.value === "alias") {
      if (!address.value.trim() || !address.value.includes("@") || !selectedGmailAliasConnId.value) {
        error.value = "Alias email address and connected Gmail account are required.";
        return;
      }
      loading.value = true;
      error.value = "";
      const result = await safeInvoke<InboxMailbox>(
        "inbox_create_mailbox",
        {
          data: {
            kind: "gmail",
            address: address.value.trim().toLowerCase(),
            display_name: displayName.value.trim() || null,
            purpose: "general",
            send_provider: "provider",
            connection_id: selectedGmailAliasConnId.value,
            send_connection_id: selectedGmailAliasConnId.value,
          },
        },
        null as any,
        2000
      );
      loading.value = false;
      if (!result) {
        error.value = "Failed to create alias mailbox — it may already exist.";
        return;
      }
      await reset$();
      props.onSuccess$(result);
      return;
    }
    if (kind.value !== "hosted") {
      error.value = `${kind.value} provider is not yet available.`;
      return;
    }
    const cleanSubSubmit = cfSubdomain.value.trim().replace(/^\.+|\.+$/g, "");
    const effectiveDomainSubmit = selectedZoneName.value
      ? cleanSubSubmit
        ? `${cleanSubSubmit}.${selectedZoneName.value}`
        : selectedZoneName.value
      : "";
    const resolvedAddress =
      effectiveDomainSubmit && localPart.value.trim()
        ? `${localPart.value.trim().replace(/@.*$/, "")}@${effectiveDomainSubmit}`
        : address.value.trim();

    loading.value = true;
    error.value = "";

    // When both inbound (forward to Gmail) and outbound (Gmail Send-As) run
    // through Gmail, persist kind="gmail" + Gmail connection_id so sync scopes
    // to this alias address and send uses Gmail Send-As. When inbound runs
    // via Worker+R2 and outbound runs via Gmail, keep kind="hosted" and set
    // send_provider="smtp" + send_connection_id=gmail_conn_id (handled cleanly
    // by resolve_composio_override_for_smtp on the backend).
    const isFullGmailFlow =
      hostedSendProvider.value === "gmail" && routingAction.value === "forward";
    const isWorkerInboundGmailSend =
      hostedSendProvider.value === "gmail" && routingAction.value !== "forward";

    const result = await safeInvoke<InboxMailbox>(
      "inbox_create_mailbox",
      {
        data: {
          kind: isFullGmailFlow ? "gmail" : "hosted",
          address: resolvedAddress,
          display_name: displayName.value.trim() || null,
          purpose: "general",
          send_provider: isFullGmailFlow
            ? "provider"
            : isWorkerInboundGmailSend
              ? "smtp"
              : hostedSendProvider.value,
          connection_id: isFullGmailFlow
            ? selectedGmailAliasConnId.value || null
            : selectedCfConnId.value || null,
          send_connection_id:
            hostedSendProvider.value === "gmail"
              ? selectedGmailAliasConnId.value || null
              : hostedSendProvider.value === "ses"
                ? selectedSesConnId.value || null
                : selectedCfConnId.value || null,
        },
      },
      null as any,
      2000
    );

    loading.value = false;

    if (!result) {
      error.value = "Failed to create mailbox — check the address and try again.";
      return;
    }

    if (startWarmup14d.value) {
      await safeInvoke<void>(
        "inbox_set_warmup_schedule",
        { mailboxId: result.id, startCap: 5, maxCap: 30, rampPerDay: 2 },
        undefined,
        2000
      ).catch(() => { /* ignore optional warmup error */ });
    }

    startWarmup14d.value = false;
    await reset$();
    props.onSuccess$(result);
  });

  const sesConns = useComputed$(() =>
    connections.value.filter((c: any) => {
      const s = (c.service || "").toLowerCase();
      return (s === "aws_ses" || s === "ses") && c.is_active !== false;
    })
  );
  const gmailConns = useComputed$(() =>
    connections.value.filter(
      (c: any) => (c.service || "").toLowerCase() === "gmail" && c.is_active !== false
    )
  );
  const selectedGmailAliasConn = useComputed$(
    () =>
      gmailConns.value.find((c: any) => c.id === selectedGmailAliasConnId.value) ??
      gmailConns.value[0] ??
      null
  );

  const matchingConns = useComputed$(() =>
    connections.value.filter(
      (c: any) =>
        (c.service || "").toLowerCase() === kind.value && c.is_active !== false
    )
  );
  const composioConns = useComputed$(() =>
    connections.value.filter(
      (c: any) => (c.service || "").toLowerCase().includes("composio") && c.is_active !== false
    )
  );
  const cfConns = useComputed$(() =>
    connections.value.filter(
      (c: any) => (c.service || "").toLowerCase() === "cloudflare" && c.is_active !== false
    )
  );
  const selectedCfConn = useComputed$(() =>
    cfConns.value.find((c: any) => c.id === selectedCfConnId.value) ?? cfConns.value[0] ?? null
  );
  const effectiveEmailDomain = useComputed$(() => {
    if (!selectedZoneName.value) return "";
    const sub = cfSubdomain.value.trim().replace(/^\.+|\.+$/g, "");
    return sub ? `${sub}.${selectedZoneName.value}` : selectedZoneName.value;
  });
  const domainMailboxCount = useComputed$(() => {
    const dom = (effectiveEmailDomain.value || address.value.split("@")[1] || "").trim().toLowerCase();
    if (!dom) return 0;
    return existingMailboxes.value.filter(
      (m) => (m.address.split("@")[1] || "").trim().toLowerCase() === dom
    ).length;
  });
  const workerOptions = useComputed$(() => {
    const pref = deployedWorkerName.value;
    const set = new Set<string>(cfWorkers.value);
    if (pref) set.add(pref);
    return [...set].sort((a, b) => {
      if (pref && a === pref) return -1;
      if (pref && b === pref) return 1;
      const aBk = a.startsWith("businesskit-") ? 0 : 1;
      const bBk = b.startsWith("businesskit-") ? 0 : 1;
      return aBk - bBk;
    });
  });
  const selectedConn = useComputed$(
    () => matchingConns.value.find((c: any) => c.id === selectedConnectionId.value) ?? null
  );

  return (
    <SlideOver
      open={slideOpen}
      title="Connect a Mailbox"
      subtitle="Add an email account to Inbox"
      width="520px"
      onClose$={handleClose$}
    >
      <div class="wizard-stack">
        {/* Stepper */}
        <div class="stepper">
          <div class="step-pill" data-active={step.value === 0 ? "true" : "false"} data-done={step.value > 0 ? "true" : "false"}>
            <span class="step-num">{step.value > 0 ? <LuCheck style="width:0.7rem;height:0.7rem;" stroke-width="1" /> : "1"}</span>
            <span>Provider</span>
          </div>
          <div class="step-pill" data-active={step.value === 1 ? "true" : "false"} data-done={step.value > 1 ? "true" : "false"}>
            <span class="step-num">{step.value > 1 ? <LuCheck style="width:0.7rem;height:0.7rem;" stroke-width="1" /> : "2"}</span>
            <span>Account</span>
          </div>
          <div class="step-pill" data-active={step.value === 2 ? "true" : "false"} data-done="false">
            <span class="step-num">3</span>
            <span>Confirm</span>
          </div>
        </div>

        {/* Notice & Error */}
        {notice.value && <div class="notice-banner">{notice.value}</div>}
        {error.value && <div class="error-banner">{error.value}</div>}

        {/* Step 0: Choose provider */}
        {step.value === 0 && (
          <div>
            <div class="section-head">
              <span class="section-label">Choose Provider</span>
            </div>
            <div class="provider-grid">
              {PROVIDERS.map((p) => {
                const count =
                  p.kind === "gmail" || p.kind === "outlook"
                    ? connections.value.filter(
                      (c: any) =>
                        (c.service || "").toLowerCase() === p.kind && c.is_active !== false
                    ).length
                    : p.kind === "hosted"
                      ? cfConns.value.length
                      : p.kind === "alias"
                        ? gmailConns.value.length
                        : 0;
                return (
                  <button
                    key={p.kind}
                    type="button"
                    class="provider-card"
                    data-selected={kind.value === p.kind ? "true" : "false"}
                    onClick$={() => { kind.value = p.kind; }}
                  >
                    <div class="provider-top">
                      <span class="provider-icon-box">
                        {p.kind === "gmail" ? (
                          <span style="width:1.15rem;height:1.15rem;display:block;" dangerouslySetInnerHTML={GMAIL_SVG} />
                        ) : p.kind === "outlook" ? (
                          <span style="width:1.15rem;height:1.15rem;display:block;" dangerouslySetInnerHTML={OUTLOOK_SVG} />
                        ) : p.kind === "gmail_imap" ? (
                          <LuKeyRound style="width:1rem;height:1rem;" stroke-width="1" />
                        ) : p.kind === "hosted" ? (
                          <span style="width:1.15rem;height:1.15rem;display:block;" dangerouslySetInnerHTML={CF_SVG} />
                        ) : p.kind === "custom_imap" ? (
                          <LuServer style="width:1rem;height:1rem;" stroke-width="1" />
                        ) : (
                          <LuCornerUpRight style="width:1rem;height:1rem;" stroke-width="1" />
                        )}
                      </span>
                      {count > 0 && <span class="provider-count">{count} ready</span>}
                    </div>
                    <div>
                      <div class="provider-name">{p.name}</div>
                      <div class="provider-desc">{p.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 1: Hosted Domain (from Cloudflare connections + zones) */}
        {step.value === 1 && kind.value === "hosted" && (
          <div style="display:flex;flex-direction:column;gap:1rem;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
              <span class="section-label" style="margin:0;">Cloudflare Domains</span>
              <button
                type="button"
                class="link-btn"
                onClick$={async () => {
                  await loadConnections$();
                  const cur = cfConns.value.find((c: any) => c.id === selectedCfConnId.value) ?? cfConns.value[0];
                  if (cur) await loadCfZones$(cur);
                }}
              >
                <LuRefreshCw
                  style={`width:0.75rem;height:0.75rem;${loadingConns.value || loadingZones.value ? "animation:spin 1s linear infinite;" : ""}`}
                  stroke-width="1"
                />
                {loadingZones.value ? "Loading zones…" : "Refresh"}
              </button>
            </div>

            {cfConns.value.length > 0 ? (
              <>
                {cfConns.value.length > 1 && (
                  <div class="conn-list">
                    {cfConns.value.map((cc: any) => {
                      const isSel = selectedCfConnId.value === cc.id;
                      return (
                        <button
                          key={cc.id}
                          type="button"
                          class="conn-option"
                          data-selected={isSel ? "true" : "false"}
                          onClick$={() => {
                            selectedCfConnId.value = cc.id;
                            void loadCfZones$(cc);
                          }}
                        >
                          <span class="conn-radio">
                            {isSel && <LuCheck style="width:0.65rem;height:0.65rem;" stroke-width="1.5" />}
                          </span>
                          <span class="provider-icon-box" style="width:1.875rem;height:1.875rem;padding:0.3rem;">
                            <span style="width:1.05rem;height:1.05rem;display:block;" dangerouslySetInnerHTML={CF_SVG} />
                          </span>
                          <div class="conn-main">
                            <div class="conn-email">{cc.name || "Cloudflare"}</div>
                            <div class="conn-sub">{cc.extra ? `Account ${String(cc.extra).slice(0, 10)}…` : "Connected"}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {loadingZones.value && cfZones.value.length === 0 ? (
                  <div class="empty-box">Loading domains from Cloudflare…</div>
                ) : cfZones.value.length > 0 ? (
                  <>
                    <div class="field-group">
                      <label class="field-label">
                        1. Zone <span style="color:var(--error);">*</span>
                      </label>
                      <select
                        class="field-select"
                        aria-label="Select Cloudflare domain"
                        value={selectedZoneName.value}
                        onChange$={(e) => {
                          selectedZoneName.value = (e.target as HTMLSelectElement).value;
                          cfSubdomain.value = "";
                          const curConn = cfConns.value.find((c: any) => c.id === selectedCfConnId.value) ?? cfConns.value[0];
                          if (curConn && selectedZoneName.value) {
                            void loadZoneRoutingMeta$(curConn, selectedZoneName.value);
                          }
                        }}
                      >
                        <option value="" disabled>-- Select a Zone --</option>
                        {cfZones.value.map((z) => (
                          <option key={z.id} value={z.name}>
                            {z.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {selectedZoneName.value && (
                      <div class="field-group">
                        <label class="field-label">Subdomain (Optional)</label>
                        <div class="email-compose-row">
                          <input
                            class="email-local-input"
                            type="text"
                            placeholder="mail"
                            value={cfSubdomain.value}
                            onInput$={(e) => {
                              cfSubdomain.value = (e.target as HTMLInputElement).value
                                .replace(/[^a-zA-Z0-9.-]/g, "")
                                .toLowerCase();
                            }}
                          />
                          <span class="email-domain-tag" title={`.${selectedZoneName.value}`}>
                            .{selectedZoneName.value}
                          </span>
                        </div>
                        <span class="field-hint">
                          {`Leave blank to use the top level (${selectedZoneName.value}).`}
                        </span>
                      </div>
                    )}

                    <div class="field-group">
                      <label class="field-label">
                        2. Custom Email Address <span style="color:var(--error);">*</span>
                      </label>
                      {effectiveEmailDomain.value ? (
                        <>
                          <div class="email-compose-row">
                            <input
                              class="email-local-input"
                              type="text"
                              placeholder="hello"
                              value={localPart.value}
                              onInput$={(e) => {
                                localPart.value = (e.target as HTMLInputElement).value.replace(/\s+/g, "");
                              }}
                            />
                            <span class="email-domain-tag" title={`@${effectiveEmailDomain.value}`}>
                              @{effectiveEmailDomain.value}
                            </span>
                          </div>
                          <span
                            style={`font-size:0.72rem;margin-top:0.2rem;display:block;color:${domainMailboxCount.value >= 3 ? "#f59e0b" : "var(--text-secondary)"};`}
                          >
                            {domainMailboxCount.value >= 3
                              ? `SOP-01 warning: ${domainMailboxCount.value}/3 mailboxes already on ${effectiveEmailDomain.value} (use another domain to protect deliverability).`
                              : `${domainMailboxCount.value}/3 mailboxes on ${effectiveEmailDomain.value} (SOP-01 limit: max 3 per domain).`}
                          </span>
                        </>
                      ) : (
                        <input
                          class="field-input"
                          type="email"
                          placeholder="hello@yourdomain.com"
                          value={address.value}
                          onInput$={(e) => { address.value = (e.target as HTMLInputElement).value; }}
                        />
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div class="empty-box">
                      No active zones found on {cfAccountName.value || "this Cloudflare account"} yet. Add a domain in Cloudflare or enter your email manually below.
                    </div>
                    <div class="field-group">
                      <label class="field-label">
                        Email Address <span style="color:var(--error);">*</span>
                      </label>
                      <input
                        class="field-input"
                        type="email"
                        placeholder="hello@yourdomain.com"
                        value={address.value}
                        onInput$={(e) => { address.value = (e.target as HTMLInputElement).value; }}
                      />
                    </div>
                  </>
                )}

                <div class="field-group">
                  <label class="field-label">Display Name</label>
                  <input
                    class="field-input"
                    type="text"
                    placeholder="Support Inbox"
                    value={displayName.value}
                    onInput$={(e) => { displayName.value = (e.target as HTMLInputElement).value; }}
                  />
                </div>

                {/* Email Routing rule & catch-all setup */}
                <div class="cf-connect-card">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                    <span style="font-size:0.8125rem;font-weight:600;color:var(--text-primary);">
                      Email Routing Rule
                    </span>
                    {hostedSetupStatus.value && (
                      <span
                        class="conn-badge"
                        style={
                          hostedSetupStatus.value.email_routing_enabled
                            ? "color:var(--success);border-color:rgba(16,185,129,0.35);"
                            : "color:var(--text-secondary);"
                        }
                      >
                        {hostedSetupStatus.value.email_routing_enabled ? "Routing Enabled" : "Routing Disabled"}
                      </span>
                    )}
                  </div>

                  <div class="field-group">
                    <label class="field-label">Apply rule to</label>
                    <select
                      class="field-select"
                      value={routingMode.value}
                      onChange$={(e) => {
                        routingMode.value = (e.target as HTMLSelectElement).value as "address" | "catch_all";
                      }}
                    >
                      <option value="catch_all">Catch-all (every address on domain)</option>
                      <option value="address">Only this custom email address</option>
                    </select>
                  </div>

                  <div class="field-group">
                    <label class="field-label">Action on received emails</label>
                    <select
                      class="field-select"
                      value={routingAction.value}
                      onChange$={(e) => {
                        const nextAct = (e.target as HTMLSelectElement).value as "forward" | "worker" | "drop" | "skip";
                        routingAction.value = nextAct;
                        if (nextAct === "worker") {
                          routingTarget.value = pickPreferredWorker(workerOptions.value, deployedWorkerName.value);
                        } else if (nextAct === "forward") {
                          const gm = connections.value.find(
                            (c: any) =>
                              ((c.service || "").toLowerCase() === "gmail" || (c.service || "").toLowerCase() === "outlook") &&
                              c.email
                          );
                          routingTarget.value = cfDestAddrs.value[0] || gm?.email || "";
                        } else {
                          routingTarget.value = "";
                        }
                      }}
                    >
                      <option value="forward">Send to an email (forward to destination address)</option>
                      <option value="worker">Send to a Worker (route to Cloudflare Worker)</option>
                      <option value="drop">Drop (delete without routing)</option>
                      <option value="skip">Skip rule setup (only enable Email Routing)</option>
                    </select>
                  </div>

                  {routingAction.value === "forward" && (
                    <div class="field-group">
                      <label class="field-label">Destination email</label>
                      <input
                        class="field-input"
                        type="email"
                        placeholder="you@gmail.com"
                        value={routingTarget.value}
                        onInput$={(e) => { routingTarget.value = (e.target as HTMLInputElement).value; }}
                      />
                      {cfDestAddrs.value.length > 0 && (
                        <div style="display:flex;flex-wrap:wrap;gap:0.35rem;margin-top:0.2rem;">
                          {cfDestAddrs.value.map((addr) => (
                            <button
                              key={addr}
                              type="button"
                              class="conn-badge"
                              style="cursor:pointer;background:var(--surface-2);"
                              onClick$={() => { routingTarget.value = addr; }}
                            >
                              {addr}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {routingAction.value === "worker" && (
                    <div class="field-group">
                      <label class="field-label">Cloudflare Worker</label>
                      <select
                        class="field-select"
                        value={routingTarget.value}
                        onChange$={(e) => { routingTarget.value = (e.target as HTMLSelectElement).value; }}
                      >
                        {workerOptions.value.length === 0 ? (
                          <option value="" disabled>-- No Cloudflare Workers found --</option>
                        ) : (
                          <>
                            <option value="" disabled>-- Select a Worker --</option>
                            {workerOptions.value.map((w) => (
                              <option key={w} value={w}>{w}</option>
                            ))}
                          </>
                        )}
                      </select>
                    </div>
                  )}
                </div>

                {/* Outbound email sending setup (Cloudflare Email Sending or AWS SES) */}
                <div class="cf-connect-card">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                    <span style="font-size:0.8125rem;font-weight:600;color:var(--text-primary);">
                      Outbound Email Sending
                    </span>
                    {hostedSendProvider.value === "cf_email" && hostedSetupStatus.value && (
                      <span
                        class="conn-badge"
                        style={
                          hostedSetupStatus.value.email_sending_enabled
                            ? "color:var(--success);border-color:rgba(16,185,129,0.35);"
                            : "color:var(--text-secondary);"
                        }
                      >
                        {hostedSetupStatus.value.email_sending_enabled ? "Sending Onboarded" : "Not Onboarded"}
                      </span>
                    )}
                  </div>

                  <div class="field-group">
                    <label class="field-label">Send emails via</label>
                    <select
                      class="field-select"
                      value={hostedSendProvider.value}
                      onChange$={(e) => {
                        const nextProv = (e.target as HTMLSelectElement).value as "cf_email" | "ses" | "gmail";
                        hostedSendProvider.value = nextProv;
                        if (nextProv === "gmail" && routingAction.value === "forward") {
                          const gmEmail = selectedGmailAliasConn.value?.email;
                          if (gmEmail && !routingTarget.value.trim()) {
                            routingTarget.value = gmEmail;
                          }
                        }
                      }}
                    >
                      <option value="cf_email">Cloudflare Email Sending (DKIM / SPF / DMARC)</option>
                      <option value="ses">AWS SES (from Settings → Connections)</option>
                      <option value="gmail">Gmail Send-As (Connected Gmail — Free)</option>
                    </select>
                  </div>

                  {hostedSendProvider.value === "cf_email" ? (
                    <>
                      <label style="display:flex;align-items:flex-start;gap:0.5rem;font-size:0.78rem;color:var(--text-primary);cursor:pointer;">
                        <input
                          type="checkbox"
                          checked={onboardCfSending.value}
                          onChange$={(e) => {
                            onboardCfSending.value = (e.target as HTMLInputElement).checked;
                          }}
                          style="margin-top:0.15rem;"
                        />
                        <span>Auto-add DNS records &amp; onboard Cloudflare Email Sending on Next</span>
                      </label>
                      <div style="background:var(--surface-3); padding:0.75rem; border-radius:0.5rem; font-size:0.8rem; color:var(--text-secondary); display:flex; align-items:flex-start; gap:0.5rem; border:1px solid var(--border); line-height:1.45;">
                        <LuInfo style="width:1rem;height:1rem;color:var(--accent);flex-shrink:0;margin-top:0.1rem;" />
                        <div>
                          <strong>Workers Paid Required</strong>: Send emails to external recipients via Cloudflare Email Sending (free plans can send only to verified destination addresses).
                          {selectedCfConn.value?.extra && (
                            <>
                              {" "}
                              <a
                                href={`https://dash.cloudflare.com/${selectedCfConn.value.extra}/email-service/sending/onboarding`}
                                target="_blank"
                                rel="noopener noreferrer"
                                style="color:var(--accent);font-weight:600;text-decoration:none;"
                              >
                                Cloudflare Dashboard ↗
                              </a>
                            </>
                          )}
                        </div>
                      </div>
                    </>
                  ) : hostedSendProvider.value === "gmail" ? (
                    <div class="field-group" style="gap:0.65rem;">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                        <label class="field-label">Gmail Account (Send-As)</label>
                        <button type="button" class="link-btn" onClick$={loadConnections$}>
                          <LuRefreshCw style="width:0.7rem;height:0.7rem;" stroke-width="1" />
                          Refresh
                        </button>
                      </div>
                      {gmailConns.value.length > 0 ? (
                        <select
                          class="field-select"
                          value={selectedGmailAliasConnId.value}
                          onChange$={(e) => {
                            const id = (e.target as HTMLSelectElement).value;
                            selectedGmailAliasConnId.value = id;
                            const chosen = gmailConns.value.find((c: any) => c.id === id);
                            if (routingAction.value === "forward" && chosen?.email) {
                              routingTarget.value = chosen.email;
                            }
                          }}
                        >
                          {gmailConns.value.map((c: any) => (
                            <option key={c.id} value={c.id}>
                              {`${c.email || c.name || "Gmail"}${c.is_primary ? " (Primary)" : ""}`}
                            </option>
                          ))}
                        </select>
                      ) : composioConns.value.length > 0 ? (
                        <button
                          type="button"
                          class="composio-btn"
                          disabled={connectingComposio.value !== null}
                          onClick$={() => void connectComposioInWizard$(composioConns.value[0].id, "gmail")}
                        >
                          <span style="width:0.95rem;height:0.95rem;display:block;" dangerouslySetInnerHTML={COMPOSIO_SVG} />
                          {connectingComposio.value ? "Opening Gmail sign-in…" : "Connect Gmail via Composio"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          class="btn btn-ghost"
                          onClick$={() => nav("/dashboard/settings/connections/")}
                        >
                          Connect Gmail in Settings → Connections ↗
                        </button>
                      )}
                      <div style="background:var(--surface-3); padding:0.75rem; border-radius:0.5rem; font-size:0.8rem; color:var(--text-secondary); display:flex; align-items:flex-start; gap:0.5rem; border:1px solid var(--border); line-height:1.45;">
                        <LuInfo style="width:1rem;height:1rem;color:var(--accent);flex-shrink:0;margin-top:0.1rem;" />
                        <div>
                          <strong>Gmail Send-As Required</strong>: Add{" "}
                          <code>
                            {effectiveEmailDomain.value && localPart.value.trim()
                              ? `${localPart.value.trim().replace(/@.*$/, "")}@${effectiveEmailDomain.value}`
                              : address.value.trim() || "this address"}
                          </code>{" "}
                          under Gmail → Settings → Accounts → <strong>Send mail as</strong> (<code>smtp.gmail.com:587</code>).{" "}
                          {routingAction.value === "forward"
                            ? "Inbox syncs only messages for this address from Gmail — not the rest of your Gmail inbox."
                            : "Inbound messages are caught by your Worker; replies go out via Gmail Send-As."}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div class="field-group">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                        <label class="field-label">AWS SES Connection</label>
                        <button type="button" class="link-btn" onClick$={loadConnections$}>
                          <LuRefreshCw style="width:0.7rem;height:0.7rem;" stroke-width="1" />
                          Refresh
                        </button>
                      </div>
                      {sesConns.value.length > 0 ? (
                        <select
                          class="field-select"
                          value={selectedSesConnId.value}
                          onChange$={(e) => { selectedSesConnId.value = (e.target as HTMLSelectElement).value; }}
                        >
                          {sesConns.value.map((c: any) => (
                            <option key={c.id} value={c.id}>
                              {`${c.name}${c.url ? ` (${c.url})` : ""}${c.email ? ` — ${c.email}` : ""}`}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div style="background:var(--surface-3); padding:0.75rem; border-radius:0.5rem; font-size:0.8rem; color:var(--text-secondary); display:flex; align-items:flex-start; gap:0.5rem; border:1px solid var(--border); line-height:1.45;">
                          <LuInfo style="width:1rem;height:1rem;color:var(--accent);flex-shrink:0;margin-top:0.1rem;" />
                          <div>
                            <strong>AWS SES Not Connected</strong>: Connect AWS SES (Access Key ID, Secret Key, Region) before sending outbound mail.{" "}
                            <button
                              type="button"
                              onClick$={() => nav("/dashboard/settings/connections/")}
                              style="background:none;border:none;padding:0;color:var(--accent);font-weight:600;cursor:pointer;"
                            >
                              Connect in Settings → Connections ↗
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <div class="cf-connect-card">
                  <div style="display:flex;align-items:center;gap:0.5rem;">
                    <span class="provider-icon-box" style="width:1.75rem;height:1.75rem;padding:0.25rem;">
                      <span style="width:1rem;height:1rem;display:block;" dangerouslySetInnerHTML={CF_SVG} />
                    </span>
                    <div>
                      <div style="font-size:0.8125rem;font-weight:600;color:var(--text-primary);">
                        Connect Cloudflare
                      </div>
                      <div style="font-size:0.72rem;color:var(--text-secondary);">
                        Select domains from your Cloudflare zones, just like Deploy.
                      </div>
                    </div>
                  </div>
                  <div class="field-group">
                    <label class="field-label">Account ID</label>
                    <input
                      class="field-input"
                      type="text"
                      placeholder="023e105f4ecef8ad9ca31a8372d0c353"
                      value={cfAccountIdInput.value}
                      onInput$={(e) => { cfAccountIdInput.value = (e.target as HTMLInputElement).value; }}
                    />
                  </div>
                  <div class="field-group">
                    <label class="field-label">API Token</label>
                    <input
                      class="field-input"
                      type="password"
                      placeholder="••••••••••••••••••••••••"
                      value={cfApiTokenInput.value}
                      onInput$={(e) => { cfApiTokenInput.value = (e.target as HTMLInputElement).value; }}
                    />
                  </div>
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                    <button
                      type="button"
                      class="btn btn-primary"
                      disabled={connectingCf.value}
                      onClick$={connectCloudflareInWizard$}
                    >
                      {connectingCf.value ? "Connecting…" : "Connect Cloudflare"}
                    </button>
                    <button
                      type="button"
                      class="link-btn"
                      onClick$={() => nav("/dashboard/deploy/")}
                    >
                      Open Deploy →
                    </button>
                  </div>
                </div>

                <div class="field-group">
                  <label class="field-label">
                    Or enter email manually <span style="color:var(--error);">*</span>
                  </label>
                  <input
                    class="field-input"
                    type="email"
                    placeholder="hello@yourdomain.com"
                    value={address.value}
                    onInput$={(e) => { address.value = (e.target as HTMLInputElement).value; }}
                  />
                </div>
                <div class="field-group">
                  <label class="field-label">Display Name</label>
                  <input
                    class="field-input"
                    type="text"
                    placeholder="Support Inbox"
                    value={displayName.value}
                    onInput$={(e) => { displayName.value = (e.target as HTMLInputElement).value; }}
                  />
                </div>
              </>
            )}
          </div>
        )}

        {/* Step 1: Gmail / Outlook from connections table + Composio */}
        {step.value === 1 && (kind.value === "gmail" || kind.value === "outlook") && (
          <>
            <div>
              <div style="display:flex;justify-content:flex-end;margin-bottom:0.5rem;">
                <button
                  type="button"
                  class="link-btn"
                  onClick$={loadConnections$}
                >
                  <LuRefreshCw style={`width:0.75rem;height:0.75rem;${loadingConns.value ? "animation:spin 1s linear infinite;" : ""}`} stroke-width="1" />
                  {loadingConns.value ? "Refreshing…" : "Refresh"}
                </button>
              </div>

              {loadingConns.value && matchingConns.value.length === 0 ? (
                <div class="empty-box">Loading connections…</div>
              ) : matchingConns.value.length > 0 ? (
                <div class="conn-list">
                  {matchingConns.value.map((c: any) => {
                    const parentConn = c.parent_id
                      ? connections.value.find((p: any) => p.id === c.parent_id)
                      : null;
                    const isSelected = selectedConnectionId.value === c.id;
                    const isComposio = (c.provider || "").toLowerCase() === "composio";
                    return (
                      <button
                        key={c.id}
                        type="button"
                        class="conn-option"
                        data-selected={isSelected ? "true" : "false"}
                        onClick$={() => {
                          selectedConnectionId.value = c.id;
                        }}
                      >
                        <span class="conn-radio">
                          {isSelected && <LuCheck style="width:0.65rem;height:0.65rem;" stroke-width="1.5" />}
                        </span>
                        <span class="provider-icon-box" style="width:1.875rem;height:1.875rem;padding:0.3rem;">
                          <span
                            style="width:1.05rem;height:1.05rem;display:block;"
                            dangerouslySetInnerHTML={kind.value === "gmail" ? GMAIL_SVG : OUTLOOK_SVG}
                          />
                        </span>
                        <div class="conn-main">
                          <div class="conn-email">{c.email || c.label || c.name}</div>
                          <div class="conn-sub">{c.name}</div>
                        </div>
                        <div class="conn-badges">
                          {isComposio && (
                            <span class="conn-badge">
                              <span style="width:0.7rem;height:0.7rem;display:inline-flex;" dangerouslySetInnerHTML={COMPOSIO_SVG} />
                              {parentConn ? parentConn.name : "Composio"}
                            </span>
                          )}
                          {c.is_primary && (
                            <span class="conn-badge conn-badge-primary">Primary</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div class="empty-box">
                  No {kind.value === "gmail" ? "Gmail" : "Outlook"} accounts found in Settings → Connections yet.
                </div>
              )}
            </div>

            {composioConns.value.length > 0 ? (
              <div style="display:flex;flex-direction:column;gap:0.5rem;">
                {composioConns.value.map((cc: any) => (
                  <button
                    key={cc.id}
                    type="button"
                    class="composio-btn"
                    disabled={connectingComposio.value === cc.id}
                    onClick$={() => connectComposioInWizard$(cc.id)}
                  >
                    <span style="width:0.95rem;height:0.95rem;display:inline-flex;flex-shrink:0;" dangerouslySetInnerHTML={COMPOSIO_SVG} />
                    {connectingComposio.value === cc.id
                      ? "Opening browser…"
                      : `Connect ${kind.value === "gmail" ? "Gmail" : "Outlook"} via ${cc.name || "Composio"}`}
                  </button>
                ))}
              </div>
            ) : (
              <div style="text-align:center;">
                <button
                  type="button"
                  class="link-btn"
                  onClick$={() => nav("/dashboard/settings/connections/")}
                >
                  + Add Composio API Key in Settings → Connections
                </button>
              </div>
            )}
          </>
        )}

        {/* Step 1: Gmail IMAP / Alias */}
        {step.value === 1 && kind.value === "gmail_imap" && (
          <div style="display:flex;flex-direction:column;gap:1rem;">
            <div class="field-group">
              <label class="field-label">
                Gmail Address <span style="color:var(--error);">*</span>
              </label>
              <input
                class="field-input"
                type="email"
                placeholder="you@gmail.com"
                value={gmailImapEmail.value}
                onInput$={(e) => { gmailImapEmail.value = (e.target as HTMLInputElement).value; }}
              />
            </div>
            <div class="field-group">
              <label class="field-label" style="display:flex;justify-content:space-between;align-items:center;">
                <span>
                  App Password <span style="color:var(--error);">*</span>
                </span>
                <a
                  href="https://myaccount.google.com/apppasswords"
                  target="_blank"
                  rel="noreferrer"
                  class="link-btn"
                >
                  Get App Password →
                </a>
              </label>
              <input
                class="field-input"
                type="password"
                placeholder="xxxx xxxx xxxx xxxx"
                value={gmailImapPassword.value}
                onInput$={(e) => { gmailImapPassword.value = (e.target as HTMLInputElement).value; }}
              />
              <span style="font-size:0.75rem;color:var(--text-secondary);">
                2-Step Verification must be enabled on your Google account.
              </span>
            </div>
          </div>
        )}

        {step.value === 1 && kind.value === "custom_imap" && (
          <div style="display:flex;flex-direction:column;gap:0.875rem;">
            <div style="display:flex;flex-wrap:wrap;gap:0.375rem;">
              {CUSTOM_IMAP_PRESETS.map((pr) => (
                <button
                  key={pr.label}
                  type="button"
                  class="conn-badge"
                  style="cursor:pointer;background:var(--field-fill);"
                  onClick$={() => {
                    customImapHost.value = pr.imap;
                    customImapPort.value = String(pr.imapPort);
                    customSmtpHost.value = pr.smtp;
                    customSmtpPort.value = String(pr.smtpPort);
                  }}
                >
                  {pr.label}
                </button>
              ))}
            </div>

            <div class="field-group">
              <label class="field-label">
                Email Address <span style="color:var(--error);">*</span>
              </label>
              <input
                class="field-input"
                type="email"
                placeholder="you@yourdomain.com"
                value={customEmail.value}
                onInput$={(e) => { customEmail.value = (e.target as HTMLInputElement).value; }}
              />
            </div>

            <div class="field-group">
              <label class="field-label">Display Name</label>
              <input
                class="field-input"
                type="text"
                placeholder="Support Team"
                value={customDisplayName.value}
                onInput$={(e) => { customDisplayName.value = (e.target as HTMLInputElement).value; }}
              />
            </div>

            <div style="display:grid;grid-template-columns:1fr 5.5rem;gap:0.5rem;">
              <div class="field-group">
                <label class="field-label">
                  IMAP Host (TLS) <span style="color:var(--error);">*</span>
                </label>
                <input
                  class="field-input"
                  type="text"
                  placeholder="imap.yourdomain.com"
                  value={customImapHost.value}
                  onInput$={(e) => { customImapHost.value = (e.target as HTMLInputElement).value; }}
                />
              </div>
              <div class="field-group">
                <label class="field-label">Port</label>
                <input
                  class="field-input"
                  type="number"
                  value={customImapPort.value}
                  onInput$={(e) => { customImapPort.value = (e.target as HTMLInputElement).value; }}
                />
              </div>
            </div>

            <div style="display:grid;grid-template-columns:1fr 5.5rem;gap:0.5rem;">
              <div class="field-group">
                <label class="field-label">
                  SMTP Host <span style="color:var(--error);">*</span>
                </label>
                <input
                  class="field-input"
                  type="text"
                  placeholder="smtp.yourdomain.com"
                  value={customSmtpHost.value}
                  onInput$={(e) => { customSmtpHost.value = (e.target as HTMLInputElement).value; }}
                />
              </div>
              <div class="field-group">
                <label class="field-label">Port</label>
                <input
                  class="field-input"
                  type="number"
                  value={customSmtpPort.value}
                  onInput$={(e) => { customSmtpPort.value = (e.target as HTMLInputElement).value; }}
                />
              </div>
            </div>

            <div class="field-group">
              <label class="field-label">Username (optional, defaults to email)</label>
              <input
                class="field-input"
                type="text"
                placeholder={customEmail.value || "you@yourdomain.com"}
                value={customUsername.value}
                onInput$={(e) => { customUsername.value = (e.target as HTMLInputElement).value; }}
              />
            </div>

            <div class="field-group">
              <label class="field-label">
                Password / App Password <span style="color:var(--error);">*</span>
              </label>
              <input
                class="field-input"
                type="password"
                placeholder="••••••••••••"
                value={customPassword.value}
                onInput$={(e) => { customPassword.value = (e.target as HTMLInputElement).value; }}
              />
            </div>
          </div>
        )}

        {step.value === 1 && kind.value === "alias" && (
          <div style="display:flex;flex-direction:column;gap:0.875rem;">
            <div class="field-group">
              <label class="field-label">
                Custom Domain Email Address <span style="color:var(--error);">*</span>
              </label>
              <input
                class="field-input"
                type="email"
                placeholder="kumar@businesskit.io"
                value={address.value}
                onInput$={(e) => { address.value = (e.target as HTMLInputElement).value; }}
              />
            </div>

            <div class="field-group">
              <label class="field-label">Display Name</label>
              <input
                class="field-input"
                type="text"
                placeholder="Kumar"
                value={displayName.value}
                onInput$={(e) => { displayName.value = (e.target as HTMLInputElement).value; }}
              />
            </div>

            <div class="cf-connect-card">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                <span style="font-size:0.8125rem;font-weight:600;color:var(--text-primary);">
                  Gmail Account (Inbound + Send-As)
                </span>
                <button type="button" class="link-btn" onClick$={loadConnections$}>
                  <LuRefreshCw style="width:0.7rem;height:0.7rem;" stroke-width="1" />
                  Refresh
                </button>
              </div>

              {gmailConns.value.length > 0 ? (
                <div class="field-group">
                  <label class="field-label">
                    Target Gmail Account <span style="color:var(--error);">*</span>
                  </label>
                  <select
                    class="field-select"
                    value={selectedGmailAliasConnId.value}
                    onChange$={(e) => { selectedGmailAliasConnId.value = (e.target as HTMLSelectElement).value; }}
                  >
                    {gmailConns.value.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {`${c.email || c.name || "Gmail"}${c.is_primary ? " (Primary)" : ""}`}
                      </option>
                    ))}
                  </select>
                </div>
              ) : composioConns.value.length > 0 ? (
                <button
                  type="button"
                  class="composio-btn"
                  disabled={connectingComposio.value !== null}
                  onClick$={() => void connectComposioInWizard$(composioConns.value[0].id, "gmail")}
                >
                  <span style="width:0.95rem;height:0.95rem;display:block;" dangerouslySetInnerHTML={COMPOSIO_SVG} />
                  {connectingComposio.value ? "Opening Gmail sign-in…" : "Connect Gmail via Composio"}
                </button>
              ) : (
                <button
                  type="button"
                  class="btn btn-ghost"
                  onClick$={() => nav("/dashboard/settings/connections/")}
                >
                  Connect Gmail in Settings → Connections ↗
                </button>
              )}

              {(() => {
                const aliasDom = (address.value.trim().split("@")[1] || "").toLowerCase();
                const hasZone = aliasDom && cfZones.value.some((z) => aliasDom === z.name || aliasDom.endsWith(`.${z.name}`));
                return hasZone ? (
                  <label style="display:flex;align-items:flex-start;gap:0.5rem;font-size:0.78rem;color:var(--text-primary);cursor:pointer;">
                    <input
                      type="checkbox"
                      checked={aliasSetupCfRule.value}
                      onChange$={(e) => { aliasSetupCfRule.value = (e.target as HTMLInputElement).checked; }}
                      style="margin-top:0.15rem;"
                    />
                    <span>
                      {`Auto-create Cloudflare Email Routing rule (${address.value.trim() || "alias"} → ${selectedGmailAliasConn.value?.email || "Gmail"})`}
                    </span>
                  </label>
                ) : null;
              })()}

              <div style="background:var(--surface-3); padding:0.75rem; border-radius:0.5rem; font-size:0.8rem; color:var(--text-secondary); display:flex; align-items:flex-start; gap:0.5rem; border:1px solid var(--border); line-height:1.45;">
                <LuInfo style="width:1rem;height:1rem;color:var(--accent);flex-shrink:0;margin-top:0.1rem;" />
                <div>
                  <strong>How Gmail Alias works</strong>: Forward incoming mail to{" "}
                  <code>{selectedGmailAliasConn.value?.email || "your Gmail"}</code> and add{" "}
                  <code>{address.value.trim() || "your alias"}</code> in Gmail → Settings → Accounts →{" "}
                  <strong>Send mail as</strong>. BusinessKit syncs <strong>only</strong> messages for{" "}
                  <code>{address.value.trim() || "this alias"}</code>, not unrelated Gmail mail.
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Confirm */}
        {step.value === 2 && (
          <div>
            <div class="section-head">
              <span class="section-label">Review &amp; Confirm</span>
            </div>
            {kind.value === "hosted" ? (
              <div style="display:flex;flex-direction:column;gap:0.75rem;">
                <div class="summary-card">
                  <div class="summary-row">
                    <span class="summary-k">Provider</span>
                    <span class="summary-v">Cloudflare Emails</span>
                  </div>
                  <div class="summary-row">
                    <span class="summary-k">Address</span>
                    <span class="summary-v">{address.value}</span>
                  </div>
                  {displayName.value && (
                    <div class="summary-row">
                      <span class="summary-k">Display Name</span>
                      <span class="summary-v">{displayName.value}</span>
                    </div>
                  )}
                  <div class="summary-row">
                    <span class="summary-k">Outbound Sending</span>
                    <span class="summary-v">
                      {hostedSendProvider.value === "ses"
                        ? "AWS SES"
                        : hostedSendProvider.value === "gmail"
                          ? `Gmail Send-As (${selectedGmailAliasConn.value?.email || "Gmail"})`
                          : "Cloudflare Email Sending"}
                    </span>
                  </div>
                  {hostedSendProvider.value === "gmail" && routingAction.value === "forward" && (
                    <div class="summary-row">
                      <span class="summary-k">Inbound Sync Scope</span>
                      <span class="summary-v">{`Only ${address.value} (filtered from Gmail)`}</span>
                    </div>
                  )}
                  {hostedSetupStatus.value && (
                    <>
                      <div class="summary-row">
                        <span class="summary-k">Email Routing</span>
                        <span class="summary-v">
                          {hostedSetupStatus.value.email_routing_enabled ? "Enabled" : "Disabled"}
                        </span>
                      </div>
                      <div class="summary-row">
                        <span class="summary-k">Email Sending</span>
                        <span class="summary-v">
                          {hostedSetupStatus.value.email_sending_enabled ? "Onboarded" : "Not onboarded"}
                        </span>
                      </div>
                      <div class="summary-row">
                        <span class="summary-k">Catch-All Rule</span>
                        <span class="summary-v">
                          {hostedSetupStatus.value.catch_all_configured
                            ? `Enabled (${hostedSetupStatus.value.catch_all_action || "active"})`
                            : "Disabled"}
                        </span>
                      </div>
                    </>
                  )}
                </div>
                {hostedSendProvider.value === "cf_email" &&
                  hostedSetupStatus.value?.sending_dns_records &&
                  hostedSetupStatus.value.sending_dns_records.length > 0 && (
                  <div class="cf-connect-card">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                      <div>
                        <div style="font-size:0.8125rem;font-weight:600;color:var(--text-primary);">
                          Verify DNS records ({hostedSetupStatus.value.sending_domain || effectiveEmailDomain.value})
                        </div>
                        <div style="font-size:0.72rem;color:var(--text-secondary);">
                          Review records added to your Cloudflare zone. Conflicting records can be removed in place.
                        </div>
                      </div>
                      <span
                        class="conn-badge"
                        style={
                          hostedSetupStatus.value.email_sending_enabled
                            ? "color:var(--success);border-color:rgba(16,185,129,0.35);"
                            : "color:var(--text-secondary);"
                        }
                      >
                        {hostedSetupStatus.value.email_sending_enabled ? "Verified" : "Pending"}
                      </span>
                    </div>

                    <div style="display:flex;flex-direction:column;gap:0.45rem;max-height:13.5rem;overflow-y:auto;">
                      {hostedSetupStatus.value.sending_dns_records.map((rec, idx) => (
                        <div
                          key={`${rec.record_type}_${rec.name}_${idx}`}
                          style="padding:0.5rem 0.65rem;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--surface-2);font-size:0.75rem;display:flex;flex-direction:column;gap:0.2rem;"
                        >
                          <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                            <span style="font-weight:700;color:var(--text-primary);font-family:var(--font-mono);">
                              {rec.record_type}
                              {rec.priority !== null && rec.priority !== undefined ? ` · Priority ${rec.priority}` : ""}
                            </span>
                            <span
                              style={
                                rec.exists_in_dns
                                  ? "font-size:0.68rem;font-weight:600;color:var(--success);"
                                  : rec.conflict_id
                                    ? "font-size:0.68rem;font-weight:600;color:#f59e0b;"
                                    : "font-size:0.68rem;font-weight:600;color:var(--text-secondary);"
                              }
                            >
                              {rec.exists_in_dns
                                ? "Verified"
                                : rec.conflict_id
                                  ? "Conflict detected"
                                  : "Needs DNS"}
                            </span>
                          </div>
                          <div style="color:var(--text-secondary);font-family:var(--font-mono);word-break:break-all;">
                            Hostname: <span style="color:var(--text-primary);">{rec.name}</span>
                          </div>
                          <div style="color:var(--text-secondary);font-family:var(--font-mono);word-break:break-all;">
                            Value: <span style="color:var(--text-primary);">{rec.content}</span>
                          </div>
                          {rec.conflict_content && (
                            <div style="color:#f59e0b;font-size:0.69rem;word-break:break-all;">
                              Existing conflict: {rec.conflict_content}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <label style="display:flex;align-items:center;gap:0.45rem;font-size:0.74rem;color:var(--text-secondary);cursor:pointer;">
                      <input
                        type="checkbox"
                        checked={replaceDnsConflicts.value}
                        onChange$={(e) => {
                          replaceDnsConflicts.value = (e.target as HTMLInputElement).checked;
                        }}
                      />
                      <span>Remove conflicting DNS records in place</span>
                    </label>

                    <div style="display:flex;align-items:center;gap:0.5rem;">
                      <button
                        type="button"
                        class="btn btn-primary"
                        style="height:1.9rem;font-size:0.75rem;"
                        disabled={activatingDns.value}
                        onClick$={activateSendingDns$}
                      >
                        {activatingDns.value
                          ? "Verifying & Activating…"
                          : hostedSetupStatus.value.email_sending_enabled
                            ? "Re-verify DNS Records"
                            : "Activate & Verify DNS"}
                      </button>
                    </div>
                  </div>
                )}

                <label style="display:flex;align-items:flex-start;gap:0.5rem;padding:0.6rem 0.75rem;border:1px solid var(--border);border-radius:0.5rem;background:var(--surface-2);font-size:0.76rem;color:var(--text-primary);cursor:pointer;">
                  <input
                    type="checkbox"
                    checked={startWarmup14d.value}
                    onChange$={(e) => {
                      startWarmup14d.value = (e.target as HTMLInputElement).checked;
                    }}
                    style="margin-top:0.15rem;"
                  />
                  <span>
                    Start with <strong>14-day warmup ramp</strong> (SOP-01: 5 → 30/day, +2/day) instead of full cap immediately
                  </span>
                </label>

                {hostedSetupStatus.value?.notes && (
                  <div class="empty-box" style="text-align:left;">
                    {hostedSetupStatus.value.notes}
                  </div>
                )}
              </div>
            ) : kind.value === "gmail" || kind.value === "outlook" ? (
              selectedConn.value ? (
                <div class="summary-card">
                  <div class="summary-row">
                    <span class="summary-k">Provider</span>
                    <span class="summary-v">{kind.value === "gmail" ? "Gmail" : "Outlook"}</span>
                  </div>
                  <div class="summary-row">
                    <span class="summary-k">Account</span>
                    <span class="summary-v">{selectedConn.value.email || selectedConn.value.name}</span>
                  </div>
                  <div class="summary-row">
                    <span class="summary-k">Connection Source</span>
                    <span class="summary-v">
                      {(selectedConn.value.provider || "").toLowerCase() === "composio"
                        ? "Composio Platform"
                        : "Saved Connection"}
                    </span>
                  </div>
                  <div class="summary-row">
                    <span class="summary-k">Default Agent Mode</span>
                    <span class="summary-v">Draft (human approval)</span>
                  </div>
                </div>
              ) : (
                <div class="empty-box">
                  Select a {kind.value === "gmail" ? "Gmail" : "Outlook"} connection to proceed.
                </div>
              )
            ) : kind.value === "gmail_imap" ? (
              <div class="summary-card">
                <div class="summary-row">
                  <span class="summary-k">Provider</span>
                  <span class="summary-v">Gmail IMAP / SMTP</span>
                </div>
                <div class="summary-row">
                  <span class="summary-k">Address</span>
                  <span class="summary-v">{gmailImapEmail.value}</span>
                </div>
              </div>
            ) : kind.value === "custom_imap" ? (
              <div class="summary-card">
                <div class="summary-row">
                  <span class="summary-k">Provider</span>
                  <span class="summary-v">Custom IMAP / SMTP</span>
                </div>
                <div class="summary-row">
                  <span class="summary-k">Address</span>
                  <span class="summary-v">{customEmail.value}</span>
                </div>
                <div class="summary-row">
                  <span class="summary-k">IMAP Server</span>
                  <span class="summary-v">{`${customImapHost.value}:${customImapPort.value || "993"}`}</span>
                </div>
                <div class="summary-row">
                  <span class="summary-k">SMTP Server</span>
                  <span class="summary-v">{`${customSmtpHost.value}:${customSmtpPort.value || "587"}`}</span>
                </div>
              </div>
            ) : kind.value === "alias" ? (
              <div style="display:flex;flex-direction:column;gap:0.75rem;">
                <div class="summary-card">
                  <div class="summary-row">
                    <span class="summary-k">Provider</span>
                    <span class="summary-v">Gmail Send-As Alias</span>
                  </div>
                  <div class="summary-row">
                    <span class="summary-k">Alias Address</span>
                    <span class="summary-v">{address.value}</span>
                  </div>
                  {displayName.value && (
                    <div class="summary-row">
                      <span class="summary-k">Display Name</span>
                      <span class="summary-v">{displayName.value}</span>
                    </div>
                  )}
                  <div class="summary-row">
                    <span class="summary-k">Gmail Account</span>
                    <span class="summary-v">{selectedGmailAliasConn.value?.email || selectedGmailAliasConn.value?.name || "Gmail"}</span>
                  </div>
                  <div class="summary-row">
                    <span class="summary-k">Inbound Sync Scope</span>
                    <span class="summary-v">{`Only ${address.value} (filtered from Gmail)`}</span>
                  </div>
                </div>
                {hostedSetupStatus.value?.notes && (
                  <div class="empty-box" style="text-align:left;">
                    {hostedSetupStatus.value.notes}
                  </div>
                )}
              </div>
            ) : (
              <div class="empty-box">
                Select Gmail, Outlook, Cloudflare Emails, or Alias to proceed.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Pinned Footer inside SlideOver footer slot */}
      <div q:slot="footer" class="wizard-footer">
        <button type="button" class="btn btn-ghost" onClick$={step.value === 0 ? handleClose$ : handleBack$}>
          {step.value === 0 ? "Cancel" : (
            <>
              <LuArrowLeft style="width:0.875rem;height:0.875rem;" stroke-width="1" />
              Back
            </>
          )}
        </button>
        {step.value < 2 ? (
          <button
            type="button"
            class="btn btn-primary"
            onClick$={handleNext$}
            disabled={
              checkingHosted.value ||
              (step.value === 1 &&
                kind.value !== "hosted" &&
                kind.value !== "gmail" &&
                kind.value !== "outlook" &&
                kind.value !== "gmail_imap" &&
                kind.value !== "custom_imap" &&
                kind.value !== "alias")
            }
          >
            {checkingHosted.value ? (
              <>
                <LuLoader style="width:0.875rem;height:0.875rem;animation:spin 1s linear infinite;" stroke-width="1" />
                Enabling Email Routing…
              </>
            ) : (
              <>
                Next
                <LuArrowRight style="width:0.875rem;height:0.875rem;" stroke-width="1" />
              </>
            )}
          </button>
        ) : (
          <button
            type="button"
            class="btn btn-primary"
            onClick$={handleSubmit$}
            disabled={
              loading.value ||
              ((kind.value === "gmail" || kind.value === "outlook") && !selectedConn.value) ||
              (kind.value !== "hosted" &&
                kind.value !== "gmail" &&
                kind.value !== "outlook" &&
                kind.value !== "gmail_imap" &&
                kind.value !== "custom_imap" &&
                kind.value !== "alias")
            }
          >
            {loading.value ? (
              <>
                <LuLoader style="width:0.875rem;height:0.875rem;animation:spin 1s linear infinite;" stroke-width="1" />
                {selectedConn.value ? "Adding Mailbox…" : "Creating…"}
              </>
            ) : selectedConn.value ? (
              "Add Mailbox"
            ) : (
              "Create Mailbox"
            )}
          </button>
        )}
      </div>
    </SlideOver>
  );
});

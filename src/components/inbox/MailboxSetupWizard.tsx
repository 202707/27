// src/components/inbox/MailboxSetupWizard.tsx
//
// WHAT: Multi-step SlideOver wizard to connect a new mailbox.
//       Step 0 — choose provider kind (Gmail / Outlook / Hosted / Alias)
//       Step 1 — provider-specific credentials form
//       Step 2 — confirm & submit
//
// HOW:  Pure Qwik — useSignal for form fields and step index.
//       Hosted shows address + display name fields (IPC wired).
//       Gmail / Outlook / Alias show "coming soon".
//       CSS-only hover/focus states. Mobile-first layout.
//
// RULES: No server$, no routeLoader$. safeInvoke 1500ms on all IPC calls.
//        Calls onSuccess$ with created InboxMailbox on completion.
//        Calls onClose$ on cancel.

import {
  component$,
  useSignal,
  useStylesScoped$,
  type PropFunction,
  $,
} from "@builder.io/qwik";
import type { InboxMailbox } from "../../lib/types";
import { safeInvoke } from "../insights/types";
import { inboxConnectGmail, inboxConnectOutlook, inboxConnectGmailImap } from "../../lib/ipc";

type ProviderKind = "gmail" | "outlook" | "hosted" | "alias" | "gmail_imap";

export interface MailboxSetupWizardProps {
  open: boolean;
  onClose$: PropFunction<() => void>;
  onSuccess$: PropFunction<(mb: InboxMailbox) => void>;
}

const STYLES = `
  .wizard-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,0.5);
    z-index: 200;
    display: none;
    align-items: center;
    justify-content: center;
    padding: 1rem;
  }
  .wizard-backdrop[data-open="true"] { display: flex; }

  .wizard {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 12px;
    width: 100%;
    max-width: 480px;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    box-shadow: 0 20px 60px rgba(0,0,0,0.3);
  }

  .wizard-header {
    padding: 1.5rem 2rem 1rem;
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .wizard-title {
    font-size: 1rem;
    font-weight: 600;
    color: var(--text-primary);
    margin: 0;
  }

  .wizard-subtitle {
    font-size: 0.75rem;
    color: var(--text-secondary);
    margin: 0.25rem 0 0;
  }

  .close-btn {
    background: none;
    border: none;
    cursor: pointer;
    color: var(--text-secondary);
    font-size: 1.25rem;
    padding: 0.25rem;
    line-height: 1;
  }
  .close-btn:hover { color: var(--text-primary); }

  .wizard-body {
    padding: 2rem;
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .provider-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.75rem;
  }

  .provider-card {
    border: 2px solid var(--border);
    border-radius: 8px;
    padding: 1rem;
    cursor: pointer;
    background: none;
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    transition: border-color 0.15s;
  }
  .provider-card:hover { border-color: var(--accent); }
  .provider-card[data-selected="true"] {
    border-color: var(--accent);
    background: color-mix(in srgb, var(--accent) 8%, transparent);
  }

  .provider-icon { font-size: 1.5rem; }
  .provider-name { font-size: 0.875rem; font-weight: 600; color: var(--text-primary); }
  .provider-desc { font-size: 0.75rem; color: var(--text-secondary); }

  .field-group { display: flex; flex-direction: column; gap: 0.5rem; }
  .field-label { font-size: 0.75rem; color: var(--text-secondary); font-weight: 500; }

  .field-input {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 0.6rem 0.75rem;
    color: var(--text-primary);
    font-size: 0.875rem;
    width: 100%;
    box-sizing: border-box;
    outline: none;
  }
  .field-input:focus { border-color: var(--accent); }

  .coming-soon {
    padding: 1.5rem;
    border: 1px dashed var(--border);
    border-radius: 8px;
    text-align: center;
    color: var(--text-secondary);
    font-size: 0.875rem;
  }

  .wizard-footer {
    padding: 1rem 2rem;
    border-top: 1px solid var(--border);
    display: flex;
    justify-content: space-between;
    gap: 0.75rem;
  }

  .btn {
    padding: 0.6rem 1.25rem;
    border-radius: 6px;
    font-size: 0.875rem;
    font-weight: 500;
    cursor: pointer;
    border: none;
  }
  .btn-ghost {
    background: none;
    border: 1px solid var(--border);
    color: var(--text-secondary);
  }
  .btn-ghost:hover { border-color: var(--accent); color: var(--text-primary); }
  .btn-primary { background: var(--accent); color: #fff; }
  .btn-primary:hover { opacity: 0.85; }
  .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }

  .error-msg {
    font-size: 0.75rem;
    color: #EF4444;
    padding: 0.5rem 0.75rem;
    border: 1px solid #FCA5A5;
    border-radius: 6px;
    background: #FEF2F2;
  }

  .step-dots {
    display: flex;
    justify-content: center;
    gap: 0.4rem;
    padding: 0.5rem 0 0;
  }
  .step-dot {
    width: 6px; height: 6px;
    border-radius: 50%;
    background: var(--border);
    transition: background 0.15s;
  }
  .step-dot[data-active="true"] { background: var(--accent); }

  @media (max-width: 768px) {
    .wizard { max-width: 100%; }
    .provider-grid { grid-template-columns: 1fr; }
  }
`;

const PROVIDERS: { kind: ProviderKind; icon: string; name: string; desc: string }[] = [
  { kind: "gmail",      icon: "📧", name: "Gmail",              desc: "Google Workspace / personal" },
  { kind: "gmail_imap", icon: "🔑", name: "Gmail (App Password)", desc: "Advanced · IMAP app password" },
  { kind: "outlook",   icon: "📨", name: "Outlook",             desc: "Microsoft 365" },
  { kind: "hosted",    icon: "🌐", name: "Hosted",              desc: "Your domain via Cloudflare" },
  { kind: "alias",     icon: "↪️", name: "Alias",               desc: "Forward from Gmail / Outlook" },
];

export const MailboxSetupWizard = component$<MailboxSetupWizardProps>((props) => {
  useStylesScoped$(STYLES);

  const step = useSignal(0);
  const kind = useSignal<ProviderKind>("hosted");
  const address = useSignal("");
  const apiKey = useSignal("");
  const displayName = useSignal("");
  const error = useSignal("");
  const loading = useSignal(false);
  // P2 — Gmail IMAP fields
  const gmailImapEmail = useSignal("");
  const gmailImapPassword = useSignal("");

  const reset$ = $(() => {
    step.value = 0;
    kind.value = "hosted";
    address.value = "";
    apiKey.value = "";
    displayName.value = "";
    error.value = "";
    loading.value = false;
    gmailImapEmail.value = "";
    gmailImapPassword.value = "";
  });

  const handleClose$ = $(async () => {
    await reset$();
    props.onClose$();
  });

  const handleNext$ = $(() => {
    error.value = "";
    if (step.value === 1 && kind.value === "hosted") {
      if (!address.value.trim()) { error.value = "Email address is required"; return; }
    }
    if (step.value === 1 && kind.value === "gmail_imap") {
      if (!gmailImapEmail.value.trim()) { error.value = "Gmail address is required"; return; }
      if (!gmailImapPassword.value.trim()) { error.value = "App password is required"; return; }
    }
    step.value = Math.min(step.value + 1, 2);
  });

  const handleBack$ = $(() => {
    error.value = "";
    step.value = Math.max(step.value - 1, 0);
  });

  const handleSubmit$ = $(async () => {
    if (kind.value === "gmail" || kind.value === "outlook") {
      loading.value = true;
      error.value = "";
      try {
        const connectFn = kind.value === "gmail" ? inboxConnectGmail : inboxConnectOutlook;
        await connectFn();
        await reset$();
        props.onClose$();
      } catch {
        error.value = `Failed to connect ${kind.value} — check your OAuth credentials in Settings`;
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
          ? "Connection timed out — check your app password and try again"
          : "Failed to connect Gmail IMAP — verify your app password and that 2-Step Verification is enabled";
      } finally {
        loading.value = false;
      }
      return;
    }
    if (kind.value !== "hosted") {
      error.value = `${kind.value} provider is not yet available`;
      return;
    }
    loading.value = true;
    error.value = "";

    const result = await safeInvoke<InboxMailbox>(
      "inbox_create_mailbox",
      { data: { kind: "hosted", address: address.value.trim(), displayName: displayName.value.trim() || null, purpose: "general" } },
      null as any,
      1500
    );

    loading.value = false;

    if (!result) {
      error.value = "Failed to create mailbox — check the address and try again";
      return;
    }

    await reset$();
    props.onSuccess$(result);
  });

  return (
    <div class="wizard-backdrop" data-open={props.open ? "true" : "false"}>
      <div class="wizard">
        {/* Header */}
        <div class="wizard-header">
          <div>
            <p class="wizard-title">Connect a Mailbox</p>
            <p class="wizard-subtitle">
              Step {step.value + 1} of 3
            </p>
          </div>
          <button class="close-btn" onClick$={handleClose$}>✕</button>
        </div>

        {/* Body */}
        <div class="wizard-body">
          {/* Step dots */}
          <div class="step-dots">
            {[0, 1, 2].map((i) => (
              <span key={i} class="step-dot" data-active={step.value === i ? "true" : "false"} />
            ))}
          </div>

          {/* Step 0: Choose provider */}
          {step.value === 0 && (
            <div class="provider-grid">
              {PROVIDERS.map((p) => (
                <button
                  key={p.kind}
                  class="provider-card"
                  data-selected={kind.value === p.kind ? "true" : "false"}
                  onClick$={() => { kind.value = p.kind; }}
                >
                  <span class="provider-icon">{p.icon}</span>
                  <span class="provider-name">{p.name}</span>
                  <span class="provider-desc">{p.desc}</span>
                </button>
              ))}
            </div>
          )}

          {/* Step 1: Credentials */}
          {step.value === 1 && kind.value === "hosted" && (
            <>
              <div class="field-group">
                <label class="field-label">Email Address</label>
                <input
                  class="field-input"
                  type="email"
                  placeholder="hello@yourdomain.com"
                  value={address.value}
                  onInput$={(e) => { address.value = (e.target as HTMLInputElement).value; }}
                />
              </div>
              <div class="field-group">
                <label class="field-label">Display Name (optional)</label>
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

          {step.value === 1 && kind.value !== "hosted" && (
            <div class="coming-soon">
              {kind.value === "gmail" || kind.value === "outlook" ? (
                <>
                  <p>🔑 Click <strong>Connect</strong> to open the {kind.value === "gmail" ? "Google" : "Microsoft"} sign-in page.</p>
                  <p style={{ color: "var(--text-secondary)", fontSize: "0.8rem" }}>
                    Make sure you've configured <code>{kind.value === "gmail" ? "google_client_id / google_client_secret" : "microsoft_client_id / microsoft_client_secret"}</code> in Settings → Connections.
                  </p>
                </>
              ) : kind.value === "gmail_imap" ? (
                <>
                  <div class="field-group">
                    <label class="field-label">Gmail Address</label>
                    <input
                      class="field-input"
                      type="email"
                      placeholder="you@gmail.com"
                      value={gmailImapEmail.value}
                      onInput$={(e) => { gmailImapEmail.value = (e.target as HTMLInputElement).value; }}
                    />
                  </div>
                  <div class="field-group">
                    <label class="field-label">
                      App Password &nbsp;
                      <a
                        href="https://myaccount.google.com/apppasswords"
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: "var(--accent)", fontSize: "0.7rem" }}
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
                  </div>
                  <p style={{ color: "var(--text-secondary)", fontSize: "0.75rem", margin: "0.25rem 0 0" }}>
                    ⚠️ 2-Step Verification must be enabled on your Google account.
                  </p>
                </>
              ) : (
                <>
                  <p>🔧 {kind.value.charAt(0).toUpperCase() + kind.value.slice(1)} integration coming soon.</p>
                  <p>Use a Hosted mailbox on your own domain for now.</p>
                </>
              )}
            </div>
          )}

          {/* Step 2: Confirm */}
          {step.value === 2 && (
            <>
              {kind.value === "hosted" ? (
                <>
                  <p style={{ color: "var(--text-primary)", margin: 0 }}>
                    Ready to create hosted mailbox <strong>{address.value}</strong>.
                  </p>
                  <p style={{ color: "var(--text-secondary)", fontSize: "0.8rem", margin: 0 }}>
                    The mailbox will use your Cloudflare Email Routing + Worker setup.
                    You can configure agent access and policies in Mailbox Settings.
                  </p>
                </>
              ) : kind.value === "gmail" || kind.value === "outlook" ? (
                <p style={{ color: "var(--text-primary)", margin: 0 }}>
                  Ready to open {kind.value === "gmail" ? "Google" : "Microsoft"} sign-in. A browser window will open — complete sign-in then return here.
                </p>
              ) : (
                <div class="coming-soon">
                  <p>⚠️ {kind.value} provider is not yet available. Select Hosted to proceed.</p>
                </div>
              )}
            </>
          )}

          {/* Error */}
          {error.value && <p class="error-msg">{error.value}</p>}
        </div>

        {/* Footer */}
        <div class="wizard-footer">
          <button class="btn btn-ghost" onClick$={step.value === 0 ? handleClose$ : handleBack$}>
            {step.value === 0 ? "Cancel" : "Back"}
          </button>
          {step.value < 2 ? (
            <button
              class="btn btn-primary"
              onClick$={handleNext$}
              disabled={step.value === 1 && kind.value !== "hosted" && kind.value !== "gmail" && kind.value !== "outlook"}
            >
              Next →
            </button>
          ) : (
            <button
              class="btn btn-primary"
              onClick$={handleSubmit$}
              disabled={loading.value || (kind.value !== "hosted" && kind.value !== "gmail" && kind.value !== "outlook")}
            >
              {loading.value
                ? (kind.value === "gmail" || kind.value === "outlook" ? "Waiting for sign-in…" : "Creating…")
                : (kind.value === "gmail" || kind.value === "outlook" ? "Connect →" : "Create Mailbox")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
});


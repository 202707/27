// src/components/inbox/ComposeModal.tsx
//
// WHAT: Gmail-inspired email composer modal with BusinessKit theme tokens.
//       Header: Title, Expand toggle, Close button.
//       Hairline fields: From selector, To + Cc/Bcc toggles, Subject, Rich Editor body.
//
// HOW:  Pure Qwik — useSignal for form fields, CSS backdrop via data-open.
//       Reuses EmailRichEditor for Gmail-style Aa formatting bar + Send / Discard bar.
//
// RULES: SSG-safe. PropFunction callbacks. CSS-only focus/hover states.

import {
  component$,
  useSignal,
  useTask$,
  useStylesScoped$,
  type PropFunction,
} from "@builder.io/qwik";
import { LuX, LuMaximize2, LuMinimize2 } from "@qwikest/icons/lucide";
import type { InboxMailbox } from "../../lib/types";
import { EmailRichEditor, type DraftAttachment } from "./EmailRichEditor";

export interface ComposeModalProps {
  open: boolean;
  mailboxes: InboxMailbox[];
  defaultMailboxId?: string;
  draftId?: string;
  replyThreadId?: string;
  replySubject?: string;
  replyTo?: string;
  initialCc?: string;
  initialBodyHtml?: string;
  initialAttachments?: DraftAttachment[];
  onSend$: PropFunction<(data: {
    mailboxId: string;
    to: string;
    cc?: string;
    subject: string;
    body: string;
    bodyHtml?: string;
    draftId?: string;
    threadId?: string;
    mode?: "send" | "draft" | "schedule";
    sendAfter?: number;
    attachments?: DraftAttachment[];
  }) => void | Promise<void>>;
  onClose$: PropFunction<() => void>;
}

const STYLES = `
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.52);
    backdrop-filter: blur(2px);
    -webkit-backdrop-filter: blur(2px);
    z-index: 100000;
    display: none;
    align-items: center;
    justify-content: center;
    padding: 1.5rem;
  }
  .backdrop[data-open="true"] {
    display: flex;
  }

  .composer {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    width: 100%;
    max-width: 640px;
    height: min(620px, 86vh);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    box-shadow: var(--shadow-lg);
    transition: width 150ms ease, height 150ms ease, max-width 150ms ease;
  }
  .composer[data-expanded="true"] {
    max-width: 960px;
    height: 90vh;
  }

  .composer-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.75rem 1rem;
    background: var(--field-fill);
    border-bottom: 1px solid var(--border);
    flex-shrink: 0;
  }

  .composer-title {
    font-size: 0.875rem;
    font-weight: 600;
    color: var(--text-primary);
    margin: 0;
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }

  .icon-btn {
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 0.375rem;
    border: none;
    background: transparent;
    color: var(--text-secondary);
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .icon-btn:hover {
    background: var(--surface-1);
    color: var(--text-primary);
  }

  .fields {
    display: flex;
    flex-direction: column;
    padding: 0 1rem;
    flex-shrink: 0;
  }

  .field-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.375rem;
    border-bottom: 1px solid var(--border);
  }

  .field-label {
    font-size: 0.8125rem;
    color: var(--text-secondary);
    width: 3.25rem;
    flex-shrink: 0;
  }

  .field-input,
  .field-select {
    flex: 1;
    min-width: 0;
    border: none;
    background: transparent;
    color: var(--text-primary);
    font-size: 0.875rem;
    outline: none;
    padding: 0.35rem 0;
    font-family: inherit;
  }
  .field-select {
    cursor: pointer;
  }

  .cc-toggles {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-shrink: 0;
  }
  .cc-toggle-btn {
    background: none;
    border: none;
    color: var(--text-secondary);
    font-size: 0.8125rem;
    font-weight: 500;
    cursor: pointer;
    padding: 0.15rem 0.25rem;
  }
  .cc-toggle-btn:hover {
    color: var(--text-primary);
    text-decoration: underline;
  }

  .editor-wrap {
    flex: 1;
    min-height: 0;
    padding: 0.875rem 1rem 0.75rem;
    display: flex;
    flex-direction: column;
  }

  .composer-error {
    margin: 0.5rem 1rem 0;
    padding: 0.5rem 0.75rem;
    border-radius: 0.375rem;
    border: 1px solid rgba(239, 68, 68, 0.25);
    background: rgba(239, 68, 68, 0.08);
    color: var(--error);
    font-size: 0.78rem;
  }

  @media (max-width: 768px) {
    .backdrop { padding: 0.5rem; }
    .composer { height: 92vh; max-width: 100%; }
  }
`;

export const ComposeModal = component$<ComposeModalProps>((props) => {
  useStylesScoped$(STYLES);

  const mailboxId = useSignal(props.defaultMailboxId ?? (props.mailboxes[0]?.id ?? ""));
  const to = useSignal(props.replyTo ?? "");
  const cc = useSignal("");
  const bcc = useSignal("");
  const showCc = useSignal(false);
  const showBcc = useSignal(false);
  const subject = useSignal("");
  const expanded = useSignal(false);
  const formError = useSignal("");
  const sending = useSignal(false);

  // Sync defaults whenever the composer opens or mailboxes finish loading
  useTask$(({ track }) => {
    const isOpen = track(() => props.open);
    const defMb = track(() => props.defaultMailboxId);
    const mbCount = track(() => props.mailboxes.length);
    const dId = track(() => props.draftId);
    const rTo = track(() => props.replyTo);
    const rCc = track(() => props.initialCc);
    const rSubj = track(() => props.replySubject);
    if (!isOpen) {
      formError.value = "";
      sending.value = false;
      return;
    }
    if (mbCount > 0 && !mailboxId.value) {
      mailboxId.value = defMb || props.mailboxes[0]?.id || "";
    } else {
      mailboxId.value = defMb || props.mailboxes[0]?.id || mailboxId.value || "";
    }
    to.value = rTo ?? "";
    subject.value = rSubj
      ? dId || rSubj.startsWith("Re:") ? rSubj : `Re: ${rSubj}`
      : "";
    cc.value = rCc ?? "";
    bcc.value = "";
    showCc.value = Boolean(rCc && rCc.trim());
    showBcc.value = false;
    formError.value = "";
    sending.value = false;
  });

  return (
    <div class="backdrop" data-open={props.open ? "true" : "false"}>
      <div class="composer" data-expanded={expanded.value ? "true" : "false"}>
        <div class="composer-header">
          <h2 class="composer-title">
            {props.draftId ? "Edit Draft" : props.replyThreadId ? "Reply" : "New Message"}
          </h2>
          <div class="header-actions">
            <button
              type="button"
              class="icon-btn"
              title={expanded.value ? "Default size" : "Expand composer"}
              onClick$={() => { expanded.value = !expanded.value; }}
            >
              {expanded.value ? (
                <LuMinimize2 style="width:0.9rem;height:0.9rem;" stroke-width="1.25" />
              ) : (
                <LuMaximize2 style="width:0.9rem;height:0.9rem;" stroke-width="1.25" />
              )}
            </button>
            <button
              type="button"
              class="icon-btn"
              title="Close"
              onClick$={props.onClose$}
            >
              <LuX style="width:1rem;height:1rem;" stroke-width="1.25" />
            </button>
          </div>
        </div>

        <div class="fields">
          <div class="field-row">
            <label class="field-label">From</label>
            <select
              class="field-select"
              value={mailboxId.value}
              onChange$={(_, el) => {
                mailboxId.value = el.value;
              }}
            >
              {props.mailboxes.map((mb) => (
                <option key={mb.id} value={mb.id}>{`${mb.address} (${mb.kind})`}</option>
              ))}
            </select>
          </div>

          <div class="field-row">
            <label class="field-label">To</label>
            <input
              class="field-input"
              type="email"
              placeholder="Recipients"
              value={to.value}
              onInput$={(_, el) => {
                to.value = el.value;
                formError.value = "";
              }}
            />
            <div class="cc-toggles">
              {!showCc.value && (
                <button
                  type="button"
                  class="cc-toggle-btn"
                  onClick$={() => { showCc.value = true; }}
                >
                  Cc
                </button>
              )}
              {!showBcc.value && (
                <button
                  type="button"
                  class="cc-toggle-btn"
                  onClick$={() => { showBcc.value = true; }}
                >
                  Bcc
                </button>
              )}
            </div>
          </div>

          {showCc.value && (
            <div class="field-row">
              <label class="field-label">Cc</label>
              <input
                class="field-input"
                type="text"
                placeholder="Comma-separated emails"
                value={cc.value}
                onInput$={(_, el) => { cc.value = el.value; }}
              />
            </div>
          )}

          {showBcc.value && (
            <div class="field-row">
              <label class="field-label">Bcc</label>
              <input
                class="field-input"
                type="text"
                placeholder="Comma-separated emails"
                value={bcc.value}
                onInput$={(_, el) => { bcc.value = el.value; }}
              />
            </div>
          )}

          <div class="field-row">
            <label class="field-label">Subject</label>
            <input
              class="field-input"
              type="text"
              placeholder="Subject"
              value={subject.value}
              onInput$={(_, el) => {
                subject.value = el.value;
              }}
            />
          </div>
        </div>

        {formError.value && <div class="composer-error">{formError.value}</div>}

        <div class="editor-wrap">
          <EmailRichEditor
            placeholder="Write your email…"
            initialHtml={props.initialBodyHtml}
            initialAttachments={props.initialAttachments}
            sendLabel={sending.value ? "Sending…" : "Send"}
            busy={sending.value}
            onDiscard$={props.onClose$}
            onSubmit$={async (payload) => {
              if (!mailboxId.value) {
                formError.value = "Select a From mailbox.";
                return false;
              }
              if (payload.mode !== "draft" && !to.value.trim()) {
                formError.value = "Recipient address is required.";
                return false;
              }
              sending.value = true;
              formError.value = "";
              try {
                await props.onSend$({
                  mailboxId: mailboxId.value,
                  to: to.value.trim(),
                  cc: cc.value.trim() || undefined,
                  subject: subject.value,
                  body: payload.text,
                  bodyHtml: payload.html,
                  draftId: props.draftId,
                  threadId: props.replyThreadId,
                  mode: payload.mode,
                  sendAfter: payload.sendAfter,
                  attachments: payload.attachments,
                });
                return true;
              } catch (e: any) {
                formError.value = typeof e === "string" ? e : (e?.message || "Failed to process email.");
                return false;
              } finally {
                sending.value = false;
              }
            }}
          />
        </div>
      </div>
    </div>
  );
});

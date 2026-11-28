// src/components/inbox/ComposeModal.tsx
//
// WHAT: Modal overlay for composing a new email or replying to a thread.
//       Fields: From (mailbox selector), To, Subject, Body.
//       Saving closes the modal and calls onSend$ with draft data.
//
// HOW:  Pure Qwik — useSignal for form fields, CSS backdrop via data-open.
//       No fetch(), no server$, no routeLoader$.
//       useStylesScoped$ for all styles. Mobile-first layout.
//
// RULES: SSG-safe. PropFunction callbacks. CSS-only focus/hover states.

import {
  component$,
  useSignal,
  useStylesScoped$,
  type PropFunction,
} from "@builder.io/qwik";
import type { InboxMailbox } from "../../lib/types";

export interface ComposeModalProps {
  open: boolean;
  mailboxes: InboxMailbox[];
  defaultMailboxId?: string;
  replyThreadId?: string;
  replySubject?: string;
  replyTo?: string;
  onSend$: PropFunction<(data: {
    mailboxId: string;
    to: string;
    subject: string;
    body: string;
    threadId?: string;
  }) => void>;
  onClose$: PropFunction<() => void>;
}

const STYLES = `
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,0.45);
    z-index: 200;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1rem;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.2s;
  }

  .backdrop[data-open="true"] {
    opacity: 1;
    pointer-events: all;
  }

  .modal {
    background: var(--surface);
    border-radius: 10px;
    border: 1px solid var(--border);
    padding: 1.5rem;
    width: 100%;
    max-width: 540px;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    box-shadow: 0 20px 60px rgba(0,0,0,0.25);
    transform: translateY(20px);
    transition: transform 0.2s;
  }

  .backdrop[data-open="true"] .modal {
    transform: translateY(0);
  }

  .modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .modal-title {
    font-size: 1rem;
    font-weight: 700;
    color: var(--text-primary);
    margin: 0;
  }

  .close-btn {
    background: none;
    border: none;
    font-size: 1.1rem;
    cursor: pointer;
    color: var(--text-secondary);
    padding: 0.2rem;
    line-height: 1;
    border-radius: 4px;
  }

  .close-btn:hover { color: var(--text-primary); }

  .field { display: flex; flex-direction: column; gap: 0.3rem; }

  .label {
    font-size: 0.72rem;
    font-weight: 600;
    color: var(--text-secondary);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .input, .select, .textarea {
    padding: 0.45rem 0.7rem;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--surface);
    color: var(--text-primary);
    font-size: 0.82rem;
    outline: none;
    font-family: inherit;
  }

  .input:focus, .select:focus, .textarea:focus { border-color: var(--accent); }

  .textarea { min-height: 120px; resize: vertical; }

  .select { cursor: pointer; }

  .actions {
    display: flex;
    gap: 0.5rem;
    justify-content: flex-end;
  }

  .btn-cancel {
    padding: 0.4rem 0.9rem;
    border-radius: 6px;
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text-primary);
    font-size: 0.8rem;
    cursor: pointer;
  }

  .btn-cancel:hover { background: var(--surface-2, rgba(0,0,0,0.05)); }

  .btn-send {
    padding: 0.4rem 1.1rem;
    border-radius: 6px;
    background: var(--accent);
    color: #fff;
    border: none;
    font-size: 0.8rem;
    font-weight: 600;
    cursor: pointer;
    transition: opacity 0.15s;
  }

  .btn-send:hover { opacity: 0.85; }

  @media (max-width: 768px) {
    .modal { padding: 1rem; }
  }
`;

export const ComposeModal = component$<ComposeModalProps>((props) => {
  useStylesScoped$(STYLES);

  const mailboxId = useSignal(props.defaultMailboxId ?? (props.mailboxes[0]?.id ?? ""));
  const to = useSignal(props.replyTo ?? "");
  const subject = useSignal(
    props.replySubject
      ? props.replySubject.startsWith("Re:") ? props.replySubject : `Re: ${props.replySubject}`
      : ""
  );
  const body = useSignal("");

  return (
    <div class="backdrop" data-open={props.open ? "true" : "false"}>
      <div class="modal">
        <div class="modal-header">
          <h2 class="modal-title">
            {props.replyThreadId ? "Reply" : "New Message"}
          </h2>
          <button class="close-btn" onClick$={props.onClose$}>✕</button>
        </div>

        <div class="field">
          <label class="label">From</label>
          <select
            class="select"
            value={mailboxId.value}
            onChange$={(e) => {
              mailboxId.value = (e.currentTarget as HTMLSelectElement).value;
            }}
          >
            {props.mailboxes.map((mb) => (
              <option key={mb.id} value={mb.id}>{`${mb.address} (${mb.kind})`}</option>
            ))}
          </select>
        </div>

        <div class="field">
          <label class="label">To</label>
          <input
            class="input"
            type="email"
            placeholder="recipient@example.com"
            value={to.value}
            onInput$={(e) => {
              to.value = (e.currentTarget as HTMLInputElement).value;
            }}
          />
        </div>

        <div class="field">
          <label class="label">Subject</label>
          <input
            class="input"
            type="text"
            placeholder="Subject"
            value={subject.value}
            onInput$={(e) => {
              subject.value = (e.currentTarget as HTMLInputElement).value;
            }}
          />
        </div>

        <div class="field">
          <label class="label">Body</label>
          <textarea
            class="textarea"
            placeholder="Write your message…"
            value={body.value}
            onInput$={(e) => {
              body.value = (e.currentTarget as HTMLTextAreaElement).value;
            }}
          />
        </div>

        <div class="actions">
          <button class="btn-cancel" onClick$={props.onClose$}>Cancel</button>
          <button
            class="btn-send"
            onClick$={() => {
              if (!to.value.trim() || !mailboxId.value) return;
              props.onSend$({
                mailboxId: mailboxId.value,
                to: to.value,
                subject: subject.value,
                body: body.value,
                threadId: props.replyThreadId,
              });
            }}
          >
            Send Draft
          </button>
        </div>
      </div>
    </div>
  );
});


// src/components/inbox/ThreadSlideOver.tsx
//
// WHAT: Slide-over detail panel for a single email thread.
//       Lists all messages (author chip, body, timestamp).
//       Inline quick-reply textarea at the bottom of the panel.
//       Uses the shared SlideOver component from src/components/SlideOver.tsx.
//
// HOW:  Pure Qwik — useSignal for reply text, useStylesScoped$ for styles.
//       CSS-only hover states. Mobile-first layout.
//       P2: action bar (cold email, unsubscribe) + entity linking panel.
//
// RULES: No routeLoader$, no server$. PropFunction callbacks. SSG-safe.
//        safeInvoke 1500ms on all IPC. CSS-only hover states only.

import {
  component$,
  useSignal,
  useStylesScoped$,
  type PropFunction,
  type Signal,
} from "@builder.io/qwik";
import { SlideOver } from "../SlideOver";
import type { InboxThread, InboxMessage } from "../../lib/types";
import { safeInvoke } from "../insights/types";
import { openUrl } from "@tauri-apps/plugin-opener";

export interface ThreadSlideOverProps {
  open: Signal<boolean>;
  thread: InboxThread | null;
  messages: InboxMessage[];
  loadingMessages: boolean;
  onReply$: PropFunction<(body: string) => void>;
  onStateChange$: PropFunction<(state: string) => void>;
  onClose$?: PropFunction<() => void>;
  onRefresh$?: PropFunction<() => void>;
}

const AUTHOR_COLORS: Record<string, string> = {
  sender:  "#6366F1",
  agent:   "#10B981",
  staff:   "#F59E0B",
  system:  "#6B7280",
};

function formatTs(ts: number): string {
  return new Date(ts * 1000).toLocaleString(undefined, {
    month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

const STATES = ["needs_reply", "awaiting", "done", "snoozed", "archived", "spam"];

const STYLES = `
  .thread-detail {
    display: flex;
    flex-direction: column;
    height: 100%;
    gap: 0;
  }

  .thread-meta {
    padding: 0.5rem 0 1rem;
    border-bottom: 1px solid var(--border);
    margin-bottom: 1rem;
  }

  .thread-subject {
    font-size: 1rem;
    font-weight: 600;
    color: var(--text-primary);
    margin: 0 0 0.4rem;
  }

  .thread-controls {
    display: flex;
    gap: 0.4rem;
    flex-wrap: wrap;
  }

  .state-btn {
    font-size: 0.65rem;
    padding: 0.2rem 0.5rem;
    border-radius: 4px;
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text-secondary);
    cursor: pointer;
    text-transform: capitalize;
    white-space: nowrap;
    transition: background 0.12s;
  }

  .state-btn:hover {
    background: var(--surface-2, rgba(0,0,0,0.06));
    color: var(--text-primary);
  }

  .messages {
    flex: 1;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding-bottom: 0.5rem;
  }

  .message-bubble {
    background: var(--surface-2, rgba(0,0,0,0.04));
    border-radius: 8px;
    padding: 0.75rem 1rem;
    border: 1px solid var(--border);
  }

  .msg-header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.5rem;
  }

  .author-chip {
    font-size: 0.65rem;
    font-weight: 700;
    padding: 0.15rem 0.45rem;
    border-radius: 4px;
    color: #fff;
    text-transform: capitalize;
  }

  .msg-time {
    font-size: 0.65rem;
    color: var(--text-secondary);
    margin-left: auto;
  }

  .msg-from {
    font-size: 0.72rem;
    color: var(--text-secondary);
  }

  .msg-body {
    font-size: 0.82rem;
    color: var(--text-primary);
    line-height: 1.5;
    white-space: pre-wrap;
    word-break: break-word;
  }

  .reply-box {
    border-top: 1px solid var(--border);
    padding-top: 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    flex-shrink: 0;
  }

  .reply-textarea {
    width: 100%;
    box-sizing: border-box;
    min-height: 80px;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--surface);
    color: var(--text-primary);
    font-size: 0.82rem;
    resize: vertical;
    outline: none;
    font-family: inherit;
  }

  .reply-textarea:focus { border-color: var(--accent); }

  .reply-actions {
    display: flex;
    gap: 0.5rem;
    justify-content: flex-end;
  }

  .btn-primary {
    font-size: 0.8rem;
    padding: 0.4rem 1rem;
    border-radius: 6px;
    background: var(--accent);
    color: #fff;
    border: none;
    cursor: pointer;
    font-weight: 600;
    transition: opacity 0.15s;
  }

  .btn-primary:hover { opacity: 0.85; }

  .empty-messages {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 1;
    color: var(--text-secondary);
    font-size: 0.82rem;
  }

  .loading-messages { opacity: 0.5; }

  /* P2 — Action bar (cold email / unsubscribe) */
  .action-bar {
    display: flex;
    gap: 0.5rem;
    padding: 0.5rem 1rem;
    border-top: 1px solid var(--border);
    flex-shrink: 0;
    flex-wrap: wrap;
  }

  .btn-action {
    font-size: 0.75rem;
    padding: 0.3rem 0.7rem;
    border-radius: 5px;
    border: 1px solid var(--border);
    background: var(--surface-2, rgba(0,0,0,0.04));
    color: var(--text-secondary);
    cursor: pointer;
    font-weight: 500;
    transition: background 0.12s, color 0.12s;
  }

  .btn-action:hover {
    background: var(--surface-3, rgba(0,0,0,0.09));
    color: var(--text-primary);
  }

  /* P2 — Entity panel */
  .entity-panel {
    margin: 0.75rem 0 0;
    padding: 0.75rem;
    background: var(--surface-2, rgba(0,0,0,0.04));
    border: 1px solid var(--border);
    border-radius: 8px;
    font-size: 0.8125rem;
  }

  .entity-label {
    font-size: 0.7rem;
    font-weight: 600;
    color: var(--text-secondary);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin-bottom: 0.5rem;
  }

  .entity-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    background: var(--surface-3, rgba(0,0,0,0.08));
    border: 1px solid var(--border);
    border-radius: 5px;
    padding: 0.2rem 0.5rem;
    font-size: 0.8125rem;
    color: var(--text-primary);
  }

  .entity-unlink-btn {
    font-size: 0.7rem;
    padding: 0.15rem 0.4rem;
    border-radius: 4px;
    border: 1px solid var(--border);
    background: none;
    color: var(--text-secondary);
    cursor: pointer;
  }

  .entity-unlink-btn:hover {
    background: var(--surface-3, rgba(0,0,0,0.08));
    color: var(--text-primary);
  }

  .entity-form {
    display: flex;
    gap: 0.4rem;
    flex-wrap: wrap;
    align-items: center;
  }

  .entity-select,
  .entity-input {
    font-size: 0.8125rem;
    padding: 0.3rem 0.5rem;
    border: 1px solid var(--border);
    border-radius: 5px;
    background: var(--surface);
    color: var(--text-primary);
    outline: none;
  }

  .entity-select:focus,
  .entity-input:focus { border-color: var(--accent); }

  .entity-link-btn {
    font-size: 0.75rem;
    padding: 0.3rem 0.6rem;
    border-radius: 5px;
    border: none;
    background: var(--accent);
    color: #fff;
    cursor: pointer;
    font-weight: 600;
    transition: opacity 0.15s;
  }

  .entity-link-btn:hover { opacity: 0.85; }

  .toast-banner {
    font-size: 0.75rem;
    padding: 0.4rem 0.75rem;
    background: color-mix(in srgb, var(--accent) 12%, transparent);
    border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);
    border-radius: 6px;
    color: var(--text-primary);
    margin-top: 0.4rem;
  }
`;

export const ThreadSlideOver = component$<ThreadSlideOverProps>((props) => {
  useStylesScoped$(STYLES);
  const replyText = useSignal("");
  // P2 state
  const toast = useSignal("");
  const entityType = useSignal<"customer" | "contact" | "vendor">("customer");
  const entityId = useSignal("");
  const entityBusy = useSignal(false);

  return (
    <SlideOver
      open={props.open}
      title={props.thread?.subject ?? "Thread"}
      subtitle={props.thread ? `${props.thread.message_count} message${props.thread.message_count !== 1 ? "s" : ""}` : ""}
      width="520px"
      icon="book"
    >
      {props.thread && (
        <div class="thread-detail">
          {/* State controls */}
          <div class="thread-meta">
            <div class="thread-controls">
              {STATES.map((s) => (
                <button
                  key={s}
                  class="state-btn"
                  onClick$={() => props.onStateChange$(s)}
                >
                  {s.replace("_", " ")}
                </button>
              ))}
            </div>

            {/* P2 — Entity linking panel */}
            <div class="entity-panel">
              <div class="entity-label">Linked Entity</div>
              {props.thread.linked_entity_type ? (
                <div class="entity-chip">
                  <span>{props.thread.linked_entity_type}</span>
                  <span style={{ color: "var(--text-secondary)" }}>·</span>
                  <span>{props.thread.linked_entity_id}</span>
                  <button
                    class="entity-unlink-btn"
                    disabled={entityBusy.value}
                    onClick$={async () => {
                      if (!props.thread) return;
                      entityBusy.value = true;
                      await safeInvoke<void>("inbox_unlink_entity", { threadId: props.thread.id }, undefined, 1500)
                        .catch(() => {});
                      entityBusy.value = false;
                      if (props.onRefresh$) props.onRefresh$();
                    }}
                  >
                    Unlink
                  </button>
                </div>
              ) : (
                <div class="entity-form">
                  <select
                    class="entity-select"
                    value={entityType.value}
                    onChange$={(e) => {
                      entityType.value = (e.target as HTMLSelectElement).value as "customer" | "contact" | "vendor";
                    }}
                  >
                    <option value="customer">Customer</option>
                    <option value="contact">Contact</option>
                    <option value="vendor">Vendor</option>
                  </select>
                  <input
                    class="entity-input"
                    type="text"
                    placeholder="Entity ID"
                    value={entityId.value}
                    onInput$={(e) => { entityId.value = (e.target as HTMLInputElement).value; }}
                  />
                  <button
                    class="entity-link-btn"
                    disabled={entityBusy.value || !entityId.value.trim()}
                    onClick$={async () => {
                      if (!props.thread || !entityId.value.trim()) return;
                      entityBusy.value = true;
                      await safeInvoke<void>("inbox_link_entity", {
                        threadId: props.thread.id,
                        entityType: entityType.value,
                        entityId: entityId.value.trim(),
                      }, undefined, 1500).catch(() => {});
                      entityBusy.value = false;
                      entityId.value = "";
                      if (props.onRefresh$) props.onRefresh$();
                    }}
                  >
                    Link
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* P2 — Action bar: cold email + unsubscribe */}
          {props.thread.category !== "cold_email" && (
            <div class="action-bar">
              <button
                class="btn-action"
                onClick$={async () => {
                  if (!props.thread) return;
                  await safeInvoke<void>("inbox_mark_cold_email", { threadId: props.thread.id }, undefined, 1500)
                    .catch(() => {});
                  if (props.onClose$) props.onClose$();
                }}
              >
                🧊 Cold Email
              </button>
              <button
                class="btn-action"
                onClick$={async () => {
                  if (!props.thread) return;
                  const latestMsg = props.messages[props.messages.length - 1];
                  if (!latestMsg) return;
                  const url = await safeInvoke<string>("inbox_unsubscribe", { messageId: latestMsg.id }, "", 1500)
                    .catch(() => "");
                  if (url) {
                    try { await openUrl(url); } catch { /* ignore */ }
                  }
                  toast.value = "Unsubscribe request sent ✓";
                  setTimeout(() => { toast.value = ""; }, 3000);
                }}
              >
                🔕 Unsubscribe
              </button>
              {toast.value && <span class="toast-banner">{toast.value}</span>}
            </div>
          )}

          {/* Messages */}
          <div class={`messages${props.loadingMessages ? " loading-messages" : ""}`}>
            {props.messages.length === 0 && !props.loadingMessages && (
              <div class="empty-messages">No messages loaded</div>
            )}
            {props.messages.map((msg) => (
              <div key={msg.id} class="message-bubble">
                <div class="msg-header">
                  <span
                    class="author-chip"
                    style={{ background: AUTHOR_COLORS[msg.author] ?? "#6B7280" }}
                  >
                    {msg.author}
                  </span>
                  {msg.from_addr && (
                    <span class="msg-from">{msg.from_addr}</span>
                  )}
                  <span class="msg-time">{formatTs(msg.created_at)}</span>
                </div>
                <div class="msg-body">
                  {msg.body_text ?? msg.subject ?? "(empty)"}
                </div>
              </div>
            ))}
          </div>

          {/* Quick reply */}
          <div class="reply-box">
            <textarea
              class="reply-textarea"
              placeholder="Type a reply…"
              value={replyText.value}
              onInput$={(e) => {
                replyText.value = (e.currentTarget as HTMLTextAreaElement).value;
              }}
            />
            <div class="reply-actions">
              <button
                class="btn-primary"
                onClick$={() => {
                  if (!replyText.value.trim()) return;
                  props.onReply$(replyText.value);
                  replyText.value = "";
                }}
              >
                Send Reply
              </button>
            </div>
          </div>
        </div>
      )}
    </SlideOver>
  );
});


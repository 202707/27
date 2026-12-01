// src/components/inbox/ThreadSlideOver.tsx
//
// WHAT: Slide-over detail panel (40% screen width) for viewing and replying to an email thread.
//       - Top sender bar: avatar image, sender name, email address, CRM redirect link, time on right end.
//       - Compact state/action controls with no extra dividers or Linked Entity box.
//       - Bounded scrollable email body box rendering HTML emails inside a clean Gmail-style
//         sandboxed iframe (white canvas, isolated CSS, zero scripts).
//       - Bottom Gmail-style EmailRichEditor with Aa formatting toolbar + pop-out expand.
//
// HOW:  Pure Qwik + SlideOver component + EmailRichEditor. SSG-safe.

import {
  component$,
  useSignal,
  useTask$,
  useStylesScoped$,
  type PropFunction,
  type Signal,
} from "@builder.io/qwik";
import { useNavigate } from "@builder.io/qwik-city";
import { LuExternalLink, LuReply, LuPaperclip, LuSparkles, LuShieldAlert } from "@qwikest/icons/lucide";
import { openUrl } from "@tauri-apps/plugin-opener";
import { SlideOver } from "../SlideOver";
import type { InboxThread, InboxMessage } from "../../lib/types";
import { inboxAddAddressRule, inboxDraftWithAgent, inboxExtractProposalsNow, inboxReleaseHeld } from "../../lib/ipc";
import { safeInvoke } from "../insights/types";
import { EmailRichEditor, type DraftAttachment } from "./EmailRichEditor";

export interface ThreadSlideOverProps {
  open: Signal<boolean>;
  thread: InboxThread | null;
  messages: InboxMessage[];
  loadingMessages: boolean;
  onReply$: PropFunction<(payload: {
    text: string;
    html: string;
    mode: "send" | "draft" | "schedule";
    sendAfter?: number;
    attachments?: DraftAttachment[];
  }) => void>;
  onStateChange$: PropFunction<(state: string) => void>;
  onMoveFolder$?: PropFunction<(folder: "spam" | "trash") => void>;
  onExpandReply$?: PropFunction<(payload: { html: string; text: string }) => void>;
  onClose$?: PropFunction<() => void>;
  onRefresh$?: PropFunction<() => void>;
}

const AUTHOR_COLORS: Record<string, string> = {
  external: "#6366F1",
  human:    "#10B981",
  agent:    "#0A7BC7",
  rule:     "#F59E0B",
};

function formatTs(ts: number): string {
  if (!ts) return "";
  return new Date(ts * 1000).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function sanitizeEmailHtml(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, "")
    .replace(/<object[\s\S]*?>[\s\S]*?<\/object>/gi, "")
    .replace(/<embed[\s\S]*?>/gi, "")
    .replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "")
    // Strip 1x1 / 0x0 tracking pixels and empty spacer blocks that cause huge blank gaps
    .replace(/<img\b[^>]*\b(?:width|height)\s*=\s*["']?[01]["']?[^>]*>/gi, "")
    .replace(/<(?:p|div)(?:\s[^>]*)?>\s*(?:&nbsp;|&#160;|<br\s*\/?>|\s)*<\/(?:p|div)>/gi, "")
    .replace(/(?:<br\s*\/?>\s*){3,}/gi, "<br><br>")
    .replace(/^(?:\s|<br\s*\/?>)+|(?:\s|<br\s*\/?>)+$/gi, "");
}

function buildEmailSrcDoc(html: string): string {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<base target="_blank" />
<style>
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    color: #1f2937;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Arial, sans-serif;
    font-size: 14px;
    line-height: 1.55;
    word-break: break-word;
    overflow-x: hidden;
  }
  .bk-email-root {
    padding: 12px 14px;
    box-sizing: border-box;
    max-width: 100%;
    display: flow-root;
  }
  .bk-email-root > *:first-child { margin-top: 0; }
  .bk-email-root > *:last-child { margin-bottom: 0; }
  p:empty, div:empty { display: none; }
  td p:last-child { margin-bottom: 0; }
  img {
    max-width: 100%;
    height: auto;
  }
  table {
    max-width: 100% !important;
    border-collapse: collapse;
  }
  a {
    color: #1a73e8;
  }
  p {
    margin: 0 0 8px 0;
  }
  ul, ol {
    margin: 6px 0 10px 20px;
    padding: 0;
  }
  li {
    margin-bottom: 3px;
  }
  blockquote {
    border-left: 3px solid #d1d5db;
    padding-left: 12px;
    margin: 8px 0;
    color: #4b5563;
  }
</style>
</head>
<body>
  <div class="bk-email-root">${html}</div>
</body>
</html>`;
}

const STATE_OPTIONS: { value: string; label: string }[] = [
  { value: "none",        label: "State: None" },
  { value: "needs_reply", label: "State: Needs Reply" },
  { value: "awaiting",    label: "State: Awaiting" },
  { value: "done",        label: "State: Done" },
  { value: "snoozed",     label: "State: Snoozed" },
];

const STYLES = `
  .thread-detail {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    gap: 0.75rem;
  }

  .sender-top-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    flex-shrink: 0;
  }

  .sender-identity {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    min-width: 0;
    flex: 1;
  }

  .sender-pic {
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 999px;
    object-fit: cover;
    background: var(--field-fill);
    border: 1px solid var(--border);
    color: var(--text-secondary);
    font-size: 0.85rem;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .sender-text {
    min-width: 0;
    flex: 1;
  }

  .sender-name-line {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    min-width: 0;
  }

  .sender-name {
    font-size: 0.875rem;
    font-weight: 600;
    color: var(--text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .sender-email {
    font-size: 0.75rem;
    color: var(--text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    margin-top: 0.05rem;
  }

  .crm-open-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.1rem 0.45rem;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--field-fill);
    color: var(--text-primary);
    font-size: 0.68rem;
    font-weight: 500;
    cursor: pointer;
    flex-shrink: 0;
  }
  .crm-open-btn:hover {
    border-color: var(--accent);
  }

  .top-time {
    font-size: 0.75rem;
    color: var(--text-secondary);
    white-space: nowrap;
    flex-shrink: 0;
  }

  .controls-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
    flex-shrink: 0;
  }

  .state-select {
    height: 2rem;
    padding: 0 1.75rem 0 0.65rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.78rem;
    font-weight: 500;
    cursor: pointer;
    outline: none;
    appearance: none;
    background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%239ca3af' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e");
    background-repeat: no-repeat;
    background-position: right 0.5rem center;
    background-size: 0.85rem;
  }
  .state-select:focus { border-color: var(--accent); }

  .btn-action {
    height: 2rem;
    font-size: 0.78rem;
    padding: 0 0.75rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    cursor: pointer;
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    white-space: nowrap;
    transition: background 120ms ease, border-color 120ms ease;
  }
  .btn-action:hover {
    background: var(--field-fill);
    border-color: var(--text-secondary);
  }
  .btn-action:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .agent-summary-banner {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
    padding: 0.55rem 0.75rem;
    border-radius: 0.5rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    font-size: 0.78rem;
    line-height: 1.45;
    color: var(--text-secondary);
  }

  .held-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    flex-wrap: wrap;
    padding: 0.65rem 0.8rem;
    border-radius: 0.5rem;
    background: rgba(245, 158, 11, 0.12);
    border: 1px solid rgba(245, 158, 11, 0.4);
    font-size: 0.78rem;
    color: var(--text-primary);
  }

  .held-banner-text {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    font-weight: 500;
  }

  .held-banner-actions {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  .btn-reply {
    height: 2rem;
    font-size: 0.78rem;
    padding: 0 0.75rem;
    border-radius: 0.375rem;
    border: 1px solid transparent;
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    cursor: pointer;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    white-space: nowrap;
    transition: opacity 120ms ease;
  }
  .btn-reply:hover { opacity: 0.9; }

  .msg-att-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    margin-top: 0.4rem;
    padding: 0.15rem 0.5rem;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-secondary);
    font-size: 0.7rem;
  }

  /* Scrollable Email Body Box — guaranteed minimum height so reply box never crushes it */
  .messages-box {
    flex: 1 1 auto;
    min-height: 260px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 0.875rem;
    padding: 0.875rem;
    background: var(--field-fill);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
  }

  .message-bubble {
    background: transparent;
    border: none;
    border-radius: 0;
    padding: 0;
  }
  .message-bubble + .message-bubble {
    padding-top: 0.875rem;
    border-top: 1px solid var(--border);
  }

  .msg-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin-bottom: 0.5rem;
  }

  .msg-from-wrap {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    min-width: 0;
  }

  .author-chip {
    font-size: 0.625rem;
    font-weight: 700;
    padding: 0.1rem 0.4rem;
    border-radius: 4px;
    color: #fff;
    text-transform: capitalize;
    flex-shrink: 0;
  }

  .msg-from {
    font-size: 0.75rem;
    color: var(--text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .msg-time {
    font-size: 0.7rem;
    color: var(--text-secondary);
    white-space: nowrap;
    flex-shrink: 0;
  }

  .msg-body-plain {
    font-size: 0.85rem;
    color: var(--text-primary);
    line-height: 1.6;
    word-break: break-word;
    white-space: pre-wrap;
  }

  .email-frame {
    width: 100%;
    height: 48px;
    min-height: 0;
    border: none;
    border-radius: 0.375rem;
    background: #ffffff;
    display: block;
  }

  .empty-messages {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 1;
    color: var(--text-secondary);
    font-size: 0.82rem;
  }

  .loading-messages { opacity: 0.5; }

  .reply-box {
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--surface-2);
    padding: 0.75rem;
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    max-height: 44%;
    min-height: 0;
  }

  .toast-banner {
    font-size: 0.72rem;
    padding: 0.2rem 0.5rem;
    background: var(--success-soft);
    border: 1px solid rgba(16, 185, 129, 0.25);
    border-radius: 0.375rem;
    color: var(--success);
  }
`;

export const ThreadSlideOver = component$<ThreadSlideOverProps>((props) => {
  useStylesScoped$(STYLES);
  const nav = useNavigate();
  const toast = useSignal("");
  const showReply = useSignal(false);
  const draftingAi = useSignal(false);
  const extractingProp = useSignal(false);
  const releasingHeld = useSignal(false);
  const aiDraftHtml = useSignal<string | undefined>(undefined);
  const aiDraftVersion = useSignal(0);

  // Collapse inline reply composer when switching threads or closing panel
  useTask$(({ track }) => {
    const isOpen = track(() => props.open.value);
    track(() => props.thread?.id);
    if (!isOpen || props.thread?.id) {
      showReply.value = false;
      aiDraftHtml.value = undefined;
    }
  });

  const heldMessages = props.messages.filter(
    (m) => m.screen_status === "suspicious" || m.screen_status === "blocked",
  );
  const hasHeld = heldMessages.length > 0;
  const firstHeld = heldMessages[0] ?? null;

  const latestMsg = props.messages.length > 0 ? props.messages[props.messages.length - 1] : null;
  const senderName =
    props.thread?.sender_name?.trim() ||
    props.thread?.crm_contact_name?.trim() ||
    latestMsg?.from_name?.trim() ||
    props.thread?.sender_email ||
    latestMsg?.from_addr ||
    "Unknown";
  const senderEmail = props.thread?.sender_email || latestMsg?.from_addr || "";
  const headerTime = formatTs(props.thread?.last_message_at || latestMsg?.received_at || 0);
  const initial = (senderName || senderEmail || "?").trim().charAt(0).toUpperCase();

  return (
    <SlideOver
      open={props.open}
      title={props.thread?.subject ?? "Thread"}
      subtitle={props.thread ? `${props.thread.message_count} message${props.thread.message_count !== 1 ? "s" : ""}` : ""}
      width="50vw"
      onClose$={props.onClose$}
    >
      {props.thread && (
        <div class="thread-detail">
          {/* Sender header: image, name, email, and time on right end */}
          <div class="sender-top-bar">
            <div class="sender-identity">
              {props.thread.sender_avatar_url ? (
                <img
                  src={props.thread.sender_avatar_url}
                  alt={senderName}
                  width={36}
                  height={36}
                  class="sender-pic"
                />
              ) : (
                <div class="sender-pic">{initial}</div>
              )}
              <div class="sender-text">
                <div class="sender-name-line">
                  <span class="sender-name">{senderName}</span>
                  {props.thread.crm_contact_id && (
                    <button
                      type="button"
                      class="crm-open-btn"
                      title="Open in CRM"
                      onClick$={() => {
                        const cid = props.thread?.crm_contact_id;
                        if (!cid) return;
                        window.sessionStorage.setItem("__bk_view_contact_id", cid);
                        window.sessionStorage.setItem("__bk_last_view_contact_id", cid);
                        nav(`/dashboard/crm/default/?id=${encodeURIComponent(cid)}`);
                      }}
                    >
                      CRM
                      <LuExternalLink style="width:0.68rem;height:0.68rem;" />
                    </button>
                  )}
                </div>
                {senderEmail && senderEmail.toLowerCase() !== senderName.toLowerCase() && (
                  <div class="sender-email">{senderEmail}</div>
                )}
              </div>
            </div>
            {headerTime && <span class="top-time">{headerTime}</span>}
          </div>

          {/* AI Summary & Screening Gate Banners */}
          {props.thread.agent_summary && (
            <div class="agent-summary-banner">
              <LuSparkles style="width:0.85rem;height:0.85rem;flex-shrink:0;margin-top:0.1rem;color:var(--accent);" />
              <span>{props.thread.agent_summary}</span>
            </div>
          )}

          {firstHeld && (
            <div class="held-banner">
              <div class="held-banner-text">
                <LuShieldAlert style="width:0.9rem;height:0.9rem;color:#d97706;flex-shrink:0;" />
                <span>
                  Held ({firstHeld.screen_status}): AI drafting is paused until reviewed.
                </span>
              </div>
              <div class="held-banner-actions">
                <button
                  type="button"
                  class="btn-action"
                  disabled={releasingHeld.value}
                  onClick$={async () => {
                    releasingHeld.value = true;
                    try {
                      await inboxReleaseHeld(firstHeld.id);
                      toast.value = "Message released.";
                      await props.onRefresh$?.();
                    } catch (e: any) {
                      toast.value = e?.message || "Failed to release held message.";
                    } finally {
                      releasingHeld.value = false;
                    }
                  }}
                >
                  Release
                </button>
                <button
                  type="button"
                  class="btn-action"
                  disabled={releasingHeld.value}
                  onClick$={async () => {
                    releasingHeld.value = true;
                    try {
                      await inboxAddAddressRule({
                        mailboxId: firstHeld.mailbox_id,
                        pattern: firstHeld.from_addr,
                        direction: "in",
                        action: "block",
                        reason: "policy",
                        source: "manual",
                      });
                      await inboxReleaseHeld(firstHeld.id).catch(() => {});
                      toast.value = `Blocked sender ${firstHeld.from_addr}`;
                      await props.onRefresh$?.();
                    } catch (e: any) {
                      toast.value = e?.message || "Failed to block sender.";
                    } finally {
                      releasingHeld.value = false;
                    }
                  }}
                >
                  Block Sender
                </button>
              </div>
            </div>
          )}

          {/* State & quick actions — no divider below */}
          <div class="controls-row">
            <button
              type="button"
              class="btn-reply"
              onClick$={() => { showReply.value = !showReply.value; }}
            >
              <LuReply style="width:0.85rem;height:0.85rem;" stroke-width="1.5" />
              {showReply.value ? "Close Reply" : "Reply"}
            </button>

            <button
              type="button"
              class="btn-action"
              disabled={hasHeld || draftingAi.value}
              title={hasHeld ? "Release held message before AI drafting" : "Generate grounded AI draft"}
              onClick$={async () => {
                if (!props.thread?.id) return;
                draftingAi.value = true;
                try {
                  const res = await inboxDraftWithAgent(props.thread.id);
                  const escHtml = res.body
                    .replace(/&/g, "&amp;")
                    .replace(/</g, "&lt;")
                    .replace(/>/g, "&gt;")
                    .split(/\n{2,}/)
                    .map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`)
                    .join("");
                  aiDraftHtml.value = escHtml;
                  aiDraftVersion.value += 1;
                  showReply.value = true;
                  toast.value = "AI draft saved to composer.";
                  await props.onRefresh$?.();
                } catch (e: any) {
                  toast.value = e?.message || "Failed to draft with AI.";
                } finally {
                  draftingAi.value = false;
                }
              }}
            >
              <LuSparkles style="width:0.82rem;height:0.82rem;" />
              {draftingAi.value ? "Drafting…" : "Draft with AI"}
            </button>

            <button
              type="button"
              class="btn-action"
              disabled={hasHeld || extractingProp.value}
              title={hasHeld ? "Release held message before scanning" : "Extract Shop bill, sales invoice, or CRM deal into Review"}
              onClick$={async () => {
                if (!props.thread?.id) return;
                extractingProp.value = true;
                try {
                  const res = await inboxExtractProposalsNow(props.thread.id);
                  toast.value = res.proposals_queued > 0
                    ? `Queued ${res.proposals_queued} proposal(s) in Review.`
                    : "No bill or deal signal detected in this thread.";
                  await props.onRefresh$?.();
                } catch (e: any) {
                  toast.value = e?.message || "Failed to extract proposals.";
                } finally {
                  extractingProp.value = false;
                }
              }}
            >
              {extractingProp.value ? "Scanning…" : "Extract Bill / Deal"}
            </button>

            <select
              class="state-select"
              aria-label="Thread state"
              value={props.thread.state || "none"}
              onChange$={(e) => props.onStateChange$((e.target as HTMLSelectElement).value)}
            >
              {STATE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            {props.onMoveFolder$ && (
              <>
                <button
                  type="button"
                  class="btn-action"
                  onClick$={() => props.onMoveFolder$!("spam")}
                >
                  Spam
                </button>
                <button
                  type="button"
                  class="btn-action"
                  onClick$={() => props.onMoveFolder$!("trash")}
                >
                  Trash
                </button>
              </>
            )}

            {props.thread.category !== "cold_email" && (
              <>
                <button
                  type="button"
                  class="btn-action"
                  onClick$={async () => {
                    if (!props.thread) return;
                    await safeInvoke<void>("inbox_mark_cold_email", { threadId: props.thread.id }, undefined, 1500)
                      .catch(() => {});
                    if (props.onClose$) props.onClose$();
                  }}
                >
                  Cold Email
                </button>
                <button
                  type="button"
                  class="btn-action"
                  onClick$={async () => {
                    if (!props.thread) return;
                    const last = props.messages[props.messages.length - 1];
                    if (!last) return;
                    const url = await safeInvoke<string>("inbox_unsubscribe", { messageId: last.id }, "", 1500)
                      .catch(() => "");
                    if (url) {
                      try { await openUrl(url); } catch { /* ignore */ }
                    }
                    toast.value = "Unsubscribe request sent";
                    setTimeout(() => { toast.value = ""; }, 3000);
                  }}
                >
                  Unsubscribe
                </button>
              </>
            )}
            {toast.value && <span class="toast-banner">{toast.value}</span>}
          </div>

          {/* Scrollable Email Body Box */}
          <div class={`messages-box${props.loadingMessages ? " loading-messages" : ""}`}>
            {props.messages.length === 0 && !props.loadingMessages && (
              <div class="empty-messages">No messages loaded</div>
            )}
            {props.messages.map((msg) => {
              const safeHtml = sanitizeEmailHtml(msg.body_html);
              return (
                <div key={msg.id} class="message-bubble">
                  <div class="msg-header">
                    <div class="msg-from-wrap">
                      <span
                        class="author-chip"
                        style={{ background: AUTHOR_COLORS[msg.author] ?? "#6B7280" }}
                      >
                        {msg.author}
                      </span>
                      <span class="msg-from">
                        {msg.from_name ? `${msg.from_name} <${msg.from_addr}>` : msg.from_addr}
                      </span>
                    </div>
                    <span class="msg-time">{formatTs(msg.received_at || msg.created_at)}</span>
                  </div>
                  {safeHtml ? (
                    <iframe
                      class="email-frame"
                      title={msg.subject || "Email content"}
                      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                      srcdoc={buildEmailSrcDoc(safeHtml)}
                      onLoad$={(_, el) => {
                        const frame = el as HTMLIFrameElement;
                        const resizeFrame = () => {
                          try {
                            const doc = frame.contentDocument;
                            const root = doc?.querySelector(".bk-email-root") as HTMLElement | null;
                            if (!doc || !root) return;
                            frame.style.height = "1px";
                            const h = Math.ceil(root.scrollHeight || doc.body?.scrollHeight || 48);
                            frame.style.height = `${Math.min(Math.max(h + 4, 48), 2400)}px`;
                          } catch {
                            // ignore cross-origin restrictions
                          }
                        };
                        resizeFrame();
                        setTimeout(resizeFrame, 150);
                      }}
                    />
                  ) : (
                    <div class="msg-body-plain selectable">
                      {msg.body_text ?? msg.snippet ?? msg.subject ?? "(empty)"}
                    </div>
                  )}
                  {Boolean(msg.has_attachments) && (
                    <div class="msg-att-pill">
                      <LuPaperclip style="width:0.7rem;height:0.7rem;" />
                      Attachment included
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Bottom Rich Reply Box — shown only when Reply is clicked */}
          {showReply.value && (
            <div class="reply-box">
              <EmailRichEditor
                key={`reply-${aiDraftVersion.value}`}
                initialHtml={aiDraftHtml.value}
                placeholder="Write a reply…"
                sendLabel="Reply"
                compact
                minHeight="76px"
                maxHeight="180px"
                showExpand={Boolean(props.onExpandReply$)}
                onExpand$={props.onExpandReply$}
                onDiscard$={() => { showReply.value = false; }}
                onSubmit$={(payload) => {
                  props.onReply$({
                    text: payload.text,
                    html: payload.html,
                    mode: payload.mode,
                    sendAfter: payload.sendAfter,
                    attachments: payload.attachments,
                  });
                  showReply.value = false;
                }}
              />
            </div>
          )}
        </div>
      )}
    </SlideOver>
  );
});

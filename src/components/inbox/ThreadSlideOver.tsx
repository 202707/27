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
  useVisibleTask$,
  useStylesScoped$,
  type PropFunction,
  type Signal,
} from "@builder.io/qwik";
import { useNavigate } from "@builder.io/qwik-city";
import { formatSendErrorWarning } from "~/lib/send-warning";
import {
  LuExternalLink,
  LuReply,
  LuPaperclip,
  LuSparkles,
  LuShieldAlert,
  LuFileText,
  LuDownload,
  LuLink,
  LuCheck,
  LuSend,
  LuPencil,
  LuTrash2,
  LuAlertTriangle,
  LuSnowflake,
  LuBan,
  LuUndo2,
  LuMaximize2,
  LuMinimize2,
} from "@qwikest/icons/lucide";
import { openUrl } from "@tauri-apps/plugin-opener";
import { SlideOver } from "../SlideOver";
import type { InboxThread, InboxMessage, InboxMeetingBrief } from "../../lib/types";
import {
  inboxAddAddressRule,
  inboxDraftWithAgent,
  inboxExtractProposalsNow,
  inboxReleaseHeld,
  inboxAutoFileThreadAttachments,
  inboxGenerateMeetingBrief,
  inboxListThreadAttachments,
  inboxDownloadAttachment,
  inboxCreateAttachmentShareLink,
} from "../../lib/ipc";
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
  onEditDraft$?: PropFunction<(draft: InboxMessage) => void | Promise<void>>;
  onSendDraft$?: PropFunction<(draft: InboxMessage) => void | Promise<void>>;
  onDeleteDraft$?: PropFunction<(draft: InboxMessage) => void | Promise<void>>;
  onClose$?: PropFunction<() => void>;
  onRefresh$?: PropFunction<() => void>;
}

const AUTHOR_COLORS: Record<string, string> = {
  external: "#6366F1",
  human: "#10B981",
  agent: "#0A7BC7",
  rule: "#F59E0B",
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
  .bk-quote-details {
    margin-top: 8px;
  }
  .bk-quote-toggle {
    list-style: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 16px;
    padding: 0 7px;
    border-radius: 999px;
    border: 1px solid #d1d5db;
    background: #f3f4f6;
    color: #4b5563;
    font-size: 11px;
    line-height: 1;
    letter-spacing: 1px;
    cursor: pointer;
    user-select: none;
  }
  .bk-quote-toggle:hover {
    background: #e5e7eb;
    color: #111827;
  }
  .bk-quote-toggle::-webkit-details-marker {
    display: none;
  }
  .bk-quote-body {
    margin-top: 8px;
  }
</style>
</head>
<body>
  <div class="bk-email-root">${html}</div>
</body>
</html>`;
}

const QUOTE_CONTAINER_SELECTOR =
  '.gmail_quote_container, .gmail_quote, blockquote.gmail_quote, blockquote[type="cite"], #divRplyFwdMsg, .yahoo_quoted, #appendonsend';
const QUOTE_ATTR_LINE_RE =
  /^(?:On\s+(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun|\d{1,4})[\s\S]{5,260}wrote:\s*|-{2,}\s*Original Message\s*-{2,}\s*)$/i;

/** Splits plain-text email body into fresh reply text and trailing quoted history. */
function splitQuotedPlainText(raw: string): { main: string; quoted: string } {
  const cleaned = raw.replace(/\u1427\s*\n?/g, "");
  const lines = cleaned.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (
      /^On\s+(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun|\d{1,4}).+wrote:\s*$/i.test(t) ||
      /^-{2,}\s*Original Message\s*-{2,}\s*$/i.test(t) ||
      (i > 0 && t.startsWith(">") && lines.slice(i).every((l) => !l.trim() || l.trim().startsWith(">")))
    ) {
      const main = lines.slice(0, i).join("\n").trimEnd();
      const quoted = lines.slice(i).join("\n").trim();
      if (main && quoted) return { main, quoted };
      break;
    }
  }
  return { main: cleaned, quoted: "" };
}

/**
 * Collapses quoted reply history inside a rendered email iframe behind a
 * Gmail-style `•••` pill toggle and re-runs `onToggle` when expanded/collapsed.
 */
function collapseEmailIframeQuotes(doc: Document, onToggle: () => void): void {
  const root = doc.querySelector(".bk-email-root") as HTMLElement | null;
  if (!root || root.dataset.bkQuoteDone === "1") return;
  root.dataset.bkQuoteDone = "1";

  // Remove Gmail's invisible-until-copied quote marker (`ᐧ`, U+1427)
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const toTrim: Text[] = [];
  let curNode = walker.nextNode();
  while (curNode) {
    const txt = curNode as Text;
    if (txt.nodeValue && txt.nodeValue.includes("\u1427")) {
      toTrim.push(txt);
    }
    curNode = walker.nextNode();
  }
  for (const txt of toTrim) {
    txt.nodeValue = (txt.nodeValue ?? "").replace(/\u1427/g, "").trimEnd();
  }

  let quoteTarget: HTMLElement | null = null;
  const candidates = Array.from(root.querySelectorAll(QUOTE_CONTAINER_SELECTOR)) as HTMLElement[];
  for (const el of candidates) {
    const parentMatch = el.parentElement?.closest(QUOTE_CONTAINER_SELECTOR);
    if (!parentMatch) {
      quoteTarget = el;
      break;
    }
  }

  if (!quoteTarget) {
    const blocks = Array.from(root.querySelectorAll("div, p, span, blockquote")) as HTMLElement[];
    for (const el of blocks) {
      const txt = (el.textContent ?? "").trim();
      if (!txt || txt.length > 320 || !QUOTE_ATTR_LINE_RE.test(txt)) continue;
      if (el.parentElement) {
        const wrapper = doc.createElement("div");
        wrapper.className = "gmail_quote";
        const parent = el.parentElement;
        parent.insertBefore(wrapper, el);
        let sib: ChildNode | null = el;
        while (sib) {
          const next: ChildNode | null = sib.nextSibling;
          wrapper.appendChild(sib);
          sib = next;
        }
        quoteTarget = wrapper;
        break;
      }
    }
  }

  if (!quoteTarget || !quoteTarget.parentNode) return;
  const quoteText = (quoteTarget.textContent ?? "").trim();
  if (!quoteText) return;

  // Strip stray empty <br> or attribution wrapper immediately preceding the quote
  let prev = quoteTarget.previousSibling;
  while (prev) {
    const isEmptyText = prev.nodeType === Node.TEXT_NODE && !(prev.textContent ?? "").trim();
    const isBr = prev.nodeType === Node.ELEMENT_NODE && (prev as HTMLElement).tagName === "BR";
    const isEmptyEl =
      prev.nodeType === Node.ELEMENT_NODE &&
      !(prev as HTMLElement).textContent?.trim() &&
      !(prev as HTMLElement).querySelector("img");
    if (isEmptyText || isBr || isEmptyEl) {
      const drop = prev;
      prev = prev.previousSibling;
      drop.parentNode?.removeChild(drop);
    } else {
      break;
    }
  }

  const details = doc.createElement("details");
  details.className = "bk-quote-details";
  const summary = doc.createElement("summary");
  summary.className = "bk-quote-toggle";
  summary.title = "Show trimmed content";
  summary.textContent = "•••";
  const body = doc.createElement("div");
  body.className = "bk-quote-body";

  quoteTarget.parentNode.insertBefore(details, quoteTarget);
  body.appendChild(quoteTarget);
  details.appendChild(summary);
  details.appendChild(body);
  const triggerResize = () => {
    onToggle();
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => onToggle());
    }
    setTimeout(onToggle, 40);
  };
  details.addEventListener("toggle", triggerResize);
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => onToggle());
    ro.observe(root);
  }
}

const STATE_OPTIONS: { value: string; label: string }[] = [
  { value: "none", label: "State: None" },
  { value: "needs_reply", label: "State: Needs Reply" },
  { value: "awaiting", label: "State: Awaiting" },
  { value: "done", label: "State: Done" },
  { value: "snoozed", label: "State: Snoozed" },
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
    height: 1.75rem;
    padding: 0 1.5rem 0 0.45rem;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.7rem;
    font-weight: 500;
    cursor: pointer;
    outline: none;
    appearance: none;
    transition: all 0.15s ease;
    background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%239ca3af' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e");
    background-repeat: no-repeat;
    background-position: right 0.35rem center;
    background-size: 0.7rem;
  }
  .state-select:hover {
    background-color: var(--surface-3);
    border-color: var(--border-hover, var(--border));
  }
  .state-select:focus { border-color: var(--accent, #3b82f6); }

  .btn-action {
    position: relative;
    height: 1.75rem;
    font-size: 0.7rem;
    padding: 0 0.45rem;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    cursor: pointer;
    font-weight: 500;
    display: inline-flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    flex-wrap: nowrap;
    gap: 0.25rem;
    white-space: nowrap;
    line-height: 1.2;
    transition: all 0.15s ease;
  }
  .btn-action :global(svg) {
    color: var(--text-secondary);
    flex-shrink: 0;
  }
  .btn-action:hover {
    background: var(--surface-3);
    color: var(--text-primary);
    border-color: var(--border-hover, var(--border));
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

  .msg-att-list {
    margin-top: 0.5rem;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .msg-att-card {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    padding: 0.45rem 0.6rem;
    border-radius: 0.45rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
  }

  .msg-att-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .msg-att-meta {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    min-width: 0;
    font-size: 0.75rem;
    color: var(--text-primary);
  }

  .msg-att-name {
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 14rem;
  }

  .msg-att-sub {
    font-size: 0.68rem;
    color: var(--text-secondary);
    white-space: nowrap;
  }

  .msg-att-actions {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    flex-wrap: wrap;
  }

  .msg-att-select {
    font-size: 0.68rem;
    padding: 0.18rem 0.3rem;
    border-radius: 0.35rem;
    border: 1px solid var(--border);
    background: var(--field-fill);
    color: var(--text-primary);
  }

  .msg-att-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.22rem;
    font-size: 0.68rem;
    font-weight: 500;
    padding: 0.2rem 0.48rem;
    border-radius: 0.35rem;
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text-primary);
    cursor: pointer;
    white-space: nowrap;
  }
  .msg-att-btn:hover:not(:disabled) {
    border-color: var(--accent);
  }
  .msg-att-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .msg-att-expiry {
    font-size: 0.68rem;
    color: var(--text-secondary);
  }

  /* Scrollable Email Body Box — guaranteed minimum height so reply box never crushes it */
  .messages-box {
    flex: 1 1 auto;
    min-height: 260px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0;
    background: transparent;
    border: none;
    border-radius: 0;
  }

  .message-bubble {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    padding: 0.875rem;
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

  .quote-dots-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 1rem;
    padding: 0 0.45rem;
    margin-top: 0.45rem;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-secondary);
    font-size: 0.68rem;
    line-height: 1;
    letter-spacing: 0.08em;
    cursor: pointer;
  }
  .quote-dots-btn:hover {
    background: var(--border);
    color: var(--text-primary);
  }
  .msg-body-quoted {
    margin-top: 0.45rem;
    padding-left: 0.7rem;
    border-left: 2px solid var(--border);
    font-size: 0.8rem;
    color: var(--text-secondary);
    line-height: 1.55;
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

  .draft-inline-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    flex-wrap: wrap;
    margin-bottom: 0.5rem;
    padding: 0.38rem 0.6rem;
    border-radius: 0.4rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    font-size: 0.72rem;
    color: var(--text-secondary);
  }
  .send-warning-banner {
    margin-bottom: 0.5rem;
    padding: 0.45rem 0.65rem;
    border-radius: 0.4rem;
    border: 1px solid rgba(217, 119, 6, 0.38);
    background: rgba(245, 158, 11, 0.1);
    color: var(--text-primary);
    font-size: 0.75rem;
    line-height: 1.4;
  }
  .draft-inline-actions {
    display: flex;
    align-items: center;
    gap: 0.35rem;
  }
`;

function formatDraftRecipients(rawJson?: string | null): string {
  if (!rawJson) return "(no recipients)";
  try {
    const parsed = JSON.parse(rawJson);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((x) => String(x).trim()).filter(Boolean).join(", ");
    }
  } catch {
    // fallback raw
  }
  return rawJson.trim() || "(no recipients)";
}

function formatAttachmentBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatShareExpiry(epochSec: number): string {
  if (!epochSec) return "";
  try {
    return new Date(epochSec * 1000).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export const ThreadSlideOver = component$<ThreadSlideOverProps>((props) => {
  useStylesScoped$(STYLES);
  const nav = useNavigate();
  const toast = useSignal("");
  const showReply = useSignal(false);
  const draftingAi = useSignal(false);
  const extractingProp = useSignal(false);
  const autoFiling = useSignal(false);
  const briefing = useSignal(false);
  const meetingBrief = useSignal<InboxMeetingBrief | null>(null);
  const releasingHeld = useSignal(false);
  const aiDraftHtml = useSignal<string | undefined>(undefined);
  const aiDraftVersion = useSignal(0);
  const threadAttachments = useSignal<
    Array<{
      id: string;
      message_id: string;
      filename: string;
      content_type: string;
      size_bytes: number;
      is_inline: boolean;
      storage: string;
      r2_key?: string | null;
      created_at: number;
    }>
  >([]);
  const shareLinks = useSignal<
    Record<string, { url: string; expires_in_days: number; expires_at: number }>
  >({});
  const shareExpiryDays = useSignal<number>(7);
  const busyAttId = useSignal<string | null>(null);
  const sendingDraftId = useSignal<string | null>(null);
  const sendingReply = useSignal(false);
  const widePanel = useSignal(false);
  const expandedPlainQuotes = useSignal<Record<string, boolean>>({});

  // Collapse inline reply composer when switching threads or closing panel
  useTask$(({ track }) => {
    const isOpen = track(() => props.open.value);
    track(() => props.thread?.id);
    if (!isOpen || props.thread?.id) {
      showReply.value = false;
      aiDraftHtml.value = undefined;
      meetingBrief.value = null;
      threadAttachments.value = [];
      shareLinks.value = {};
      busyAttId.value = null;
      sendingReply.value = false;
    }
  });

  // Load persisted attachment metadata (R2 & provider-held) for the active thread
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const isOpen = track(() => props.open.value);
    const tid = track(() => props.thread?.id);
    if (typeof window === "undefined" || !isOpen || !tid) return;
    try {
      threadAttachments.value = await inboxListThreadAttachments(tid);
    } catch {
      threadAttachments.value = [];
    }
  });

  const heldMessages = props.messages.filter(
    (m) => m.screen_status === "suspicious" || m.screen_status === "blocked",
  );
  const hasHeld = heldMessages.length > 0;
  const firstHeld = heldMessages[0] ?? null;

  const draftMessages = props.messages.filter(
    (m) => m.direction === "out" && m.send_status === "draft",
  );
  const latestDraft = draftMessages.length > 0 ? draftMessages[draftMessages.length - 1] : null;
  const isDraftOnlyThread =
    props.messages.length > 0 && draftMessages.length === props.messages.length;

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
      width={widePanel.value ? "min(92vw, 1120px)" : "56vw"}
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

          {meetingBrief.value && (
            <div class="agent-summary-banner" style="flex-direction:column;align-items:flex-start;gap:0.35rem;white-space:pre-line;">
              <div style="display:flex;align-items:center;justify-content:space-between;width:100%;font-weight:600;">
                <span>{meetingBrief.value.title}</span>
                <button
                  type="button"
                  style="border:none;background:none;color:var(--text-secondary);cursor:pointer;font-size:0.75rem;"
                  onClick$={() => { meetingBrief.value = null; }}
                >
                  Dismiss
                </button>
              </div>
              <span style="font-size:0.78rem;line-height:1.45;">{meetingBrief.value.brief}</span>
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
                      await inboxReleaseHeld(firstHeld.id).catch(() => { });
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
            {!isDraftOnlyThread && (
              <button
                type="button"
                class="btn-reply"
                onClick$={() => { showReply.value = !showReply.value; }}
              >
                <LuReply style="width:0.85rem;height:0.85rem;" stroke-width="1.5" />
                {showReply.value ? "Close Reply" : "Reply"}
              </button>
            )}

            {latestDraft && props.onEditDraft$ && (
              <button
                type="button"
                class={isDraftOnlyThread ? "btn-reply" : "btn-action"}
                onClick$={() => props.onEditDraft$!(latestDraft)}
              >
                <LuPencil style="width:0.8rem;height:0.8rem;" />
                Edit &amp; Attach Draft
              </button>
            )}

            {latestDraft && props.onSendDraft$ && (
              <button
                type="button"
                class={isDraftOnlyThread ? "btn-reply" : "btn-action"}
                disabled={sendingDraftId.value === latestDraft.id}
                onClick$={async () => {
                  sendingDraftId.value = latestDraft.id;
                  try {
                    await props.onSendDraft$!(latestDraft);
                    toast.value = "Draft sent.";
                  } catch (e: any) {
                    toast.value = typeof e === "string" ? e : (e?.message || "Failed to send draft.");
                  } finally {
                    sendingDraftId.value = null;
                  }
                }}
              >
                <LuSend style="width:0.8rem;height:0.8rem;" />
                {sendingDraftId.value === latestDraft.id ? "Sending…" : "Send Draft"}
              </button>
            )}

            {!isDraftOnlyThread && (
              <>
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
                  {extractingProp.value ? "Scanning…" : (
                    <>
                      <LuSparkles style="width:0.72rem;height:0.72rem;" />
                      Extract Bill / Deal
                    </>
                  )}
                </button>

                <button
                  type="button"
                  class="btn-action"
                  disabled={hasHeld || autoFiling.value}
                  title={
                    hasHeld
                      ? "Release held message before filing"
                      : "Auto-file clean attachments to private R2 (skips executables, archives & HTML/SVG; 10 MB/file, 50/day, 100 MB/day; not malware-scanned)"
                  }
                  onClick$={async () => {
                    if (!props.thread?.id) return;
                    autoFiling.value = true;
                    try {
                      const res = await inboxAutoFileThreadAttachments(props.thread.id);
                      const skipped: string[] = [];
                      if (res.skipped_executable) skipped.push(`${res.skipped_executable} executable skipped`);
                      if (res.skipped_oversize) skipped.push(`${res.skipped_oversize} over size limit`);
                      if (res.skipped_daily_cap) skipped.push(`${res.skipped_daily_cap} hit daily cap`);
                      const suffix = skipped.length > 0 ? ` (${skipped.join(", ")})` : "";
                      toast.value = res.copied_to_r2 > 0
                        ? `Filed ${res.copied_to_r2} attachment(s) to R2${suffix}. Attachments are not malware-scanned.`
                        : `${res.r2_attachments} in R2, ${res.provider_attachments} provider-stored${suffix}. Attachments are not malware-scanned.`;
                      await props.onRefresh$?.();
                      threadAttachments.value = await inboxListThreadAttachments(props.thread.id);
                    } catch (e: any) {
                      toast.value = typeof e === "string" ? e : (e?.message || "Failed to auto-file attachments.");
                    } finally {
                      autoFiling.value = false;
                    }
                  }}
                >
                  <LuPaperclip style="width:0.75rem;height:0.75rem;" />
                  {autoFiling.value ? "Filing…" : "Auto-File R2"}
                </button>

                <button
                  type="button"
                  class="btn-action"
                  disabled={hasHeld || briefing.value}
                  title={hasHeld ? "Release held message before generating brief" : "Generate pre-meeting brief from thread & CRM"}
                  onClick$={async () => {
                    if (!props.thread?.id) return;
                    briefing.value = true;
                    try {
                      meetingBrief.value = await inboxGenerateMeetingBrief(
                        props.thread.id,
                        props.thread.crm_contact_id ?? null,
                      );
                      toast.value = "Meeting brief generated (saved in Review -> Meeting Briefs).";
                    } catch (e: any) {
                      toast.value = typeof e === "string" ? e : (e?.message || "Failed to build meeting brief.");
                    } finally {
                      briefing.value = false;
                    }
                  }}
                >
                  <LuFileText style="width:0.75rem;height:0.75rem;" />
                  {briefing.value ? "Briefing…" : "Meeting Brief"}
                </button>
              </>
            )}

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
                  <LuAlertTriangle style="width:0.72rem;height:0.72rem;" />
                  Spam
                </button>
                <button
                  type="button"
                  class="btn-action"
                  onClick$={() => props.onMoveFolder$!("trash")}
                >
                  <LuTrash2 style="width:0.72rem;height:0.72rem;" />
                  Trash
                </button>
              </>
            )}

            {props.thread.category === "cold_email" ? (
              <button
                type="button"
                class="btn-action"
                onClick$={async () => {
                  if (!props.thread) return;
                  await safeInvoke<unknown>(
                    "inbox_mark_not_cold",
                    { threadId: props.thread.id, alsoAllowSender: false },
                    null,
                    2500
                  ).catch(() => { /* ignore */ });
                  toast.value = "Restored to Inbox";
                  setTimeout(() => { toast.value = ""; }, 2500);
                  if (props.onClose$) props.onClose$();
                }}
              >
                <LuUndo2 style="width:0.72rem;height:0.72rem;" />
                Not Cold
              </button>
            ) : (
              <>
                <button
                  type="button"
                  class="btn-action"
                  onClick$={async () => {
                    if (!props.thread) return;
                    await safeInvoke<void>("inbox_mark_cold_email", { threadId: props.thread.id }, undefined, 1500)
                      .catch(() => { /* ignore */ });
                    if (props.onClose$) props.onClose$();
                  }}
                >
                  <LuSnowflake style="width:0.72rem;height:0.72rem;" />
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
                    toast.value = url ? "Unsubscribe link ready" : "Blocked or no unsubscribe link";
                    setTimeout(() => { toast.value = ""; }, 3000);
                  }}
                >
                  <LuBan style="width:0.72rem;height:0.72rem;" />
                  Unsubscribe
                </button>
              </>
            )}
            {toast.value && <span class="toast-banner">{toast.value}</span>}
            <button
              type="button"
              class="btn-action"
              style="margin-left:auto;"
              title={widePanel.value ? "Restore compact reader width" : "Expand reader width for long emails"}
              onClick$={() => {
                widePanel.value = !widePanel.value;
              }}
            >
              {widePanel.value ? (
                <LuMinimize2 style="width:0.8rem;height:0.8rem;" />
              ) : (
                <LuMaximize2 style="width:0.8rem;height:0.8rem;" />
              )}
              {widePanel.value ? "Compact" : "Expand"}
            </button>
          </div>

          {/* Scrollable Email Body Box */}
          <div class={`messages-box${props.loadingMessages ? " loading-messages" : ""}`}>
            {props.messages.length === 0 && !props.loadingMessages && (
              <div class="empty-messages">No messages loaded</div>
            )}
            {props.messages.map((msg) => {
              const safeHtml = sanitizeEmailHtml(msg.body_html);
              const isDraftMsg = msg.direction === "out" && msg.send_status === "draft";
              const sendWarning = msg.direction === "out" ? formatSendErrorWarning(msg.send_error) : null;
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
                  {sendWarning && (
                    <div class="send-warning-banner">
                      {sendWarning}
                    </div>
                  )}
                  {isDraftMsg && (
                    <div class="draft-inline-bar">
                      <span>
                        <strong>Draft</strong> · To: {formatDraftRecipients(msg.to_addrs)}
                      </span>
                      <div class="draft-inline-actions">
                        {props.onEditDraft$ && (
                          <button
                            type="button"
                            class="msg-att-btn"
                            onClick$={() => props.onEditDraft$!(msg)}
                          >
                            <LuPencil style="width:0.68rem;height:0.68rem;" />
                            Edit / Attach
                          </button>
                        )}
                        {props.onSendDraft$ && (
                          <button
                            type="button"
                            class="msg-att-btn"
                            disabled={sendingDraftId.value === msg.id}
                            onClick$={async () => {
                              sendingDraftId.value = msg.id;
                              try {
                                await props.onSendDraft$!(msg);
                                toast.value = "Draft sent.";
                              } catch (e: any) {
                                toast.value =
                                  typeof e === "string"
                                    ? e
                                    : (e?.message || "Failed to send draft.");
                              } finally {
                                sendingDraftId.value = null;
                              }
                            }}
                          >
                            <LuSend style="width:0.68rem;height:0.68rem;" />
                            {sendingDraftId.value === msg.id ? "Sending…" : "Send Now"}
                          </button>
                        )}
                        {props.onDeleteDraft$ && (
                          <button
                            type="button"
                            class="msg-att-btn"
                            title="Delete only this draft"
                            disabled={sendingDraftId.value === msg.id}
                            style="color:#ef4444;"
                            onClick$={async () => {
                              sendingDraftId.value = msg.id;
                              try {
                                await props.onDeleteDraft$!(msg);
                                toast.value = "Draft deleted.";
                              } catch (e: any) {
                                toast.value =
                                  typeof e === "string"
                                    ? e
                                    : (e?.message || "Failed to delete draft.");
                              } finally {
                                sendingDraftId.value = null;
                              }
                            }}
                          >
                            <LuTrash2 style="width:0.68rem;height:0.68rem;" />
                            Delete Draft
                          </button>
                        )}
                      </div>
                    </div>
                  )}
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
                            const rectH = root.getBoundingClientRect().height;
                            const h = Math.ceil(
                              Math.max(root.scrollHeight || 0, doc.body?.scrollHeight || 0, rectH || 48)
                            );
                            frame.style.height = `${Math.min(Math.max(h + 10, 48), 8000)}px`;
                          } catch {
                            // ignore cross-origin restrictions
                          }
                        };
                        try {
                          if (frame.contentDocument) {
                            collapseEmailIframeQuotes(frame.contentDocument, resizeFrame);
                          }
                        } catch {
                          // ignore cross-origin restrictions
                        }
                        resizeFrame();
                        setTimeout(resizeFrame, 150);
                      }}
                    />
                  ) : (
                    (() => {
                      const rawText = msg.body_text ?? msg.snippet ?? msg.subject ?? "(empty)";
                      const { main, quoted } = splitQuotedPlainText(rawText);
                      const isExpanded = Boolean(expandedPlainQuotes.value[msg.id]);
                      return (
                        <div>
                          <div class="msg-body-plain selectable">{main}</div>
                          {quoted && (
                            <>
                              <button
                                type="button"
                                class="quote-dots-btn"
                                title={isExpanded ? "Hide trimmed content" : "Show trimmed content"}
                                aria-expanded={isExpanded}
                                onClick$={() => {
                                  expandedPlainQuotes.value = {
                                    ...expandedPlainQuotes.value,
                                    [msg.id]: !isExpanded,
                                  };
                                }}
                              >
                                •••
                              </button>
                              {isExpanded && (
                                <div class="msg-body-quoted selectable">{quoted}</div>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })()
                  )}
                  {(() => {
                    const msgAtts = threadAttachments.value.filter(
                      (a) => a.message_id === msg.id,
                    );
                    if (msgAtts.length === 0) {
                      if (!msg.has_attachments) return null;
                      return (
                        <div
                          class="msg-att-pill"
                          title="Attachments are not malware-scanned. Auto-file skips executable types (max 10 MB/file, 50/day)."
                        >
                          <LuPaperclip style="width:0.7rem;height:0.7rem;" />
                          Attachment included · Not malware-scanned
                        </div>
                      );
                    }
                    return (
                      <div class="msg-att-list">
                        {msgAtts.map((att) => {
                          const linkInfo = shareLinks.value[att.id];
                          const isR2 = att.storage === "r2";
                          const isBusy = busyAttId.value === att.id;
                          return (
                            <div
                              key={att.id}
                              class="msg-att-card"
                              title="Attachments are not malware-scanned. Stored privately — share links expire automatically."
                            >
                              <div class="msg-att-row">
                                <div class="msg-att-meta">
                                  <LuPaperclip style="width:0.72rem;height:0.72rem;flex-shrink:0;" />
                                  <span class="msg-att-name">{att.filename}</span>
                                  <span class="msg-att-sub">
                                    {formatAttachmentBytes(att.size_bytes)} ·{" "}
                                    {isR2 ? "Private R2" : "Provider"} · Not scanned
                                  </span>
                                </div>
                                <div class="msg-att-actions">
                                  <button
                                    type="button"
                                    class="msg-att-btn"
                                    disabled={isBusy}
                                    onClick$={async () => {
                                      busyAttId.value = att.id;
                                      try {
                                        const res = await inboxDownloadAttachment(att.id);
                                        const bin = atob(res.data_base64);
                                        const bytes = new Uint8Array(bin.length);
                                        for (let i = 0; i < bin.length; i++) {
                                          bytes[i] = bin.charCodeAt(i);
                                        }
                                        const blob = new Blob([bytes], {
                                          type: res.content_type || "application/octet-stream",
                                        });
                                        const href = URL.createObjectURL(blob);
                                        const a = document.createElement("a");
                                        a.href = href;
                                        a.download = res.filename || att.filename;
                                        document.body.appendChild(a);
                                        a.click();
                                        a.remove();
                                        URL.revokeObjectURL(href);
                                        toast.value = `Downloaded ${res.filename}.`;
                                      } catch (e: any) {
                                        toast.value =
                                          typeof e === "string"
                                            ? e
                                            : (e?.message || "Failed to download attachment.");
                                      } finally {
                                        busyAttId.value = null;
                                      }
                                    }}
                                  >
                                    <LuDownload style="width:0.7rem;height:0.7rem;" />
                                    Download
                                  </button>
                                  {isR2 && (
                                    <>
                                      <select
                                        class="msg-att-select"
                                        aria-label="Share link expiry"
                                        value={String(shareExpiryDays.value)}
                                        onChange$={(e) => {
                                          const n = Number(
                                            (e.target as HTMLSelectElement).value,
                                          );
                                          if (Number.isFinite(n)) shareExpiryDays.value = n;
                                        }}
                                      >
                                        <option value="1">1d</option>
                                        <option value="7">7d</option>
                                        <option value="14">14d</option>
                                        <option value="30">30d</option>
                                      </select>
                                      <button
                                        type="button"
                                        class="msg-att-btn"
                                        disabled={isBusy}
                                        title="Generate a temporary signed R2 download link (default 7 days, max 30 days)"
                                        onClick$={async () => {
                                          busyAttId.value = att.id;
                                          try {
                                            const res =
                                              await inboxCreateAttachmentShareLink(
                                                att.id,
                                                shareExpiryDays.value,
                                              );
                                            if (navigator.clipboard?.writeText) {
                                              await navigator.clipboard.writeText(res.url);
                                            }
                                            shareLinks.value = {
                                              ...shareLinks.value,
                                              [att.id]: {
                                                url: res.url,
                                                expires_in_days: res.expires_in_days,
                                                expires_at: res.expires_at,
                                              },
                                            };
                                            toast.value = `Signed share link copied (expires in ${res.expires_in_days}d on ${formatShareExpiry(res.expires_at)}).`;
                                          } catch (e: any) {
                                            toast.value =
                                              typeof e === "string"
                                                ? e
                                                : (e?.message || "Failed to create share link.");
                                          } finally {
                                            busyAttId.value = null;
                                          }
                                        }}
                                      >
                                        {linkInfo ? (
                                          <LuCheck style="width:0.7rem;height:0.7rem;" />
                                        ) : (
                                          <LuLink style="width:0.7rem;height:0.7rem;" />
                                        )}
                                        {linkInfo ? "Copied link" : "Copy share link"}
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                              {linkInfo && (
                                <div class="msg-att-expiry">
                                  Signed download link copied · Expires{" "}
                                  {formatShareExpiry(linkInfo.expires_at)} ({linkInfo.expires_in_days}d, max 30d)
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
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
                busy={sendingReply.value}
                compact
                minHeight="76px"
                maxHeight="180px"
                showExpand={Boolean(props.onExpandReply$)}
                onExpand$={props.onExpandReply$}
                onDiscard$={() => { showReply.value = false; }}
                onSubmit$={async (payload) => {
                  if (sendingReply.value) return false;
                  sendingReply.value = true;
                  try {
                    await props.onReply$({
                      text: payload.text,
                      html: payload.html,
                      mode: payload.mode,
                      sendAfter: payload.sendAfter,
                      attachments: payload.attachments,
                    });
                    showReply.value = false;
                    toast.value =
                      payload.mode === "draft"
                        ? "Reply draft saved."
                        : payload.mode === "schedule"
                          ? "Reply scheduled."
                          : "Reply sent.";
                    return true;
                  } catch (e: any) {
                    toast.value = typeof e === "string" ? e : (e?.message || "Failed to send reply.");
                    return false;
                  } finally {
                    sendingReply.value = false;
                  }
                }}
              />
            </div>
          )}
        </div>
      )}
    </SlideOver>
  );
});

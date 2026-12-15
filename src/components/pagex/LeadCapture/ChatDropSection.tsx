// src/components/pagex/LeadCapture/ChatDropSection.tsx
//
// WHAT: Conversational chat-style Lead Capture / Resource Unlocker section.
//       Supports `?resource=<slug>` (or `?drop=<slug>`) query routing so links
//       like `https://domain.ai/drops?resource=best-hermes-use-cases` render
//       the exact matching message bubble, preview image, and unlock link.
//       On `Get access →`, triggers a birthday sparkle / confetti burst from
//       the top, saves the subscriber email, and reveals the unlocked chat reply.

import { component$, useSignal, useStylesScoped$, $, type QRL } from "@builder.io/qwik";
import { useLocation } from "@builder.io/qwik-city";
import { getYouTubeEmbedId, normalizePostUrl } from "./skill-drop-shared";

export interface ChatDropResourceItem {
  slug?: string;
  postUrl?: string;
  title?: string;
  message?: string;
  imageUrl?: string;
  linkLabel?: string;
  linkUrl?: string;
  emailPromptOverride?: string;
}

export interface ChatDropSectionProps {
  data: any;
  order: number;
  previewMode?: boolean;
  editable?: boolean;
  pageShareBaseUrl?: string;
  onSubscribeEmail$?: QRL<(email: string) => Promise<void> | void>;
}

export const slugifyResourceKey = (raw?: string): string => {
  if (!raw || typeof raw !== "string") return "";
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
};

export const ChatDropDefaultResources: ChatDropResourceItem[] = [
  {
    slug: "best-hermes-use-cases",
    postUrl: "",
    title: "Best Hermes Use Cases",
    message: "You must've seen my video. See the Hermes use cases we talked about below.",
    imageUrl: "",
    linkLabel: "Click here for the use cases",
    linkUrl: "#best-hermes-use-cases",
    emailPromptOverride: "",
  },
  {
    slug: "ai-creator-playbook",
    postUrl: "",
    title: "AI Creator Playbook",
    message: "Here is the exact creator workflow, prompts, and stack we walked through.",
    imageUrl: "",
    linkLabel: "Click here for the playbook",
    linkUrl: "#ai-creator-playbook",
    emailPromptOverride: "",
  },
];

export const ChatDropSectionSchema = [
  // Tab 1: Header & Theme
  { name: "brandEmoji", label: "Icon / Emoji", type: "text", tab: "1. Header & Theme", group: "Brand Header" },
  { name: "brandLogoUrl", label: "Logo Image", type: "image", tab: "1. Header & Theme", group: "Brand Header" },
  { name: "brandTitle", label: "Title", type: "text", tab: "1. Header & Theme", group: "Brand Header" },
  { name: "brandSubtitle", label: "Subtitle", type: "textarea", tab: "1. Header & Theme", group: "Brand Header" },
  { name: "emailPrompt", label: "Email Prompt", type: "text", tab: "1. Header & Theme", group: "Chat Copy" },
  { name: "emailPlaceholder", label: "Placeholder", type: "text", tab: "1. Header & Theme", group: "Chat Copy" },
  { name: "ctaText", label: "Button Text", type: "text", tab: "1. Header & Theme", group: "Chat Copy" },
  { name: "disclaimerText", label: "Disclaimer", type: "textarea", tab: "1. Header & Theme", group: "Chat Copy" },
  {
    name: "showBuiltInBadge",
    label: "Built-in Badge",
    type: "select",
    tab: "1. Header & Theme",
    group: "Chat Copy",
    options: ["yes", "no"],
  },
  { name: "bgColor", label: "Background", type: "color", tab: "1. Header & Theme", group: "Appearance" },
  { name: "bgImageUrl", label: "Bg Image", type: "image", tab: "1. Header & Theme", group: "Appearance" },
  { name: "bgOverlayColor", label: "Bg Overlay", type: "color", tab: "1. Header & Theme", group: "Appearance" },
  { name: "cardBgColor", label: "Card Fill", type: "color", tab: "1. Header & Theme", group: "Appearance" },
  { name: "bubbleBgColor", label: "Bubble Fill", type: "color", tab: "1. Header & Theme", group: "Appearance" },
  { name: "titleColor", label: "Title Color", type: "color", tab: "1. Header & Theme", group: "Appearance" },
  { name: "subtitleColor", label: "Muted Color", type: "color", tab: "1. Header & Theme", group: "Appearance" },
  { name: "accentColor", label: "Accent / Link", type: "color", tab: "1. Header & Theme", group: "Appearance" },
  { name: "buttonBgColor", label: "Button Fill", type: "color", tab: "1. Header & Theme", group: "Appearance" },
  { name: "buttonTextColor", label: "Button Text", type: "color", tab: "1. Header & Theme", group: "Appearance" },

  // Tab 2: Drops & Links
  {
    name: "shareBaseUrl",
    label: "Page URL (for Copy Link)",
    type: "text",
    placeholder: "https://domain.ai/drops",
    tab: "2. Drops & Links",
    group: "Share Routing",
  },
  { name: "creatorHandle", label: "Creator Handle", type: "text", tab: "2. Drops & Links", group: "Share Routing" },
  {
    name: "resources",
    label: "Drops / Resources",
    type: "array",
    addLabel: "+ Add Drop",
    tab: "2. Drops & Links",
    group: "Resource Bubbles",
    fields: [
      {
        name: "slug",
        label: "Resource Slug",
        type: "text",
        placeholder: "best-hermes-use-cases",
        tab: "Content",
      },
      {
        name: "postUrl",
        label: "Post URL",
        type: "text",
        placeholder: "Post URL to match (X, LinkedIn, Instagram, YouTube)",
        tab: "Content",
      },
      { name: "title", label: "Name", type: "text", tab: "Content" },
      { name: "message", label: "Message Bubble", type: "textarea", tab: "Content" },
      { name: "imageUrl", label: "Chat Image", type: "image", tab: "Content" },
      { name: "linkLabel", label: "Access Link Text", type: "text", tab: "Access" },
      { name: "linkUrl", label: "Access / File URL", type: "url", tab: "Access" },
      {
        name: "emailPromptOverride",
        label: "Email Prompt (Opt)",
        type: "text",
        placeholder: "Leave blank to use default prompt",
        tab: "Access",
      },
    ],
  },
];

export const ChatDropSectionDefaultData = {
  brandEmoji: "🧨",
  brandLogoUrl: "",
  brandTitle: "The Next New Thing",
  brandSubtitle: "The Podcast for AI Creators by the Ultra-Pushy Interviewer Andrew Warner",
  creatorHandle: "@creator",
  shareBaseUrl: "",
  emailPrompt: "Enter your best email and I'll send over a copy right away.",
  emailPlaceholder: "Enter your email",
  ctaText: "Get access →",
  disclaimerText: "Of course, you'll also get my newsletter. You can unsubscribe anytime.",
  showBuiltInBadge: "yes",
  bgColor: "var(--surface-1)",
  bgImageUrl: "",
  bgOverlayColor: "rgba(0, 0, 0, 0.35)",
  cardBgColor: "var(--surface-2)",
  bubbleBgColor: "var(--surface-1)",
  titleColor: "var(--text-primary)",
  subtitleColor: "var(--text-secondary)",
  accentColor: "var(--button-primary-bg)",
  buttonBgColor: "var(--button-primary-bg)",
  buttonTextColor: "var(--button-primary-text)",
  resources: ChatDropDefaultResources,
};

const CONFETTI_PIECES = [
  { left: 6, delay: 0, dur: 2.35, color: "#f59e0b", shape: "rect", rot: -22, drift: -28 },
  { left: 12, delay: 0.08, dur: 2.6, color: "#ec4899", shape: "dot", rot: 14, drift: 22 },
  { left: 18, delay: 0.04, dur: 2.25, color: "#3b82f6", shape: "ribbon", rot: 45, drift: -18 },
  { left: 24, delay: 0.14, dur: 2.75, color: "#10b981", shape: "sparkle", rot: 0, drift: 30 },
  { left: 31, delay: 0.02, dur: 2.45, color: "#f97316", shape: "rect", rot: 35, drift: -24 },
  { left: 37, delay: 0.18, dur: 2.55, color: "#8b5cf6", shape: "ribbon", rot: -40, drift: 16 },
  { left: 43, delay: 0.06, dur: 2.2, color: "#eab308", shape: "sparkle", rot: 12, drift: -12 },
  { left: 49, delay: 0.12, dur: 2.7, color: "#ef4444", shape: "rect", rot: 25, drift: 24 },
  { left: 55, delay: 0.03, dur: 2.4, color: "#06b6d4", shape: "dot", rot: -15, drift: -20 },
  { left: 61, delay: 0.16, dur: 2.65, color: "#f59e0b", shape: "ribbon", rot: 52, drift: 28 },
  { left: 67, delay: 0.09, dur: 2.3, color: "#ec4899", shape: "sparkle", rot: 0, drift: -26 },
  { left: 73, delay: 0.2, dur: 2.8, color: "#22c55e", shape: "rect", rot: -32, drift: 18 },
  { left: 79, delay: 0.05, dur: 2.45, color: "#6366f1", shape: "ribbon", rot: 38, drift: -14 },
  { left: 85, delay: 0.11, dur: 2.55, color: "#f97316", shape: "dot", rot: 18, drift: 20 },
  { left: 91, delay: 0.07, dur: 2.35, color: "#eab308", shape: "sparkle", rot: -10, drift: -22 },
  { left: 95, delay: 0.15, dur: 2.6, color: "#14b8a6", shape: "rect", rot: 28, drift: -16 },
  { left: 15, delay: 0.24, dur: 2.5, color: "#fb7185", shape: "sparkle", rot: 15, drift: 14 },
  { left: 46, delay: 0.26, dur: 2.75, color: "#38bdf8", shape: "ribbon", rot: -28, drift: -24 },
  { left: 70, delay: 0.22, dur: 2.5, color: "#a855f7", shape: "dot", rot: 20, drift: 22 },
  { left: 88, delay: 0.28, dur: 2.7, color: "#facc15", shape: "sparkle", rot: 0, drift: -18 },
];

export const buildResourceShareLink = (
  baseUrlRaw: string | undefined,
  slugRaw: string | undefined,
  fallbackTitle?: string,
  index = 0
): string => {
  const cleanBase = (baseUrlRaw || "").trim().split("#")[0].split("?")[0].replace(/\/+$/, "");
  if (!cleanBase) {
    return "";
  }
  const slug = slugifyResourceKey(slugRaw) || slugifyResourceKey(fallbackTitle) || `drop-${index + 1}`;
  return `${cleanBase}?resource=${encodeURIComponent(slug)}`;
};

export const ChatDropSection = component$<ChatDropSectionProps>(
  ({ data: inputData, order, previewMode = false, editable = false, pageShareBaseUrl, onSubscribeEmail$ }) => {
    useStylesScoped$(`
      @keyframes cdConfettiFall {
        0% {
          opacity: 0;
          transform: translate3d(0, -18px, 0) scale(0.7) rotate(0deg);
        }
        10% {
          opacity: 1;
          transform: translate3d(calc(var(--cd-drift, 16px) * 0.2), 26px, 0) scale(1.05) rotate(60deg);
        }
        80% {
          opacity: 0.95;
        }
        100% {
          opacity: 0;
          transform: translate3d(var(--cd-drift, 16px), 420px, 0) scale(0.85) rotate(520deg);
        }
      }

      @keyframes cdTwinkle {
        0% {
          opacity: 0;
          transform: translate3d(0, -14px, 0) scale(0.4) rotate(0deg);
        }
        18% {
          opacity: 1;
          transform: translate3d(calc(var(--cd-drift, 12px) * 0.3), 48px, 0) scale(1.15) rotate(90deg);
        }
        55% {
          opacity: 1;
          transform: translate3d(calc(var(--cd-drift, 12px) * 0.7), 185px, 0) scale(0.95) rotate(220deg);
        }
        100% {
          opacity: 0;
          transform: translate3d(var(--cd-drift, 12px), 340px, 0) scale(0.5) rotate(360deg);
        }
      }

      @keyframes cdBubbleIn {
        from {
          opacity: 0;
          transform: translateY(8px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      .cd-section {
        position: relative;
        width: 100%;
        padding: 3.5rem 1.5rem 4rem;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: center;
        color: var(--text-primary);
        font-family: inherit;
        overflow: hidden;
      }

      .cd-section button {
        text-transform: none !important;
        letter-spacing: normal !important;
      }

      .cd-bg-media {
        position: absolute;
        inset: 0;
        background-size: cover;
        background-position: center;
        background-repeat: no-repeat;
        z-index: 0;
        pointer-events: none;
      }

      .cd-bg-overlay {
        position: absolute;
        inset: 0;
        z-index: 0;
        pointer-events: none;
      }

      .cd-sparkle-layer {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 440px;
        pointer-events: none;
        overflow: hidden;
        z-index: 30;
      }

      .cd-confetti-piece {
        position: absolute;
        top: -8px;
        will-change: transform, opacity;
        animation-timing-function: cubic-bezier(0.2, 0.7, 0.3, 1);
        animation-fill-mode: forwards;
      }

      .cd-confetti-rect {
        width: 8px;
        height: 12px;
        border-radius: 2px;
        animation-name: cdConfettiFall;
      }

      .cd-confetti-ribbon {
        width: 5px;
        height: 15px;
        border-radius: 999px;
        animation-name: cdConfettiFall;
      }

      .cd-confetti-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        animation-name: cdConfettiFall;
      }

      .cd-confetti-sparkle {
        width: 15px;
        height: 15px;
        animation-name: cdTwinkle;
      }

      .cd-shell {
        position: relative;
        z-index: 2;
        width: 100%;
        max-width: 780px;
        display: flex;
        flex-direction: column;
        gap: 1.35rem;
      }

      .cd-builder-panel {
        display: flex;
        flex-direction: column;
        gap: 0.625rem;
        padding: 0.75rem;
        border-radius: 0.75rem;
        background: var(--surface-2);
        border: 1px solid var(--border);
      }

      .cd-builder-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        flex-wrap: wrap;
      }

      .cd-builder-group {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        flex-wrap: wrap;
      }

      .cd-builder-toggle {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        background: var(--surface-3);
        padding: 2px;
        border-radius: 0.5rem;
        height: 32px;
        box-sizing: border-box;
      }

      .cd-builder-pill {
        border: none;
        background: transparent;
        color: var(--text-secondary);
        font-size: 0.8125rem;
        font-weight: 500;
        padding: 0 0.75rem;
        height: 100%;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 0.375rem;
        cursor: pointer;
        transition: background 0.15s ease, color 0.15s ease;
        white-space: nowrap;
      }

      .cd-builder-pill.active {
        background: var(--surface-2);
        color: var(--text-primary);
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
      }

      .cd-builder-select {
        height: 26px;
        max-width: 240px;
        padding: 0 8px;
        border-radius: 0.5rem;
        border: 1px solid var(--border);
        background: var(--surface-1);
        color: var(--text-primary);
        font-size: 11.5px;
        font-weight: 600;
        outline: none;
        cursor: pointer;
      }

      .cd-share-strip {
        display: flex;
        flex-direction: column;
        gap: 5px;
        padding-top: 6px;
        border-top: 1px dashed var(--border);
      }

      .cd-share-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 5px 8px;
        border-radius: 0.5rem;
        background: var(--surface-1);
        border: 1px solid var(--border);
        font-size: 11.5px;
      }

      .cd-share-item-url {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        color: var(--text-secondary);
        font-size: 11px;
      }

      .cd-share-copy-btn {
        border: 1px solid var(--border);
        background: var(--surface-2);
        color: var(--text-primary);
        border-radius: 0.5rem;
        padding: 3px 9px;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        flex-shrink: 0;
      }

      .cd-header {
        display: flex;
        flex-direction: column;
        gap: 0.375rem;
        text-align: left;
      }

      .cd-brand-row {
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }

      .cd-brand-logo {
        width: 24px;
        height: 24px;
        border-radius: 0.375rem;
        object-fit: cover;
        flex-shrink: 0;
      }

      .cd-brand-emoji {
        font-size: 1.15rem;
        line-height: 1;
        flex-shrink: 0;
      }

      .cd-brand-title {
        margin: 0;
        font-size: 1.0625rem;
        font-weight: 700;
        line-height: 1.3;
        color: var(--text-primary);
      }

      .cd-brand-subtitle {
        margin: 0;
        font-size: 0.875rem;
        line-height: 1.45;
        color: var(--text-secondary);
      }

      .cd-card {
        width: 100%;
        border-radius: 0.75rem;
        border: 1px solid var(--border);
        padding: 1.75rem;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: 1.05rem;
        box-shadow: 0 2px 14px rgba(0, 0, 0, 0.03);
      }

      .cd-bubble {
        align-self: flex-start;
        max-width: 78%;
        border-radius: 0.75rem;
        border: 1px solid var(--border);
        padding: 0.875rem 1.125rem;
        font-size: 0.9375rem;
        line-height: 1.5;
        color: var(--text-primary);
        word-break: break-word;
      }

      .cd-bubble-image-wrap {
        align-self: flex-start;
        max-width: 280px;
        width: 100%;
        border-radius: 0.75rem;
        overflow: hidden;
        border: 1px solid var(--border);
        background: var(--surface-1);
      }

      .cd-bubble-image {
        display: block;
        width: 100%;
        height: auto;
        max-height: 185px;
        object-fit: cover;
      }

      .cd-email-bubble {
        align-self: flex-start;
        width: 100%;
        max-width: 560px;
        border-radius: 0.75rem;
        border: 1px solid var(--border);
        padding: 1rem 1.125rem;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: 0.6875rem;
      }

      .cd-email-prompt-text {
        margin: 0;
        font-size: 0.9375rem;
        line-height: 1.45;
        color: var(--text-primary);
      }

      .cd-form-row {
        display: flex;
        align-items: stretch;
        gap: 0.5625rem;
        width: 100%;
      }

      .cd-input {
        flex: 1;
        min-width: 0;
        height: 2.75rem;
        padding: 0 0.9375rem;
        border-radius: 0.5rem;
        border: 1px solid var(--border);
        background: var(--surface-2);
        color: var(--text-primary);
        font-size: 0.9rem;
        outline: none;
        box-sizing: border-box;
        transition: border-color 140ms ease;
      }

      .cd-input:focus {
        border-color: var(--text-primary);
      }

      .cd-input.has-error {
        border-color: var(--error, #EF4444);
      }

      .cd-input::placeholder {
        color: var(--text-secondary);
        opacity: 0.7;
      }

      .cd-cta-btn {
        height: 2.75rem;
        padding: 0 1.25rem;
        border: none;
        border-radius: 0.5rem;
        font-size: 0.9rem;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.375rem;
        transition: filter 140ms ease, transform 120ms ease, opacity 140ms ease;
      }

      .cd-cta-btn:hover:not(:disabled) {
        filter: brightness(0.95);
      }

      .cd-cta-btn:active:not(:disabled) {
        transform: translateY(1px);
      }

      .cd-cta-btn:disabled {
        opacity: 0.65;
        cursor: not-allowed;
      }

      .cd-disclaimer {
        margin: 0;
        font-size: 0.78125rem;
        line-height: 1.45;
        color: var(--text-secondary);
      }

      .cd-error-msg {
        margin: 0;
        font-size: 0.78125rem;
        color: var(--error, #EF4444);
        font-weight: 500;
      }

      .cd-user-reply {
        align-self: flex-end;
        max-width: 78%;
        border-radius: 0.75rem;
        padding: 0.8125rem 1.125rem;
        font-size: 0.9375rem;
        line-height: 1.4;
        font-weight: 500;
        word-break: break-all;
        animation: cdBubbleIn 220ms ease;
      }

      .cd-link-bubble {
        align-self: flex-start;
        max-width: 78%;
        border-radius: 0.75rem;
        border: 1px solid var(--border);
        padding: 0.875rem 1.125rem;
        font-size: 0.9375rem;
        line-height: 1.45;
        animation: cdBubbleIn 300ms ease;
      }

      .cd-access-link {
        font-weight: 500;
        text-decoration: underline;
        text-underline-offset: 3px;
        word-break: break-word;
      }

      .cd-access-link:hover {
        opacity: 0.82;
      }

      .cd-footer-badge-wrap {
        display: flex;
        justify-content: center;
        margin-top: 0.25rem;
      }

      .cd-builtin-pill {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        height: 1.75rem;
        padding: 0 0.75rem;
        border: none;
        border-radius: 0.5rem;
        background: var(--accent);
        color: var(--surface-1);
        font-size: 0.875rem;
        font-weight: 500;
        text-decoration: none;
        transition: opacity 0.2s ease;
      }

      .cd-builtin-pill:hover {
        opacity: 0.9;
      }

      @media (max-width: 640px) {
        .cd-section {
          padding: 2.25rem 1rem 3rem;
        }
        .cd-card {
          padding: 1.125rem;
          gap: 0.875rem;
        }
        .cd-bubble,
        .cd-email-bubble,
        .cd-user-reply,
        .cd-link-bubble {
          max-width: 100%;
        }
        .cd-form-row {
          flex-direction: column;
        }
        .cd-input {
          flex: none;
          width: 100%;
          height: 2.75rem;
          min-height: 2.75rem;
        }
        .cd-cta-btn {
          width: 100%;
        }
      }

      :global([data-device-mode="mobile"]) .cd-section {
        padding: 2.25rem 1rem 3rem !important;
      }
      :global([data-device-mode="mobile"]) .cd-card {
        padding: 1.125rem !important;
        gap: 0.875rem !important;
      }
      :global([data-device-mode="mobile"]) .cd-bubble,
      :global([data-device-mode="mobile"]) .cd-email-bubble,
      :global([data-device-mode="mobile"]) .cd-user-reply,
      :global([data-device-mode="mobile"]) .cd-link-bubble {
        max-width: 100% !important;
      }
      :global([data-device-mode="mobile"]) .cd-form-row {
        flex-direction: column !important;
      }
      :global([data-device-mode="mobile"]) .cd-input {
        flex: none !important;
        width: 100% !important;
        height: 2.75rem !important;
        min-height: 2.75rem !important;
      }
      :global([data-device-mode="mobile"]) .cd-cta-btn {
        width: 100% !important;
      }
    `);

    const loc = useLocation();

    const d = {
      ...ChatDropSectionDefaultData,
      ...(typeof inputData === "object" && inputData !== null ? inputData : {}),
    };

    const resources: ChatDropResourceItem[] =
      Array.isArray(d.resources) && d.resources.length > 0
        ? d.resources
        : ChatDropDefaultResources;

    const queryParam =
      loc.url.searchParams.get("resource") ||
      loc.url.searchParams.get("drop") ||
      loc.url.searchParams.get("post") ||
      "";
    const normalizedQuery = slugifyResourceKey(queryParam);
    const normPostQuery = normalizePostUrl(queryParam);
    const ytQueryId = queryParam ? getYouTubeEmbedId(queryParam) : null;

    let queryMatchedIdx = 0;
    if (queryParam.trim()) {
      const idx = resources.findIndex((item, i) => {
        const itemSlug =
          slugifyResourceKey(item.slug) ||
          slugifyResourceKey(item.title) ||
          `drop-${i + 1}`;
        if (
          normalizedQuery &&
          (itemSlug === normalizedQuery ||
            slugifyResourceKey(item.title) === normalizedQuery)
        ) {
          return true;
        }
        const itemPostNorm = normalizePostUrl(item.postUrl);
        if (normPostQuery && itemPostNorm && (normPostQuery === itemPostNorm || normPostQuery.includes(itemPostNorm) || itemPostNorm.includes(normPostQuery))) {
          return true;
        }
        const itemYtId = item.postUrl ? getYouTubeEmbedId(item.postUrl) : null;
        if (ytQueryId && itemYtId && ytQueryId === itemYtId) {
          return true;
        }
        return false;
      });
      if (idx !== -1) queryMatchedIdx = idx;
    }

    const previewResourceIndex = useSignal<number | null>(null);
    const activeIdx =
      previewResourceIndex.value !== null && resources[previewResourceIndex.value]
        ? previewResourceIndex.value
        : queryMatchedIdx;
    const activeResource = resources[activeIdx] || resources[0];

    const emailInput = useSignal("");
    const emailError = useSignal("");
    const submitting = useSignal(false);
    const unlocked = useSignal(false);
    const submittedEmail = useSignal("");
    const sparkleActive = useSignal(false);
    const sparkleBurstKey = useSignal(0);
    const copiedIdx = useSignal<number | null>(null);

    const btnBg = d.buttonBgColor || "var(--button-primary-bg)";
    const btnText = d.buttonTextColor || "var(--button-primary-text)";
    const accentColor = d.accentColor || btnBg;
    const bubbleBg = d.bubbleBgColor && d.bubbleBgColor !== "var(--surface-3)" ? d.bubbleBgColor : "var(--surface-1)";
    const cleanHandle = (d.creatorHandle || "creator").trim().replace(/^@+/, "") || "creator";

    const runtimeBase =
      d.shareBaseUrl?.trim() ||
      pageShareBaseUrl?.trim() ||
      (typeof window !== "undefined" && !window.location.pathname.includes("/dashboard/")
        ? `${window.location.origin}${window.location.pathname}`
        : "");

    const triggerSparkle$ = $(() => {
      sparkleBurstKey.value += 1;
      sparkleActive.value = true;
      setTimeout(() => {
        sparkleActive.value = false;
      }, 3300);
    });

    const handleSubmit$ = $(async () => {
      if (editable) {
        submittedEmail.value = emailInput.value.trim() || "subscriber@example.com";
        unlocked.value = true;
        triggerSparkle$();
        return;
      }
      if (submitting.value) return;

      const emailVal = emailInput.value.trim().toLowerCase();
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal);
      if (!emailOk) {
        emailError.value = "Please enter a valid email address.";
        return;
      }

      emailError.value = "";
      submitting.value = true;
      try {
        if (onSubscribeEmail$) {
          await onSubscribeEmail$(emailVal);
        } else {
          const resp = await fetch("/api/subscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: emailVal,
              slug: cleanHandle,
              source: "chat_drop",
            }),
          });
          if (!resp.ok) {
            const errBody = (await resp.json().catch(() => null)) as { error?: string } | null;
            throw new Error(errBody?.error || "Unable to unlock right now.");
          }
        }
      } catch (err: any) {
        emailError.value =
          typeof err?.message === "string" && err.message.trim()
            ? err.message.trim()
            : "Unable to unlock right now.";
        submitting.value = false;
        return;
      }

      submitting.value = false;
      submittedEmail.value = emailVal;
      unlocked.value = true;
      triggerSparkle$();
    });

    const promptText =
      activeResource.emailPromptOverride?.trim() ||
      d.emailPrompt ||
      "Enter your best email and I'll send over a copy right away.";

    const showUnlocked = unlocked.value;

    return (
      <section
        class="cd-section"
        aria-label={d.brandTitle || "Chat Drop"}
        data-field="bgColor"
        data-element-type="box"
        data-default-bg="var(--surface-1)"
        style={{
          order,
          backgroundColor: d.bgColor || "var(--surface-1)",
        }}
      >
        {d.bgImageUrl && (
          <>
            <div
              class="cd-bg-media"
              data-field="bgImageUrl"
              data-element-type="image"
              style={{ backgroundImage: `url("${d.bgImageUrl}")` }}
            />
            <div
              class="cd-bg-overlay"
              style={{ background: d.bgOverlayColor || "rgba(0, 0, 0, 0.35)" }}
            />
          </>
        )}

        {/* Top-down Birthday Sparkle & Confetti */}
        {sparkleActive.value && (
          <div
            key={`sparkle-${sparkleBurstKey.value}`}
            class="cd-sparkle-layer"
            aria-hidden="true"
          >
            {CONFETTI_PIECES.map((piece, pIdx) => (
              <div
                key={`confetti-${pIdx}`}
                class={`cd-confetti-piece cd-confetti-${piece.shape}`}
                style={{
                  left: `${piece.left}%`,
                  animationDuration: `${piece.dur}s`,
                  animationDelay: `${piece.delay}s`,
                  backgroundColor: piece.shape === "sparkle" ? "transparent" : piece.color,
                  color: piece.color,
                  transform: `rotate(${piece.rot}deg)`,
                  ["--cd-drift" as any]: `${piece.drift}px`,
                }}
              >
                {piece.shape === "sparkle" && (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 1L14.8 9.2L23 12L14.8 14.8L12 23L9.2 14.8L1 12L9.2 9.2L12 1Z" />
                  </svg>
                )}
              </div>
            ))}
          </div>
        )}

        <div class="cd-shell">
          {/* Desktop Builder Preview Bar (hidden on web / live pages) */}
          {editable && !previewMode && (
            <div class="cd-builder-panel" aria-label="Chat Drop Builder Controls">
              <div class="cd-builder-top">
                <div class="cd-builder-toggle">
                  <button
                    type="button"
                    class={`cd-builder-pill ${!showUnlocked ? "active" : ""}`}
                    onClick$={() => {
                      unlocked.value = false;
                      sparkleActive.value = false;
                    }}
                  >
                    Before Access
                  </button>
                  <button
                    type="button"
                    class={`cd-builder-pill ${showUnlocked ? "active" : ""}`}
                    onClick$={() => {
                      submittedEmail.value =
                        submittedEmail.value || emailInput.value.trim() || "subscriber@example.com";
                      unlocked.value = true;
                      triggerSparkle$();
                    }}
                  >
                    After Access ✨
                  </button>
                </div>

                <div class="cd-builder-group">
                  <select
                    class="cd-builder-select"
                    aria-label="Select drop to preview"
                    value={String(activeIdx)}
                    onChange$={(e) => {
                      const next = parseInt((e.target as HTMLSelectElement).value, 10);
                      if (!isNaN(next)) previewResourceIndex.value = next;
                    }}
                  >
                    {resources.map((res, rIdx) => (
                      <option key={`cd-opt-${rIdx}`} value={String(rIdx)}>
                        {`${rIdx + 1}. ${res.title || res.slug || `Drop ${rIdx + 1}`}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Selected Drop Share Link */}
              {(() => {
                const fullShareUrl = buildResourceShareLink(
                  runtimeBase,
                  activeResource.slug,
                  activeResource.title,
                  activeIdx
                );
                return (
                  <div class="cd-share-strip">
                    <div class="cd-share-item">
                      {fullShareUrl ? (
                        <>
                          <span
                            class="cd-share-item-url"
                            title={fullShareUrl}
                          >
                            {fullShareUrl}
                          </span>
                          <button
                            type="button"
                            class="cd-share-copy-btn"
                            onClick$={async () => {
                              try {
                                if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
                                  await navigator.clipboard.writeText(fullShareUrl);
                                }
                                copiedIdx.value = activeIdx;
                                setTimeout(() => {
                                  if (copiedIdx.value === activeIdx) copiedIdx.value = null;
                                }, 1800);
                              } catch {
                                // Ignore clipboard denial
                              }
                            }}
                          >
                            {copiedIdx.value === activeIdx ? "Copied ✓" : "Copy link"}
                          </button>
                        </>
                      ) : (
                        <span class="cd-share-item-url">
                          Deploy to get link
                        </span>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* Brand Header */}
          <div class="cd-header">
            <div class="cd-brand-row">
              {d.brandLogoUrl ? (
                <img
                  class="cd-brand-logo"
                  src={d.brandLogoUrl}
                  alt={d.brandTitle || "Logo"}
                  width={24}
                  height={24}
                  data-field="brandLogoUrl"
                  data-element-type="image"
                />
              ) : (
                <span
                  class="cd-brand-emoji"
                  data-field="brandEmoji"
                  contentEditable={editable ? "true" : undefined}
                >
                  {d.brandEmoji || "🧨"}
                </span>
              )}
              <h2
                class="cd-brand-title"
                data-field="brandTitle"
                contentEditable={editable ? "true" : undefined}
                style={{ color: d.titleColor || "var(--text-primary)" }}
              >
                {d.brandTitle || "The Next New Thing"}
              </h2>
            </div>
            {(d.brandSubtitle || editable) && (
              <p
                class="cd-brand-subtitle"
                data-field="brandSubtitle"
                contentEditable={editable ? "true" : undefined}
                style={{ color: d.subtitleColor || "var(--text-secondary)" }}
              >
                {d.brandSubtitle || "The Podcast for AI Creators"}
              </p>
            )}
          </div>

          {/* Chat Card */}
          <div
            class="cd-card"
            data-field="cardBgColor"
            data-element-type="box"
            data-default-bg="var(--surface-2)"
            style={{ background: d.cardBgColor || "var(--surface-2)" }}
          >
            {/* Opening Message Bubble */}
            <div
              class="cd-bubble"
              data-field={`resources.${activeIdx}.message`}
              contentEditable={editable ? "true" : undefined}
              style={{
                background: bubbleBg,
                color: d.titleColor || "var(--text-primary)",
              }}
            >
              {activeResource.message ||
                "You must've seen my video. See what we talked about below."}
            </div>

            {/* Optional Resource Image */}
            {activeResource.imageUrl && (
              <div class="cd-bubble-image-wrap">
                <img
                  class="cd-bubble-image"
                  src={activeResource.imageUrl}
                  alt={activeResource.title || "Drop preview"}
                  width={280}
                  height={165}
                  data-field={`resources.${activeIdx}.imageUrl`}
                  data-element-type="image"
                />
              </div>
            )}

            {!showUnlocked ? (
              <div
                class="cd-email-bubble"
                style={{ background: bubbleBg }}
              >
                <p
                  class="cd-email-prompt-text"
                  data-field="emailPrompt"
                  contentEditable={editable ? "true" : undefined}
                  style={{ color: d.titleColor || "var(--text-primary)" }}
                >
                  {promptText}
                </p>

                <div class="cd-form-row">
                  <input
                    type="email"
                    name="email"
                    autocomplete="email"
                    class={`cd-input ${emailError.value ? "has-error" : ""}`}
                    aria-label={d.emailPlaceholder || "Enter your email"}
                    placeholder={d.emailPlaceholder || "Enter your email"}
                    value={emailInput.value}
                    disabled={submitting.value}
                    onInput$={(e) => {
                      emailInput.value = (e.target as HTMLInputElement).value;
                      if (emailError.value) emailError.value = "";
                    }}
                    onKeyDown$={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSubmit$();
                      }
                    }}
                  />
                  <button
                    type="button"
                    class="cd-cta-btn"
                    data-field="ctaText"
                    data-element-type="button"
                    data-color-field="buttonBgColor"
                    data-current-color={btnBg}
                    data-default-color="var(--button-primary-text)"
                    data-default-bg="var(--button-primary-bg)"
                    disabled={submitting.value}
                    style={{
                      background: btnBg,
                      color: btnText,
                    }}
                    onClick$={handleSubmit$}
                  >
                    {submitting.value ? "Unlocking…" : d.ctaText || "Get access →"}
                  </button>
                </div>

                {emailError.value && (
                  <p class="cd-error-msg" role="alert">
                    {emailError.value}
                  </p>
                )}

                {(d.disclaimerText || editable) && (
                  <p
                    class="cd-disclaimer"
                    data-field="disclaimerText"
                    contentEditable={editable ? "true" : undefined}
                    style={{ color: d.subtitleColor || "var(--text-secondary)" }}
                  >
                    {d.disclaimerText ||
                      "Of course, you'll also get my newsletter. You can unsubscribe anytime."}
                  </p>
                )}
              </div>
            ) : (
              <>
                {/* Email Prompt as standard bubble */}
                <div
                  class="cd-bubble"
                  style={{
                    background: bubbleBg,
                    color: d.titleColor || "var(--text-primary)",
                  }}
                >
                  {promptText}
                </div>

                {/* User Reply Bubble */}
                <div
                  class="cd-user-reply"
                  style={{
                    background: btnBg,
                    color: btnText,
                  }}
                >
                  {submittedEmail.value || emailInput.value || "subscriber@example.com"}
                </div>

                {/* Unlocked Access Link Bubble */}
                <div
                  class="cd-link-bubble"
                  style={{ background: bubbleBg }}
                >
                  <a
                    class="cd-access-link"
                    href={!editable ? activeResource.linkUrl || "#" : "#"}
                    target={!editable && activeResource.linkUrl?.startsWith("http") ? "_blank" : undefined}
                    rel={!editable && activeResource.linkUrl?.startsWith("http") ? "noopener noreferrer" : undefined}
                    data-field={`resources.${activeIdx}.linkUrl`}
                    data-element-type="link"
                    style={{ color: accentColor }}
                    onClick$={(e) => {
                      if (editable) e.preventDefault();
                    }}
                  >
                    {activeResource.linkLabel || "Click here for access"}
                  </a>
                </div>
              </>
            )}
          </div>

          {d.showBuiltInBadge !== "no" && (
            <div class="cd-footer-badge-wrap">
              <a
                class="cd-builtin-pill"
                href={!editable ? `https://businesskit.io/?ref=chat-drop-badge&utm_source=${encodeURIComponent(cleanHandle)}` : "#"}
                target={!editable ? "_blank" : undefined}
                rel={!editable ? "noopener noreferrer" : undefined}
                onClick$={(e) => {
                  if (editable) e.preventDefault();
                }}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 28 28"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <path
                    d="M14 4.66683C12.3892 4.66683 11.0833 5.97267 11.0833 7.5835C11.0833 9.19433 12.3892 10.5002 14 10.5002C15.6108 10.5002 16.9167 9.19433 16.9167 7.5835C16.9167 5.97267 15.6108 4.66683 14 4.66683ZM14 4.66683V2.3335M24.5 17.4272C21.9347 20.3337 18.1814 22.1668 14 22.1668C9.81858 22.1668 6.06531 20.3337 3.5 17.4272M12.5356 10.1055L3.5 25.6668M15.4644 10.1055L24.5 25.6668"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
                <span>Built in BusinessKit</span>
              </a>
            </div>
          )}
        </div>
      </section>
    );
  }
);

// src/components/pagex/LeadCapture/ResourceVaultSection.tsx
//
// WHAT: Full-page "Resource Vault" Lead Capture section.
//       1 email unlocks all resources in a responsive 2-column grid (top hero +
//       bottom CTA), opens a concierge chat popup asking attribution + optional
//       YouTube/social/video link (or keyword) to jump straight to that exact
//       resource, with opt-out to browse the unlocked vault directly.

import { component$, useSignal, useStylesScoped$, useOnDocument, $, type QRL } from "@builder.io/qwik";
import { useLocation } from "@builder.io/qwik-city";
import {
  getYouTubeEmbedId,
  normalizePostUrl,
} from "./skill-drop-shared";
import {
  slugifyResourceKey,
  buildResourceShareLink,
} from "./ChatDropSection";

export interface ResourceVaultItem {
  slug?: string;
  badgeText?: string;
  title?: string;
  description?: string;
  thumbnailUrl?: string;
  videoUrl?: string;
  keywords?: string;
  resourceUrl?: string;
  ctaLabel?: string;
}

export interface ResourceVaultSectionProps {
  data: any;
  order: number;
  previewMode?: boolean;
  editable?: boolean;
  pageShareBaseUrl?: string;
  onSubscribeEmail$?: QRL<(email: string) => Promise<void> | void>;
}

export const ResourceVaultDefaultItems: ResourceVaultItem[] = [
  {
    slug: "top-github-repos-dec-11",
    badgeText: "RESOURCE",
    title: "Top GitHub Repos of the Week December 11",
    description: "Drop your email below to see what we talked about.",
    thumbnailUrl: "",
    videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    keywords: "github, repos, december 11, open source",
    resourceUrl: "#top-github-repos",
    ctaLabel: "View Resource ↗",
  },
  {
    slug: "corey-ganim-shownotes-dec-10",
    badgeText: "RESOURCE",
    title: "Corey Ganim Shownotes December 10",
    description: "Drop your email and I'll show them to you.",
    thumbnailUrl: "",
    videoUrl: "",
    keywords: "corey, ganim, shownotes, ai releases, december 10",
    resourceUrl: "#corey-shownotes",
    ctaLabel: "View Resource ↗",
  },
  {
    slug: "best-github-repos-claude-newbies",
    badgeText: "RESOURCE",
    title: "Best GitHub Repos for Claude Newbies",
    description: "This week's best Claude Code repos to get you started.",
    thumbnailUrl: "",
    videoUrl: "https://www.youtube.com/watch?v=GZtLsvklYBI",
    keywords: "claude, newbies, github, brain, company brain",
    resourceUrl: "#claude-newbies",
    ctaLabel: "View Resource ↗",
  },
  {
    slug: "jeffs-company-brain",
    badgeText: "PLAYBOOK",
    title: "Jeff's Company Brain",
    description: "The exact Obsidian + Claude workspace setup from the interview.",
    thumbnailUrl: "",
    videoUrl: "",
    keywords: "jeff, company brain, obsidian, sop, liam",
    resourceUrl: "#jeffs-company-brain",
    ctaLabel: "View Resource ↗",
  },
];

export const ResourceVaultSectionSchema = [
  // Tab 1: Header & Theme
  { name: "eyebrow", label: "Eyebrow Label", type: "text", tab: "1. Header & Theme", group: "Hero Header" },
  { name: "title", label: "Headline", type: "text", tab: "1. Header & Theme", group: "Hero Header" },
  { name: "subtitle", label: "Subtitle", type: "textarea", tab: "1. Header & Theme", group: "Hero Header" },
  { name: "emailPrompt", label: "Email Prompt", type: "text", tab: "1. Header & Theme", group: "Email & Footer CTA" },
  { name: "emailPlaceholder", label: "Email Placeholder", type: "text", tab: "1. Header & Theme", group: "Email & Footer CTA" },
  { name: "unlockButtonText", label: "Unlock Button", type: "text", tab: "1. Header & Theme", group: "Email & Footer CTA" },
  { name: "lockedCardPrompt", label: "Locked Card Hint", type: "text", tab: "1. Header & Theme", group: "Email & Footer CTA" },
  { name: "cardBadgeText", label: "Default Card Tag", type: "text", tab: "1. Header & Theme", group: "Email & Footer CTA" },
  { name: "cardCtaLabel", label: "Unlocked Card CTA", type: "text", tab: "1. Header & Theme", group: "Email & Footer CTA" },
  {
    name: "listLayout",
    label: "List View",
    type: "select",
    tab: "1. Header & Theme",
    group: "Email & Footer CTA",
    options: ["2col", "1col"],
  },
  { name: "bottomTitle", label: "Bottom Heading", type: "text", tab: "1. Header & Theme", group: "Bottom CTA" },
  { name: "bottomSubtitle", label: "Bottom Subtitle", type: "textarea", tab: "1. Header & Theme", group: "Bottom CTA" },
  { name: "bottomCtaText", label: "Bottom Button", type: "text", tab: "1. Header & Theme", group: "Bottom CTA" },
  {
    name: "showBuiltInBadge",
    label: "Built-in Badge",
    type: "select",
    tab: "1. Header & Theme",
    group: "Bottom CTA",
    options: ["yes", "no"],
  },
  { name: "bgColor", label: "Background", type: "color", tab: "1. Header & Theme", group: "Appearance" },
  { name: "bgImageUrl", label: "Bg Image", type: "image", tab: "1. Header & Theme", group: "Appearance" },
  { name: "bgOverlayColor", label: "Bg Overlay", type: "color", tab: "1. Header & Theme", group: "Appearance" },
  { name: "cardBgColor", label: "Card Surface", type: "color", tab: "1. Header & Theme", group: "Appearance" },
  { name: "titleColor", label: "Title Color", type: "color", tab: "1. Header & Theme", group: "Appearance" },
  { name: "subtitleColor", label: "Muted Color", type: "color", tab: "1. Header & Theme", group: "Appearance" },
  { name: "accentColor", label: "Accent / Badge", type: "color", tab: "1. Header & Theme", group: "Appearance" },
  { name: "buttonBgColor", label: "Button Fill", type: "color", tab: "1. Header & Theme", group: "Appearance" },
  { name: "buttonTextColor", label: "Button Text", type: "color", tab: "1. Header & Theme", group: "Appearance" },

  // Tab 2: Concierge Popup
  { name: "brandEmoji", label: "Bot Icon / Emoji", type: "text", tab: "2. Concierge Popup", group: "Popup Identity" },
  { name: "brandLogoUrl", label: "Bot Logo Image", type: "image", tab: "2. Concierge Popup", group: "Popup Identity" },
  { name: "brandName", label: "Bot / Brand Name", type: "text", tab: "2. Concierge Popup", group: "Popup Identity" },
  { name: "creatorHandle", label: "Creator Handle", type: "text", tab: "2. Concierge Popup", group: "Popup Identity" },
  { name: "shareBaseUrl", label: "Page URL (for Copy Link)", type: "text", placeholder: "https://domain.ai/vault", tab: "2. Concierge Popup", group: "Popup Identity" },
  {
    name: "askAttribution",
    label: "Ask Where Found",
    type: "select",
    tab: "2. Concierge Popup",
    group: "Popup Flow",
    options: ["yes", "no"],
  },
  { name: "attributionQuestion", label: "Source Question", type: "textarea", tab: "2. Concierge Popup", group: "Popup Flow" },
  { name: "attributionOptions", label: "Source Options (comma)", type: "textarea", tab: "2. Concierge Popup", group: "Popup Flow" },
  { name: "finderIntro", label: "Finder Intro", type: "textarea", tab: "2. Concierge Popup", group: "Popup Flow" },
  { name: "finderQuestion", label: "Finder Question", type: "text", tab: "2. Concierge Popup", group: "Popup Flow" },
  { name: "finderPlaceholder", label: "Finder Placeholder", type: "text", tab: "2. Concierge Popup", group: "Popup Flow" },

  // Tab 3: Resources (supports 10+)
  {
    name: "resources",
    label: "Vault Resources",
    type: "array",
    addLabel: "+ Add Resource",
    tab: "3. Resources",
    fields: [
      { name: "slug", label: "Resource Slug", type: "text", placeholder: "best-hermes-use-cases", tab: "Details" },
      { name: "badgeText", label: "Card Tag", type: "text", placeholder: "RESOURCE", tab: "Details" },
      { name: "title", label: "Title", type: "text", tab: "Details" },
      { name: "description", label: "Short Description", type: "textarea", tab: "Details" },
      { name: "thumbnailUrl", label: "Thumbnail Image", type: "image", tab: "Media & Link" },
      { name: "videoUrl", label: "Video / Post URL (YT, X, etc.)", type: "text", placeholder: "https://www.youtube.com/watch?v=...", tab: "Media & Link" },
      { name: "keywords", label: "Match Keywords", type: "text", placeholder: "hermes, github, claude", tab: "Media & Link" },
      { name: "resourceUrl", label: "Resource / File URL", type: "url", tab: "Media & Link" },
      { name: "ctaLabel", label: "Button Label", type: "text", placeholder: "View Resource ↗", tab: "Media & Link" },
    ],
  },
];

export const ResourceVaultSectionDefaultData = {
  eyebrow: "THE NEXT NEW THING",
  title: "Resource Vault",
  subtitle: "Every playbook, SOP, tool, and research piece we've ever given away — all in one place.",
  emailPrompt: "Enter your email to unlock all resources instantly.",
  emailPlaceholder: "you@example.com",
  unlockButtonText: "Unlock →",
  lockedCardPrompt: "Enter your email above to access",
  cardBadgeText: "RESOURCE",
  cardCtaLabel: "View Resource ↗",
  listLayout: "2col",
  bottomTitle: "Ready to unlock everything?",
  bottomSubtitle: "One email. Instant access to every resource above — plus future drops.",
  bottomCtaText: "Enter your email ↑",
  showBuiltInBadge: "yes",
  brandEmoji: "🧨",
  brandLogoUrl: "",
  brandName: "The Next New Thing",
  creatorHandle: "@creator",
  shareBaseUrl: "",
  askAttribution: "yes",
  attributionQuestion: "I'll take you straight to your resource — but real quick first, where'd you find us?",
  attributionOptions: "YouTube Shorts, YouTube video, Instagram, TikTok, X / Twitter, Newsletter, Friend, Other",
  finderIntro: "Nice. Now — tell me what you're looking for and I'll take you straight to it.",
  finderQuestion: "Which video, playbook, or resource do you want?",
  finderPlaceholder: "e.g. YouTube link, Liam Lawson interview, MCP tools...",
  bgColor: "var(--surface-1)",
  bgImageUrl: "",
  bgOverlayColor: "rgba(0, 0, 0, 0.35)",
  cardBgColor: "var(--surface-2)",
  titleColor: "var(--text-primary)",
  subtitleColor: "var(--text-secondary)",
  accentColor: "var(--button-primary-bg)",
  buttonBgColor: "var(--button-primary-bg)",
  buttonTextColor: "var(--button-primary-text)",
  resources: ResourceVaultDefaultItems,
};

const matchVaultResource = (queryRaw: string, items: ResourceVaultItem[]): number => {
  const q = queryRaw.trim();
  if (!q || items.length === 0) return -1;

  const ytQueryId = getYouTubeEmbedId(q);
  const normQueryUrl = normalizePostUrl(q);
  const lowerQuery = q.toLowerCase();
  const slugQuery = slugifyResourceKey(q);

  // 1. Exact YouTube video ID match
  if (ytQueryId) {
    const ytMatch = items.findIndex((it) => {
      const itemYt = it.videoUrl ? getYouTubeEmbedId(it.videoUrl) : null;
      const resYt = it.resourceUrl ? getYouTubeEmbedId(it.resourceUrl) : null;
      return itemYt === ytQueryId || resYt === ytQueryId;
    });
    if (ytMatch !== -1) return ytMatch;
  }

  // 2. Normalized post URL / video URL match
  if (normQueryUrl) {
    const urlMatch = items.findIndex((it) => {
      const vUrl = normalizePostUrl(it.videoUrl);
      const rUrl = normalizePostUrl(it.resourceUrl);
      return (vUrl && (normQueryUrl === vUrl || normQueryUrl.includes(vUrl) || vUrl.includes(normQueryUrl))) ||
        (rUrl && (normQueryUrl === rUrl || normQueryUrl.includes(rUrl)));
    });
    if (urlMatch !== -1) return urlMatch;
  }

  // 3. Slug match
  if (slugQuery) {
    const slugMatch = items.findIndex((it, i) => {
      const s = slugifyResourceKey(it.slug) || slugifyResourceKey(it.title) || `drop-${i + 1}`;
      return s === slugQuery;
    });
    if (slugMatch !== -1) return slugMatch;
  }

  // 4. Keyword or title/description text match
  const kwMatch = items.findIndex((it) => {
    const kws = (it.keywords || "")
      .split(/[,;\n]+/)
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);
    if (kws.some((kw) => lowerQuery.includes(kw) || kw.includes(lowerQuery))) {
      return true;
    }
    const hay = `${it.title || ""} ${it.description || ""}`.toLowerCase();
    return hay.includes(lowerQuery);
  });

  return kwMatch;
};

const RV_SPARKLES = [
  { left: 8, delay: 0, dur: 2.3, color: "#f59e0b", drift: -22 },
  { left: 16, delay: 0.08, dur: 2.5, color: "#ec4899", drift: 18 },
  { left: 26, delay: 0.04, dur: 2.2, color: "#3b82f6", drift: -16 },
  { left: 36, delay: 0.14, dur: 2.6, color: "#10b981", drift: 24 },
  { left: 46, delay: 0.05, dur: 2.4, color: "#f97316", drift: -20 },
  { left: 56, delay: 0.12, dur: 2.5, color: "#8b5cf6", drift: 16 },
  { left: 66, delay: 0.03, dur: 2.25, color: "#eab308", drift: -14 },
  { left: 76, delay: 0.16, dur: 2.6, color: "#ef4444", drift: 22 },
  { left: 86, delay: 0.09, dur: 2.35, color: "#06b6d4", drift: -18 },
  { left: 93, delay: 0.18, dur: 2.55, color: "#f59e0b", drift: -12 },
];

export const ResourceVaultSection = component$<ResourceVaultSectionProps>(
  ({ data: inputData, order, previewMode = false, editable = false, pageShareBaseUrl, onSubscribeEmail$ }) => {
    useStylesScoped$(`
      @keyframes rvConfetti {
        0% {
          opacity: 0;
          transform: translate3d(0, -16px, 0) scale(0.75) rotate(0deg);
        }
        12% {
          opacity: 1;
        }
        82% {
          opacity: 0.9;
        }
        100% {
          opacity: 0;
          transform: translate3d(var(--rv-drift, 14px), 380px, 0) scale(0.85) rotate(420deg);
        }
      }

      @keyframes rvPopIn {
        from {
          opacity: 0;
          transform: translateY(10px) scale(0.98);
        }
        to {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
      }

      .rv-section {
        position: relative;
        width: 100%;
        padding: 0;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: center;
        color: var(--text-primary);
        font-family: inherit;
        overflow: hidden;
      }

      .rv-section button {
        text-transform: none !important;
        letter-spacing: normal !important;
      }

      .rv-bg-media {
        position: absolute;
        inset: 0;
        background-size: cover;
        background-position: center;
        background-repeat: no-repeat;
        z-index: 0;
        pointer-events: none;
      }

      .rv-bg-overlay {
        position: absolute;
        inset: 0;
        z-index: 0;
        pointer-events: none;
      }

      .rv-sparkle-layer {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        height: 400px;
        pointer-events: none;
        overflow: hidden;
        z-index: 100020;
      }

      .rv-sparkle-piece {
        position: absolute;
        top: -8px;
        width: 8px;
        height: 12px;
        border-radius: 2px;
        animation-name: rvConfetti;
        animation-timing-function: cubic-bezier(0.2, 0.7, 0.3, 1);
        animation-fill-mode: forwards;
      }

      .rv-shell {
        position: relative;
        z-index: 2;
        width: 100%;
        display: flex;
        flex-direction: column;
      }

      .rv-hero-band {
        width: 100%;
        background: var(--surface-2);
        border-bottom: 1px solid var(--border);
        padding: 3.75rem 2rem 2.5rem;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: center;
      }

      .rv-hero-inner {
        width: 100%;
        max-width: 920px;
        display: flex;
        flex-direction: column;
        gap: 1.5rem;
      }

      .rv-grid-band {
        width: 100%;
        padding: 2.5rem 2rem;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: center;
      }

      .rv-grid-inner {
        width: 100%;
        max-width: 920px;
      }

      .rv-bottom-band {
        width: 100%;
        background: var(--surface-2);
        border-top: 1px solid var(--border);
        padding: 2.75rem 2rem 3rem;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 1.5rem;
      }

      .rv-builder-panel {
        width: 100%;
        max-width: 920px;
        display: flex;
        flex-direction: column;
        gap: 0.625rem;
        padding: 0.75rem;
        border-radius: 0.75rem;
        background: var(--surface-2);
        border: 1px solid var(--border);
        box-sizing: border-box;
      }

      .rv-builder-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.5rem;
        flex-wrap: wrap;
      }

      .rv-builder-group {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        background: var(--surface-3);
        padding: 2px;
        border-radius: 0.5rem;
        min-height: 32px;
        box-sizing: border-box;
        flex-wrap: wrap;
      }

      .rv-builder-pill {
        border: none;
        background: transparent;
        color: var(--text-secondary);
        font-size: 0.8125rem;
        font-weight: 500;
        padding: 0 0.75rem;
        height: 28px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: 0.375rem;
        cursor: pointer;
        transition: background 0.15s ease, color 0.15s ease;
        white-space: nowrap;
      }

      .rv-builder-pill.active {
        background: var(--surface-2);
        color: var(--text-primary);
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
      }

      .rv-builder-select {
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

      .rv-share-item {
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

      .rv-share-url {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        color: var(--text-secondary);
        font-size: 11px;
      }

      .rv-share-copy-btn {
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

      .rv-hero {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 0.625rem;
        padding-bottom: 0.5rem;
      }

      .rv-eyebrow {
        font-size: 0.71875rem;
        font-weight: 700;
        letter-spacing: 0.1em;
        text-transform: uppercase;
      }

      .rv-title {
        margin: 0;
        font-size: clamp(2.1rem, 4.2vw, 3rem);
        font-weight: 800;
        line-height: 1.08;
        letter-spacing: -0.025em;
        color: var(--text-primary);
      }

      .rv-subtitle {
        margin: 0.125rem 0 0;
        max-width: 540px;
        font-size: 0.96875rem;
        line-height: 1.5;
        color: var(--text-secondary);
      }

      .rv-hero-email-area {
        margin-top: 0.875rem;
        width: 100%;
        max-width: 440px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.5rem;
      }

      .rv-email-caption {
        margin: 0;
        font-size: 0.8125rem;
        color: var(--text-secondary);
      }

      .rv-email-form {
        display: flex;
        align-items: stretch;
        gap: 0.5rem;
        width: 100%;
      }

      .rv-input {
        flex: 1;
        min-width: 0;
        height: 2.75rem;
        padding: 0 0.875rem;
        border-radius: 0.5rem;
        border: 1px solid var(--border);
        background: var(--surface-2);
        color: var(--text-primary);
        font-size: 0.9rem;
        outline: none;
        box-sizing: border-box;
      }

      .rv-input:focus {
        border-color: var(--text-primary);
      }

      .rv-input.has-error {
        border-color: var(--error, #EF4444);
      }

      .rv-input::placeholder {
        color: var(--text-secondary);
        opacity: 0.7;
      }

      .rv-unlock-btn {
        height: 2.75rem;
        padding: 0 1.25rem;
        border: none;
        border-radius: 0.5rem;
        font-size: 0.875rem;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.375rem;
        transition: opacity 140ms ease, filter 140ms ease;
      }

      .rv-unlock-btn:disabled {
        opacity: 0.55;
        cursor: not-allowed;
      }

      .rv-unlocked-banner {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.625rem;
        justify-content: center;
        margin-top: 0.625rem;
        font-size: 0.9rem;
        font-weight: 600;
        text-align: center;
      }

      .rv-finder-reopen {
        border: 1px solid var(--border);
        background: var(--surface-1);
        color: var(--text-primary);
        border-radius: 0.5rem;
        padding: 0.375rem 0.75rem;
        font-size: 0.78125rem;
        font-weight: 600;
        cursor: pointer;
      }

      .rv-error-msg {
        margin: 0;
        font-size: 0.78125rem;
        color: var(--error, #EF4444);
        font-weight: 500;
      }

      /* 2-column & 1-column horizontal resource grids */
      .rv-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1.5rem;
        width: 100%;
      }

      .rv-grid.layout-1col {
        grid-template-columns: minmax(0, 1fr);
        gap: 1rem;
      }

      .rv-card {
        display: flex;
        flex-direction: column;
        border-radius: 0.75rem;
        border: 1px solid var(--border);
        overflow: hidden;
        transition: transform 150ms ease, box-shadow 150ms ease;
      }

      .rv-card.layout-1col {
        display: grid;
        grid-template-columns: minmax(220px, 310px) minmax(0, 1fr);
        align-items: stretch;
        padding: 0;
      }

      .rv-card:hover {
        transform: translateY(-2px);
        box-shadow: 0 10px 24px rgba(0, 0, 0, 0.06);
      }

      .rv-thumb-wrap {
        position: relative;
        width: 100%;
        aspect-ratio: 16 / 9;
        background: var(--surface-3);
        overflow: hidden;
      }

      .rv-card.layout-1col .rv-thumb-wrap {
        height: 100%;
        margin: 0;
        padding: 0;
      }

      .rv-thumb-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
        transition: filter 220ms ease, transform 220ms ease;
      }

      .rv-thumb-img.is-locked {
        filter: blur(4px) brightness(0.76);
        transform: scale(1.04);
      }

      .rv-thumb-placeholder {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: linear-gradient(135deg, #1f2937 0%, #0f172a 100%);
        color: #f8fafc;
        font-size: 1.5rem;
        font-weight: 800;
        padding: 1.25rem;
        box-sizing: border-box;
        text-align: center;
      }

      .rv-card-badge {
        position: absolute;
        top: 0.75rem;
        left: 0.75rem;
        z-index: 2;
        padding: 0.25rem 0.625rem;
        border-radius: 999px;
        font-size: 0.6875rem;
        font-weight: 700;
        letter-spacing: 0.05em;
        text-transform: uppercase;
      }

      .rv-lock-overlay {
        position: absolute;
        inset: 0;
        z-index: 2;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(15, 23, 42, 0.22);
      }

      .rv-lock-pill {
        display: inline-flex;
        align-items: center;
        gap: 0.375rem;
        padding: 0.375rem 0.75rem;
        border-radius: 999px;
        background: rgba(17, 24, 39, 0.78);
        color: #ffffff;
        font-size: 0.78125rem;
        font-weight: 600;
        backdrop-filter: blur(6px);
      }

      .rv-card-body {
        display: flex;
        flex-direction: column;
        gap: 0.4375rem;
        padding: 1.125rem 1.25rem 1.25rem;
        flex: 1;
      }

      .rv-card-title {
        margin: 0;
        font-size: 1.0625rem;
        font-weight: 700;
        line-height: 1.3;
        color: var(--text-primary);
      }

      .rv-card-desc {
        margin: 0;
        font-size: 0.84375rem;
        line-height: 1.45;
        color: var(--text-secondary);
      }

      .rv-card-footer {
        margin-top: auto;
        padding-top: 0.5rem;
      }

      .rv-locked-hint {
        font-size: 0.8125rem;
        font-style: italic;
        color: var(--text-secondary);
        opacity: 0.85;
      }

      .rv-card-link {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        font-size: 0.84375rem;
        font-weight: 600;
        text-decoration: underline;
        text-underline-offset: 3px;
      }

      /* Bottom CTA Block inside full-width rv-bottom-band */
      .rv-bottom-cta {
        width: 100%;
        max-width: 920px;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 0.625rem;
      }

      .rv-bottom-title {
        margin: 0;
        font-size: 1.625rem;
        font-weight: 800;
        line-height: 1.2;
        color: var(--text-primary);
      }

      .rv-bottom-sub {
        margin: 0;
        max-width: 440px;
        font-size: 0.9rem;
        line-height: 1.5;
        color: var(--text-secondary);
      }

      .rv-bottom-btn {
        margin-top: 0.5rem;
        height: 2.75rem;
        padding: 0 1.375rem;
        border: none;
        border-radius: 0.5rem;
        font-size: 0.875rem;
        font-weight: 600;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.375rem;
      }

      .rv-footer-badge-wrap {
        display: flex;
        justify-content: center;
      }

      .rv-builtin-pill {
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

      .rv-builtin-pill:hover {
        opacity: 0.9;
      }

      /* Concierge Popup Modal */
      .rv-modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 100000;
        background: rgba(15, 23, 42, 0.48);
        backdrop-filter: blur(4px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 1rem;
        box-sizing: border-box;
      }

      .rv-modal-card {
        width: 100%;
        max-width: 470px;
        max-height: 88vh;
        background: var(--surface-1);
        border: 1px solid var(--border);
        border-radius: 0.875rem;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.25);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        animation: rvPopIn 220ms cubic-bezier(0.16, 1, 0.3, 1);
      }

      .rv-modal-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0.875rem 1.125rem;
        background: var(--surface-2);
        border-bottom: 1px solid var(--border);
      }

      .rv-modal-brand {
        display: flex;
        align-items: center;
        gap: 0.5625rem;
        min-width: 0;
      }

      .rv-modal-logo {
        width: 24px;
        height: 24px;
        border-radius: 0.375rem;
        object-fit: cover;
        flex-shrink: 0;
      }

      .rv-modal-meta {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }

      .rv-modal-name {
        font-size: 0.875rem;
        font-weight: 700;
        color: var(--text-primary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .rv-modal-online {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-size: 0.6875rem;
        color: var(--text-secondary);
      }

      .rv-online-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #22c55e;
      }

      .rv-modal-close {
        width: 28px;
        height: 28px;
        border-radius: 0.5rem;
        border: none;
        background: transparent;
        color: var(--text-secondary);
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .rv-modal-close:hover {
        background: var(--surface-3);
        color: var(--text-primary);
      }

      .rv-modal-body {
        padding: 1.125rem;
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        overflow-y: auto;
      }

      .rv-chat-bubble {
        align-self: flex-start;
        max-width: 88%;
        padding: 0.6875rem 0.9375rem;
        border-radius: 0.75rem;
        background: var(--surface-2);
        border: 1px solid var(--border);
        color: var(--text-primary);
        font-size: 0.9rem;
        line-height: 1.45;
        word-break: break-word;
      }

      .rv-chat-user-bubble {
        align-self: flex-end;
        max-width: 88%;
        padding: 0.6875rem 0.9375rem;
        border-radius: 0.75rem;
        background: var(--surface-3);
        color: var(--text-primary);
        font-size: 0.875rem;
        line-height: 1.4;
        word-break: break-all;
      }

      .rv-options-box {
        padding: 0.75rem;
        border-radius: 0.75rem;
        background: var(--surface-2);
        border: 1px solid var(--border);
        display: flex;
        flex-wrap: wrap;
        gap: 0.4375rem;
      }

      .rv-option-pill {
        padding: 0.4375rem 0.75rem;
        border-radius: 999px;
        border: 1px solid var(--border);
        background: var(--surface-1);
        color: var(--text-primary);
        font-size: 0.8125rem;
        font-weight: 500;
        cursor: pointer;
        transition: border-color 140ms ease, background-color 140ms ease;
      }

      .rv-option-pill:hover {
        border-color: var(--text-primary);
        background: var(--surface-3);
      }

      .rv-finder-wrap {
        margin-top: 0.25rem;
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.375rem 0.375rem 0.375rem 0.875rem;
        border-radius: 0.75rem;
        border: 1.5px solid var(--accent, #C56B27);
        background: var(--surface-2);
      }

      .rv-finder-input {
        flex: 1;
        min-width: 0;
        border: none;
        background: transparent;
        outline: none;
        color: var(--text-primary);
        font-size: 0.875rem;
        padding: 0.375rem 0;
      }

      .rv-finder-input::placeholder {
        color: var(--text-secondary);
        opacity: 0.75;
      }

      .rv-finder-send {
        width: 34px;
        height: 34px;
        border-radius: 0.5rem;
        border: none;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      .rv-skip-btn {
        align-self: center;
        border: none;
        background: transparent;
        color: var(--text-secondary);
        font-size: 0.8125rem;
        font-weight: 500;
        cursor: pointer;
        padding: 0.25rem 0.5rem;
      }

      .rv-skip-btn:hover {
        color: var(--text-primary);
      }

      .rv-result-card {
        align-self: flex-start;
        max-width: 90%;
        padding: 0.8125rem 0.9375rem;
        border-radius: 0.75rem;
        background: var(--surface-2);
        border: 1px solid var(--border);
        display: flex;
        flex-direction: column;
        gap: 0.625rem;
      }

      .rv-result-title {
        font-size: 0.9375rem;
        font-weight: 700;
        color: var(--text-primary);
      }

      .rv-result-btn {
        display: inline-flex;
        align-items: center;
        gap: 0.375rem;
        align-self: flex-start;
        padding: 0.5rem 0.9375rem;
        border-radius: 999px;
        font-size: 0.8125rem;
        font-weight: 600;
        text-decoration: none;
        cursor: pointer;
        border: none;
      }

      .rv-browse-pill {
        align-self: flex-start;
        padding: 0.5625rem 1rem;
        border-radius: 999px;
        border: none;
        font-size: 0.8125rem;
        font-weight: 600;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 0.375rem;
      }

      @media (max-width: 640px) {
        .rv-hero-band {
          padding: 2.5rem 1rem 2rem;
        }
        .rv-grid-band {
          padding: 1.75rem 1rem;
        }
        .rv-bottom-band {
          padding: 2.25rem 1rem 2.5rem;
        }
        .rv-grid,
        .rv-grid.layout-1col {
          grid-template-columns: 1fr;
          gap: 1.125rem;
        }
        .rv-card.layout-1col {
          grid-template-columns: 1fr;
        }
        .rv-email-form {
          flex-direction: column;
        }
        .rv-input {
          flex: none;
          width: 100%;
          height: 2.75rem;
          min-height: 2.75rem;
        }
        .rv-unlock-btn {
          width: 100%;
        }
      }

      :global([data-device-mode="mobile"]) .rv-hero-band {
        padding: 2.5rem 1rem 2rem !important;
      }
      :global([data-device-mode="mobile"]) .rv-grid-band {
        padding: 1.75rem 1rem !important;
      }
      :global([data-device-mode="mobile"]) .rv-bottom-band {
        padding: 2.25rem 1rem 2.5rem !important;
      }
      :global([data-device-mode="mobile"]) .rv-grid,
      :global([data-device-mode="mobile"]) .rv-grid.layout-1col {
        grid-template-columns: 1fr !important;
        gap: 1.125rem !important;
      }
      :global([data-device-mode="mobile"]) .rv-card.layout-1col {
        grid-template-columns: 1fr !important;
      }
      :global([data-device-mode="mobile"]) .rv-email-form {
        flex-direction: column !important;
      }
      :global([data-device-mode="mobile"]) .rv-input {
        flex: none !important;
        width: 100% !important;
        height: 2.75rem !important;
        min-height: 2.75rem !important;
      }
      :global([data-device-mode="mobile"]) .rv-unlock-btn {
        width: 100% !important;
      }
    `);

    const loc = useLocation();
    const d = {
      ...ResourceVaultSectionDefaultData,
      ...(typeof inputData === "object" && inputData !== null ? inputData : {}),
    };

    const resources: ResourceVaultItem[] =
      Array.isArray(d.resources) && d.resources.length > 0
        ? d.resources
        : ResourceVaultDefaultItems;

    const cleanHandle = (d.creatorHandle || "creator").trim().replace(/^@+/, "") || "creator";
    const storageKey = `bk_rv_unlocked_${cleanHandle}`;

    const rawResQuery = (
      loc.url.searchParams.get("resource") ||
      loc.url.searchParams.get("drop") ||
      ""
    ).trim();
    const initialQueryIdx = rawResQuery ? matchVaultResource(rawResQuery, resources) : -1;

    let persistedUnlocked = false;
    try {
      persistedUnlocked =
        typeof window !== "undefined" &&
        window.localStorage?.getItem(storageKey) === "1";
    } catch {
      persistedUnlocked = false;
    }

    const emailInput = useSignal("");
    const emailError = useSignal("");
    const submitting = useSignal(false);
    const hasUnlocked = useSignal(false);
    const popupOpen = useSignal(false);
    const popupStep = useSignal<"attribution" | "finder" | "result">("attribution");
    const finderInput = useSignal(rawResQuery);
    const lastQuery = useSignal(rawResQuery);
    const matchedIndex = useSignal(initialQueryIdx !== -1 ? initialQueryIdx : -1);
    const previewSelectedIdx = useSignal(0);
    const previewLayoutOverride = useSignal<"2col" | "1col" | null>(null);
    const copiedShare = useSignal(false);
    const sparkleActive = useSignal(false);
    const sparkleKey = useSignal(0);

    const activeListLayout: "2col" | "1col" =
      previewLayoutOverride.value ||
      (d.listLayout === "1col" ? "1col" : "2col");
    const isUnlocked = hasUnlocked.value || persistedUnlocked;
    const btnBg = d.buttonBgColor || "var(--button-primary-bg)";
    const btnText = d.buttonTextColor || "var(--button-primary-text)";
    const accentColor = d.accentColor || btnBg;

    const runtimeBase =
      d.shareBaseUrl?.trim() ||
      pageShareBaseUrl?.trim() ||
      (typeof window !== "undefined" && !window.location.pathname.includes("/dashboard/")
        ? `${window.location.origin}${window.location.pathname}`
        : "");

    const attrOptions = (
      d.attributionOptions ||
      "YouTube Shorts, YouTube video, Instagram, TikTok, X / Twitter, Newsletter, Friend, Other"
    )
      .split(/[\n,]+/)
      .map((s: string) => s.trim())
      .filter(Boolean);

    const askAttributionEnabled = d.askAttribution !== "no" && attrOptions.length > 0;

    useOnDocument(
      "keydown",
      $((e: KeyboardEvent) => {
        if (e.key === "Escape" && popupOpen.value) {
          popupOpen.value = false;
        }
      })
    );

    const triggerSparkle$ = $(() => {
      sparkleKey.value += 1;
      sparkleActive.value = true;
      setTimeout(() => {
        sparkleActive.value = false;
      }, 3100);
    });

    const scrollToEmailInput$ = $(() => {
      if (typeof document === "undefined") return;
      const el = document.getElementById("rv-email-input") as HTMLInputElement | null;
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => el.focus(), 250);
      }
    });

    const handleUnlock$ = $(async () => {
      if (editable) {
        hasUnlocked.value = true;
        popupStep.value = askAttributionEnabled ? "attribution" : "finder";
        popupOpen.value = true;
        triggerSparkle$();
        return;
      }
      if (submitting.value) return;

      const emailVal = emailInput.value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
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
              source: "resource_vault",
            }),
          });
          if (!resp.ok) {
            const errBody = (await resp.json().catch(() => null)) as { error?: string } | null;
            throw new Error(errBody?.error || "Unable to unlock vault right now.");
          }
        }
      } catch (err: any) {
        emailError.value =
          typeof err?.message === "string" && err.message.trim()
            ? err.message.trim()
            : "Unable to unlock vault right now.";
        submitting.value = false;
        return;
      }

      submitting.value = false;
      hasUnlocked.value = true;
      try {
        if (typeof window !== "undefined") {
          window.localStorage?.setItem(storageKey, "1");
        }
      } catch {
        // ignore storage restrictions
      }

      triggerSparkle$();
      if (initialQueryIdx !== -1) {
        lastQuery.value = rawResQuery;
        matchedIndex.value = initialQueryIdx;
        popupStep.value = "result";
      } else {
        popupStep.value = askAttributionEnabled ? "attribution" : "finder";
      }
      popupOpen.value = true;
    });

    const handleFinderSubmit$ = $(() => {
      const q = finderInput.value.trim();
      if (!q) return;
      lastQuery.value = q;
      matchedIndex.value = matchVaultResource(q, resources);
      popupStep.value = "result";
    });

    const activeMatchedResource =
      matchedIndex.value >= 0 && resources[matchedIndex.value]
        ? resources[matchedIndex.value]
        : null;

    const builderSelectedRes = resources[previewSelectedIdx.value] || resources[0];

    return (
      <section
        class="rv-section"
        aria-label={d.title || "Resource Vault"}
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
              class="rv-bg-media"
              data-field="bgImageUrl"
              data-element-type="image"
              style={{ backgroundImage: `url("${d.bgImageUrl}")` }}
            />
            <div
              class="rv-bg-overlay"
              style={{ background: d.bgOverlayColor || "rgba(0, 0, 0, 0.35)" }}
            />
          </>
        )}

        {sparkleActive.value && (
          <div key={`rv-sp-${sparkleKey.value}`} class="rv-sparkle-layer" aria-hidden="true">
            {RV_SPARKLES.map((sp, i) => (
              <div
                key={`rv-c-${i}`}
                class="rv-sparkle-piece"
                style={{
                  left: `${sp.left}%`,
                  backgroundColor: sp.color,
                  animationDuration: `${sp.dur}s`,
                  animationDelay: `${sp.delay}s`,
                  ["--rv-drift" as any]: `${sp.drift}px`,
                }}
              />
            ))}
          </div>
        )}

        <div class="rv-shell">
          {/* Top Hero Full-Width Band with Bottom Stroke */}
          <div class="rv-hero-band">
            <div class="rv-hero-inner">
              {/* Desktop Builder Preview Toolbar (hidden on web) */}
              {editable && !previewMode && (
                <div class="rv-builder-panel" aria-label="Vault Builder Controls">
                  <div class="rv-builder-top">
                    <div class="rv-builder-group">
                      <button
                        type="button"
                        class={`rv-builder-pill ${!isUnlocked && !popupOpen.value ? "active" : ""}`}
                        onClick$={() => {
                          hasUnlocked.value = false;
                          popupOpen.value = false;
                        }}
                      >
                        Locked
                      </button>
                      <button
                        type="button"
                        class={`rv-builder-pill ${isUnlocked && !popupOpen.value ? "active" : ""}`}
                        onClick$={() => {
                          hasUnlocked.value = true;
                          popupOpen.value = false;
                        }}
                      >
                        Unlocked Grid
                      </button>
                      <button
                        type="button"
                        class={`rv-builder-pill ${popupOpen.value && popupStep.value === "attribution" ? "active" : ""}`}
                        onClick$={() => {
                          hasUnlocked.value = true;
                          popupStep.value = "attribution";
                          popupOpen.value = true;
                        }}
                      >
                        Popup: Source
                      </button>
                      <button
                        type="button"
                        class={`rv-builder-pill ${popupOpen.value && popupStep.value === "finder" ? "active" : ""}`}
                        onClick$={() => {
                          hasUnlocked.value = true;
                          popupStep.value = "finder";
                          popupOpen.value = true;
                        }}
                      >
                        Popup: Video Finder
                      </button>
                      <button
                        type="button"
                        class={`rv-builder-pill ${popupOpen.value && popupStep.value === "result" ? "active" : ""}`}
                        onClick$={() => {
                          hasUnlocked.value = true;
                          matchedIndex.value = previewSelectedIdx.value;
                          lastQuery.value =
                            builderSelectedRes?.videoUrl ||
                            builderSelectedRes?.title ||
                            "https://www.youtube.com/watch?v=GZtLsvklYBI";
                          popupStep.value = "result";
                          popupOpen.value = true;
                        }}
                      >
                        Popup: Match
                      </button>
                    </div>

                    <div class="rv-builder-group">
                      <button
                        type="button"
                        class={`rv-builder-pill ${activeListLayout === "2col" ? "active" : ""}`}
                        onClick$={() => {
                          previewLayoutOverride.value = "2col";
                        }}
                      >
                        2 Col
                      </button>
                      <button
                        type="button"
                        class={`rv-builder-pill ${activeListLayout === "1col" ? "active" : ""}`}
                        onClick$={() => {
                          previewLayoutOverride.value = "1col";
                        }}
                      >
                        1 Col
                      </button>
                    </div>

                    <select
                      class="rv-builder-select"
                      aria-label="Select resource to copy link"
                      value={String(previewSelectedIdx.value)}
                      onChange$={(e) => {
                        const next = parseInt((e.target as HTMLSelectElement).value, 10);
                        if (!isNaN(next)) {
                          previewSelectedIdx.value = next;
                          matchedIndex.value = next;
                        }
                      }}
                    >
                      {resources.map((res, rIdx) => (
                        <option key={`rv-sel-${rIdx}`} value={String(rIdx)}>
                          {`${rIdx + 1}. ${res.title || res.slug || `Resource ${rIdx + 1}`}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  {(() => {
                    const fullShareUrl = buildResourceShareLink(
                      runtimeBase,
                      builderSelectedRes?.slug,
                      builderSelectedRes?.title,
                      previewSelectedIdx.value
                    );
                    return (
                      <div class="rv-share-item">
                        {fullShareUrl ? (
                          <>
                            <span class="rv-share-url" title={fullShareUrl}>
                              {fullShareUrl}
                            </span>
                            <button
                              type="button"
                              class="rv-share-copy-btn"
                              onClick$={async () => {
                                try {
                                  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
                                    await navigator.clipboard.writeText(fullShareUrl);
                                  }
                                  copiedShare.value = true;
                                  setTimeout(() => {
                                    copiedShare.value = false;
                                  }, 1800);
                                } catch {
                                  // ignore clipboard denial
                                }
                              }}
                            >
                              {copiedShare.value ? "Copied ✓" : "Copy link"}
                            </button>
                          </>
                        ) : (
                          <span class="rv-share-url">
                            Deploy to get link
                          </span>
                        )}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Top Hero */}
              <div class="rv-hero">
            {(d.eyebrow || editable) && (
              <div
                class="rv-eyebrow"
                data-field="eyebrow"
                contentEditable={editable ? "true" : undefined}
                style={{ color: accentColor }}
              >
                {d.eyebrow || "THE NEXT NEW THING"}
              </div>
            )}
            <h1
              class="rv-title"
              data-field="title"
              contentEditable={editable ? "true" : undefined}
              style={{ color: d.titleColor || "var(--text-primary)" }}
            >
              {d.title || "Resource Vault"}
            </h1>
            {(d.subtitle || editable) && (
              <p
                class="rv-subtitle"
                data-field="subtitle"
                contentEditable={editable ? "true" : undefined}
                style={{ color: d.subtitleColor || "var(--text-secondary)" }}
              >
                {d.subtitle ||
                  "Every playbook, SOP, tool, and research piece we've ever given away — all in one place."}
              </p>
            )}

            {!isUnlocked ? (
              <div class="rv-hero-email-area">
                <p
                  class="rv-email-caption"
                  data-field="emailPrompt"
                  contentEditable={editable ? "true" : undefined}
                >
                  {d.emailPrompt || "Enter your email to unlock all resources instantly."}
                </p>
                <div class="rv-email-form">
                  <input
                    id="rv-email-input"
                    type="email"
                    name="email"
                    autocomplete="email"
                    class={`rv-input ${emailError.value ? "has-error" : ""}`}
                    aria-label={d.emailPlaceholder || "you@example.com"}
                    placeholder={d.emailPlaceholder || "you@example.com"}
                    value={emailInput.value}
                    disabled={submitting.value}
                    onInput$={(e) => {
                      emailInput.value = (e.target as HTMLInputElement).value;
                      if (emailError.value) emailError.value = "";
                    }}
                    onKeyDown$={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleUnlock$();
                      }
                    }}
                  />
                  <button
                    type="button"
                    class="rv-unlock-btn"
                    data-field="unlockButtonText"
                    data-element-type="button"
                    data-color-field="buttonBgColor"
                    data-current-color={btnBg}
                    disabled={submitting.value}
                    style={{ background: btnBg, color: btnText }}
                    onClick$={handleUnlock$}
                  >
                    {submitting.value ? "Unlocking…" : d.unlockButtonText || "Unlock →"}
                  </button>
                </div>
                {emailError.value && (
                  <p class="rv-error-msg" role="alert">
                    {emailError.value}
                  </p>
                )}
              </div>
            ) : (
              <div class="rv-unlocked-banner" style={{ color: accentColor }}>
                <span>🎉 You're in! All resources are unlocked below.</span>
                <button
                  type="button"
                  class="rv-finder-reopen"
                  onClick$={() => {
                    popupStep.value = "finder";
                    popupOpen.value = true;
                  }}
                >
                  Find by video / keyword
                </button>
              </div>
            )}
              </div>
            </div>
          </div>

          {/* 2-Column or 1-Column Resource Cards Grid */}
          <div class="rv-grid-band">
            <div class="rv-grid-inner">
              <div class={`rv-grid ${activeListLayout === "1col" ? "layout-1col" : ""}`}>
                {resources.map((res, rIdx) => {
                  const ytId = res.videoUrl ? getYouTubeEmbedId(res.videoUrl) : null;
                  const thumbSrc =
                    res.thumbnailUrl?.trim() ||
                    (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : "");
                  const cardLocked = !isUnlocked && !editable;

                  return (
                    <article
                      key={`rv-card-${rIdx}`}
                      class={`rv-card ${activeListLayout === "1col" ? "layout-1col" : ""}`}
                      style={{
                        background: d.cardBgColor || "var(--surface-2)",
                        cursor: cardLocked ? "pointer" : "default",
                      }}
                      onClick$={() => {
                        if (cardLocked) scrollToEmailInput$();
                      }}
                    >
                      <div class="rv-thumb-wrap">
                        <span
                          class="rv-card-badge"
                          style={{ background: btnBg, color: btnText }}
                        >
                          {res.badgeText || d.cardBadgeText || "RESOURCE"}
                        </span>

                        {thumbSrc ? (
                          <img
                            class={`rv-thumb-img ${cardLocked ? "is-locked" : ""}`}
                            src={thumbSrc}
                            alt={res.title || "Resource preview"}
                            width={480}
                            height={270}
                            loading="lazy"
                          />
                        ) : (
                          <div class={`rv-thumb-placeholder ${cardLocked ? "is-locked" : ""}`}>
                            <span>{res.title || "Resource"}</span>
                          </div>
                        )}

                        {cardLocked && (
                          <div class="rv-lock-overlay" aria-hidden="true">
                            <span class="rv-lock-pill">
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                              </svg>
                              <span>Locked</span>
                            </span>
                          </div>
                        )}
                      </div>

                      <div class="rv-card-body">
                        <h2
                          class="rv-card-title"
                          data-field={`resources.${rIdx}.title`}
                          contentEditable={editable ? "true" : undefined}
                          style={{ color: d.titleColor || "var(--text-primary)" }}
                        >
                          {res.title || `Resource ${rIdx + 1}`}
                        </h2>
                        {res.description && (
                          <p
                            class="rv-card-desc"
                            data-field={`resources.${rIdx}.description`}
                            contentEditable={editable ? "true" : undefined}
                            style={{ color: d.subtitleColor || "var(--text-secondary)" }}
                          >
                            {res.description}
                          </p>
                        )}

                        <div class="rv-card-footer">
                          {cardLocked ? (
                            <span class="rv-locked-hint">
                              {d.lockedCardPrompt || "Enter your email above to access"}
                            </span>
                          ) : (
                            <a
                              class="rv-card-link"
                              href={!editable ? res.resourceUrl || "#" : "#"}
                              target={!editable && res.resourceUrl?.startsWith("http") ? "_blank" : undefined}
                              rel={!editable && res.resourceUrl?.startsWith("http") ? "noopener noreferrer" : undefined}
                              style={{ color: accentColor }}
                              onClick$={(e) => {
                                if (editable) e.preventDefault();
                              }}
                            >
                              {res.ctaLabel || d.cardCtaLabel || "View Resource ↗"}
                            </a>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Full-Width Bottom Band with Top Stroke */}
          {(!isUnlocked || d.showBuiltInBadge !== "no") && (
            <div class="rv-bottom-band">
              {!isUnlocked && (
                <div class="rv-bottom-cta">
                  <h2
                    class="rv-bottom-title"
                    data-field="bottomTitle"
                    contentEditable={editable ? "true" : undefined}
                  >
                    {d.bottomTitle || "Ready to unlock everything?"}
                  </h2>
                  <p
                    class="rv-bottom-sub"
                    data-field="bottomSubtitle"
                    contentEditable={editable ? "true" : undefined}
                  >
                    {d.bottomSubtitle ||
                      "One email. Instant access to every resource above — plus future drops."}
                  </p>
                  <button
                    type="button"
                    class="rv-bottom-btn"
                    data-field="bottomCtaText"
                    style={{ background: btnBg, color: btnText }}
                    onClick$={scrollToEmailInput$}
                  >
                    {d.bottomCtaText || "Enter your email ↑"}
                  </button>
                </div>
              )}

              {d.showBuiltInBadge !== "no" && (
                <div class="rv-footer-badge-wrap">
                  <a
                    class="rv-builtin-pill"
                    href={!editable ? `https://businesskit.io/?ref=resource-vault-badge&utm_source=${encodeURIComponent(cleanHandle)}` : "#"}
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
          )}
        </div>

        {/* Concierge Popup Modal after Email Unlock */}
        {popupOpen.value && (
          <div
            class="rv-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={d.brandName || "Vault Concierge"}
            onClick$={(e) => {
              if (e.target === e.currentTarget) popupOpen.value = false;
            }}
          >
            <div class="rv-modal-card">
              <div class="rv-modal-header">
                <div class="rv-modal-brand">
                  {d.brandLogoUrl ? (
                    <img
                      class="rv-modal-logo"
                      src={d.brandLogoUrl}
                      alt={d.brandName || "Logo"}
                      width={24}
                      height={24}
                    />
                  ) : (
                    <span style={{ fontSize: "1.1rem" }}>{d.brandEmoji || "🧨"}</span>
                  )}
                  <div class="rv-modal-meta">
                    <span class="rv-modal-name">{d.brandName || "The Next New Thing"}</span>
                    <span class="rv-modal-online">
                      <span class="rv-online-dot" />
                      <span>online</span>
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  class="rv-modal-close"
                  aria-label="Close"
                  onClick$={() => {
                    popupOpen.value = false;
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              <div class="rv-modal-body">
                <div class="rv-chat-bubble">🎉 You're in. Vault unlocked.</div>

                {popupStep.value === "attribution" && (
                  <>
                    <div class="rv-chat-bubble">
                      {d.attributionQuestion ||
                        "I'll take you straight to your resource — but real quick first, where'd you find us?"}
                    </div>
                    <div class="rv-options-box">
                      {attrOptions.map((opt: string) => (
                        <button
                          key={`rv-attr-${opt}`}
                          type="button"
                          class="rv-option-pill"
                          onClick$={() => {
                            popupStep.value = "finder";
                          }}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      class="rv-skip-btn"
                      onClick$={() => {
                        popupOpen.value = false;
                      }}
                    >
                      Skip — just let me browse the vault →
                    </button>
                  </>
                )}

                {popupStep.value === "finder" && (
                  <>
                    <div class="rv-chat-bubble">
                      {d.finderIntro ||
                        "Nice. Now — tell me what you're looking for and I'll take you straight to it."}
                    </div>
                    <div class="rv-chat-bubble">
                      {d.finderQuestion || "Which video, playbook, or resource do you want?"}
                    </div>

                    <div class="rv-finder-wrap">
                      <input
                        type="text"
                        class="rv-finder-input"
                        placeholder={
                          d.finderPlaceholder ||
                          "e.g. YouTube link, Liam Lawson interview, MCP tools..."
                        }
                        value={finderInput.value}
                        onInput$={(e) => {
                          finderInput.value = (e.target as HTMLInputElement).value;
                        }}
                        onKeyDown$={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleFinderSubmit$();
                          }
                        }}
                      />
                      <button
                        type="button"
                        class="rv-finder-send"
                        aria-label="Find resource"
                        style={{ background: btnBg, color: btnText }}
                        onClick$={handleFinderSubmit$}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                          <line x1="12" y1="19" x2="12" y2="5" />
                          <polyline points="5 12 12 5 19 12" />
                        </svg>
                      </button>
                    </div>

                    <button
                      type="button"
                      class="rv-skip-btn"
                      onClick$={() => {
                        popupOpen.value = false;
                      }}
                    >
                      Skip — just let me browse the vault →
                    </button>
                  </>
                )}

                {popupStep.value === "result" && (
                  <>
                    <div class="rv-chat-bubble">
                      {d.finderIntro ||
                        "Nice. Now — tell me what you're looking for and I'll take you straight to it."}
                    </div>
                    <div class="rv-chat-bubble">
                      {d.finderQuestion || "Which video, playbook, or resource do you want?"}
                    </div>

                    {lastQuery.value && (
                      <div class="rv-chat-user-bubble">{lastQuery.value}</div>
                    )}

                    {activeMatchedResource ? (
                      <>
                        <div class="rv-chat-bubble">🎯 Boom. Here you go:</div>
                        <div class="rv-result-card">
                          <span class="rv-result-title">
                            {activeMatchedResource.title || "Unlocked Resource"}
                          </span>
                          <a
                            class="rv-result-btn"
                            href={!editable ? activeMatchedResource.resourceUrl || "#" : "#"}
                            target={
                              !editable && activeMatchedResource.resourceUrl?.startsWith("http")
                                ? "_blank"
                                : undefined
                            }
                            rel={
                              !editable && activeMatchedResource.resourceUrl?.startsWith("http")
                                ? "noopener noreferrer"
                                : undefined
                            }
                            style={{ background: btnBg, color: btnText }}
                            onClick$={(e) => {
                              if (editable) e.preventDefault();
                            }}
                          >
                            <span>
                              {activeMatchedResource.ctaLabel || d.cardCtaLabel || "View Resource ↗"}
                            </span>
                          </a>
                        </div>
                      </>
                    ) : (
                      <>
                        <div class="rv-chat-bubble">
                          Couldn't find an exact match for that link or keyword. Try another search or browse all unlocked resources below:
                        </div>
                        <div class="rv-finder-wrap">
                          <input
                            type="text"
                            class="rv-finder-input"
                            placeholder="Try another video URL or keyword..."
                            value={finderInput.value}
                            onInput$={(e) => {
                              finderInput.value = (e.target as HTMLInputElement).value;
                            }}
                            onKeyDown$={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleFinderSubmit$();
                              }
                            }}
                          />
                          <button
                            type="button"
                            class="rv-finder-send"
                            aria-label="Search again"
                            style={{ background: btnBg, color: btnText }}
                            onClick$={handleFinderSubmit$}
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                              <line x1="12" y1="19" x2="12" y2="5" />
                              <polyline points="5 12 12 5 19 12" />
                            </svg>
                          </button>
                        </div>
                      </>
                    )}

                    <button
                      type="button"
                      class="rv-browse-pill"
                      style={{ background: btnBg, color: btnText }}
                      onClick$={() => {
                        popupOpen.value = false;
                      }}
                    >
                      Browse the vault →
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    );
  }
);

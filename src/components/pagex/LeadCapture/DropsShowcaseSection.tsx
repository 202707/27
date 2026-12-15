// src/components/pagex/DropsShowcaseSection.tsx
// ============================================================================
// Drops Showcase Section Component (Full-Width Directory + Bottom Sheet)
//
// Full-width creator drops hub reusing shared skill-drop-shared config:
// 1. Top creator bar + dynamic "Follow on <top platform>" CTA pill.
// 2. Clean open-canvas headline + post URL / keyword matcher input + CTA.
// 3. Pinned drop dark split featured card(s) + clean list of remaining drops.
// 4. List/featured items show locked indicator if email gate is required, opening
//    into a bottom-to-top popup modal sheet (rounded top corners + close X).
// ============================================================================

import {
  component$,
  useSignal,
  useStylesScoped$,
  useOnDocument,
  $,
  type QRL,
} from "@builder.io/qwik";
import { useLocation } from "@builder.io/qwik-city";
import {
  type SkillDropFollowAction,
  type SkillDropItem,
  SkillDropDefaultFollowActions,
  SkillDropDefaultDrops,
  SkillDropSectionDefaultData,
  normalizeHandle,
  getYouTubeEmbedId,
  isDirectVideoUrl,
  parseDownloadsList,
  parseFilesList,
  parseHowToSteps,
  matchDrop,
  getFollowButtonLabel,
} from "./skill-drop-shared";

export interface DropsShowcaseSectionProps {
  data: any;
  order: number;
  previewMode?: boolean;
  editable?: boolean;
  onUpdate$?: any;
  onSubscribeEmail$?: QRL<(email: string) => Promise<void>>;
}

const renderFormattedText = (text: string) => {
  if (!text) return null;
  const cleaned =
    typeof text === "string"
      ? text
          .replace(/<!--[\s\S]*?-->/g, "")
          .replace(/<br\s*\/?[^>]*>/gi, "<br>")
          .replace(/\r\n|\r|\n/g, "<br>")
          .replace(/<\/?(?:span|div|p)[^>]*>/gi, "")
          .replace(/<(?!\/?br\b)[^>]*>/gi, "")
          .trim()
      : text;
  if (typeof cleaned === "string" && /<br\s*\/?>/i.test(cleaned)) {
    const parts = cleaned.split(/<br\s*\/?>/i);
    return (
      <>
        {parts.map((part, index) => (
          <>
            {part}
            {index < parts.length - 1 && <br />}
          </>
        ))}
      </>
    );
  }
  return cleaned;
};

const renderPlatformIcon = (platform?: string, size = 16) => {
  const key = (platform || "x").toLowerCase();
  switch (key) {
    case "x":
    case "twitter":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case "linkedin":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
        </svg>
      );
    case "telegram":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M21.94 3.45a1.5 1.5 0 0 0-1.56-.21L2.6 10.67a1.48 1.48 0 0 0 .1 2.77l4.47 1.48 1.72 5.41a1.1 1.1 0 0 0 1.85.44l2.53-2.56 4.55 3.36a1.5 1.5 0 0 0 2.36-.91l3-15.48a1.5 1.5 0 0 0-1.24-1.73zM9.67 14.37l-.34 3.74-1.16-3.65 9.81-6.56z" />
        </svg>
      );
    case "youtube":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
        </svg>
      );
    case "github":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.11.79-.25.79-.55v-2.16c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.27 5.68.42.36.79 1.07.79 2.15v3.19c0 .31.21.67.8.55A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
        </svg>
      );
    case "discord":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M20.32 4.37a19.8 19.8 0 0 0-4.9-1.52.07.07 0 0 0-.08.04c-.21.38-.44.87-.61 1.26a18.27 18.27 0 0 0-5.46 0c-.17-.4-.41-.88-.62-1.26a.08.08 0 0 0-.08-.04 19.74 19.74 0 0 0-4.9 1.52.07.07 0 0 0-.03.03C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 6 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.23-2a.08.08 0 0 0-.04-.11 13.1 13.1 0 0 1-1.87-.89.08.08 0 0 1-.01-.13c.13-.09.25-.19.37-.29a.08.08 0 0 1 .08-.01c3.93 1.79 8.18 1.79 12.06 0a.08.08 0 0 1 .08.01c.12.1.24.2.37.29a.08.08 0 0 1-.01.13c-.6.35-1.22.65-1.87.89a.08.08 0 0 0-.04.11c.36.7.77 1.37 1.22 2a.08.08 0 0 0 .08.03 19.83 19.83 0 0 0 6.01-3.03.08.08 0 0 0 .03-.06c.5-5.18-.84-9.68-3.55-13.66a.06.06 0 0 0-.03-.03zM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.96 2.42-2.16 2.42zm7.97 0c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42z" />
        </svg>
      );
    case "newsletter":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
        </svg>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </svg>
      );
  }
};

const resolveDropCardThumb = (drop: SkillDropItem): string | null => {
  const thumb = (drop.thumbnailUrl || "").trim();
  if (thumb) return thumb;
  const preview = (drop.previewImageUrl || "").trim();
  const ytId = getYouTubeEmbedId(preview);
  if (ytId) return `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
  if (preview && !isDirectVideoUrl(preview)) return preview;
  return null;
};

export const DropsShowcaseSection = component$<DropsShowcaseSectionProps>(
  ({ data: inputData, order, previewMode = false, editable = false, onSubscribeEmail$ }) => {
    useStylesScoped$(`
      @keyframes sdwSheetUp {
        from { transform: translateY(100%); }
        to { transform: translateY(0); }
      }

      .sdw-section {
        position: relative;
        width: 100%;
        padding: 3.75rem 2rem 4rem;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: center;
        color: var(--text-primary);
        font-family: inherit;
        overflow-x: hidden;
      }

      .sdw-section button {
        text-transform: none !important;
        letter-spacing: normal !important;
      }

      .sdw-bg-media {
        position: absolute;
        inset: 0;
        background-size: cover;
        background-position: center;
        background-repeat: no-repeat;
        z-index: 0;
        pointer-events: none;
      }

      .sdw-bg-overlay {
        position: absolute;
        inset: 0;
        z-index: 0;
        pointer-events: none;
      }

      .sdw-container {
        position: relative;
        z-index: 1;
        width: 100%;
        max-width: 820px;
        display: flex;
        flex-direction: column;
        gap: 1.5rem;
      }

      .sdw-builder-bar {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.25rem;
        padding: 2px;
        border-radius: 0.5rem;
        background: var(--surface-3);
        min-height: 32px;
        box-sizing: border-box;
        align-self: center;
        flex-wrap: wrap;
      }

      .sdw-builder-pill {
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

      .sdw-builder-pill.active {
        background: var(--surface-2);
        color: var(--text-primary);
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
      }

      .sdw-topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding-bottom: 0.5rem;
      }

      .sdw-creator {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
      }

      .sdw-avatar {
        width: 40px;
        height: 40px;
        border-radius: 999px;
        object-fit: cover;
        border: 1px solid var(--border);
        background: var(--surface-2);
        flex-shrink: 0;
      }

      .sdw-avatar-fallback {
        width: 40px;
        height: 40px;
        border-radius: 999px;
        border: 1px solid var(--border);
        background: var(--surface-2);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 15px;
        font-weight: 700;
        color: var(--text-primary);
        flex-shrink: 0;
      }

      .sdw-creator-meta {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }

      .sdw-creator-name {
        font-size: 14.5px;
        font-weight: 700;
        line-height: 1.25;
        color: var(--text-primary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .sdw-creator-handle {
        font-size: 12.5px;
        line-height: 1.3;
        color: var(--text-secondary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .sdw-follow-pill {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        height: 36px;
        padding: 0 16px;
        border-radius: 999px;
        font-size: 13px;
        font-weight: 600;
        text-decoration: none;
        white-space: nowrap;
        flex-shrink: 0;
        box-shadow: 0 4px 14px rgba(0, 0, 0, 0.14);
        transition: filter 0.15s ease, transform 0.12s ease;
      }

      .sdw-follow-pill:hover {
        filter: brightness(0.95);
        transform: translateY(-1px);
      }

      .sdw-hero-block {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        padding: 2.25rem 0 0.25rem;
      }

      .sdw-title {
        margin: 0;
        font-size: clamp(2rem, 4.4vw, 3.1rem);
        font-weight: 800;
        line-height: 1.1;
        letter-spacing: -0.03em;
        color: var(--text-primary);
      }

      .sdw-subtitle {
        margin: 12px 0 0 0;
        max-width: 580px;
        font-size: 15.5px;
        line-height: 1.55;
        color: var(--text-secondary);
      }

      .sdw-search-area {
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 12px;
        margin-top: 24px;
      }

      .sdw-input-wrap {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 5px 5px 5px 16px;
        border-radius: 0.75rem;
        background: var(--surface-2);
        border: 1.5px solid var(--border);
        transition: border-color 0.15s ease;
      }

      .sdw-input-wrap:focus-within {
        border-color: var(--text-primary);
      }

      .sdw-input-wrap.has-error {
        border-color: var(--error, #EF4444);
      }

      .sdw-input {
        flex: 1;
        min-width: 0;
        background: transparent;
        border: none;
        outline: none;
        color: var(--text-primary);
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 13.5px;
        line-height: 1.4;
        padding: 9px 0;
      }

      .sdw-input::placeholder {
        color: var(--text-secondary);
        opacity: 0.7;
      }

      .sdw-paste-btn {
        border: none;
        border-radius: 0.75rem;
        padding: 9px 16px;
        font-size: 13.5px;
        font-weight: 700;
        cursor: pointer;
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        transition: filter 0.15s ease;
      }

      .sdw-paste-icon {
        display: none;
        align-items: center;
        justify-content: center;
      }

      .sdw-primary-cta {
        width: 100%;
        height: 48px;
        border: none;
        border-radius: 0.75rem;
        font-size: 15.5px;
        font-weight: 700;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        transition: filter 0.15s ease, opacity 0.15s ease;
      }

      .sdw-primary-cta:hover {
        filter: brightness(0.94);
      }

      .sdw-primary-cta:disabled {
        background: var(--surface-3) !important;
        color: var(--text-secondary) !important;
        border: 1px solid var(--border);
        opacity: 0.55;
        cursor: not-allowed;
        filter: none;
      }

      .sdw-error-msg {
        margin: 4px 0 0 0;
        font-size: 13px;
        line-height: 1.45;
        color: var(--error, #EF4444);
        text-align: left;
      }

      .sdw-browse-divider {
        margin: 12px 0 0 0;
        text-align: center;
        font-size: 13px;
        font-weight: 500;
        color: var(--text-secondary);
      }

      /* Pinned Dark Split Banner Card */
      .sdw-pinned-card {
        display: grid;
        grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
        border-radius: 0.75rem;
        overflow: hidden;
        background: linear-gradient(135deg, #0f172a 0%, #111827 60%, #090d16 100%);
        border: 1px solid rgba(255, 255, 255, 0.1);
        color: #F9FAFB;
        cursor: pointer;
        text-align: left;
        box-shadow: 0 18px 40px rgba(0, 0, 0, 0.22);
        transition: transform 0.15s ease, box-shadow 0.15s ease;
      }

      .sdw-pinned-card:hover {
        transform: translateY(-2px);
        box-shadow: 0 22px 48px rgba(0, 0, 0, 0.28);
      }

      .sdw-pinned-left {
        padding: 28px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 14px;
        min-width: 0;
      }

      .sdw-pinned-badge {
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: #93C5FD;
      }

      .sdw-pinned-title {
        margin: 6px 0 0 0;
        font-size: clamp(1.4rem, 2.5vw, 1.8rem);
        font-weight: 800;
        line-height: 1.18;
        letter-spacing: -0.02em;
        color: #FFFFFF;
      }

      .sdw-pinned-desc {
        margin: 8px 0 0 0;
        font-size: 13.5px;
        line-height: 1.5;
        color: rgba(249, 250, 251, 0.78);
        display: -webkit-box;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }

      .sdw-pinned-actions {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-top: 6px;
      }

      .sdw-pinned-cta {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        height: 36px;
        padding: 0 16px;
        border-radius: 999px;
        font-size: 13px;
        font-weight: 600;
      }

      .sdw-pinned-right {
        position: relative;
        min-height: 220px;
        background: #060914;
        overflow: hidden;
      }

      .sdw-pinned-right::after {
        content: "";
        position: absolute;
        inset: 0;
        background: linear-gradient(to right, #111827 0%, transparent 28%);
        pointer-events: none;
      }

      .sdw-pinned-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }

      /* Drop List Cards */
      .sdw-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .sdw-row-card {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        width: 100%;
        padding: 6px 10px 6px 6px;
        border-radius: 0.75rem;
        border: 1px solid var(--border);
        background: var(--surface-2);
        text-align: left;
        cursor: pointer;
        box-sizing: border-box;
        transition: border-color 0.15s ease, background 0.15s ease, transform 0.12s ease;
      }

      .sdw-row-card:hover {
        border-color: var(--text-secondary);
        background: var(--surface-3);
      }

      .sdw-row-card.is-locked {
        opacity: 0.9;
      }

      .sdw-row-left {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
        flex: 1;
      }

      .sdw-row-thumb {
        width: 112px;
        height: 70px;
        border-radius: 0.5rem;
        overflow: hidden;
        flex-shrink: 0;
        border: 1px solid var(--border);
        background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .sdw-row-thumb img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }

      .sdw-row-meta {
        display: flex;
        flex-direction: column;
        gap: 3px;
        min-width: 0;
        flex: 1;
      }

      .sdw-row-title {
        font-size: 15.5px;
        font-weight: 700;
        color: var(--text-primary);
        line-height: 1.25;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .sdw-row-desc {
        font-size: 13px;
        color: var(--text-secondary);
        line-height: 1.4;
        display: -webkit-box;
        -webkit-line-clamp: 1;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }

      .sdw-row-trail {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        color: var(--text-secondary);
        flex-shrink: 0;
        padding-left: 6px;
      }

      .sdw-lock-badge {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 4px 10px;
        border-radius: 0.5rem;
        background: var(--surface-1);
        border: 1px solid var(--border);
        color: var(--text-secondary);
        font-size: 11.5px;
        font-weight: 600;
      }

      .sdw-built-wrap {
        display: flex;
        justify-content: center;
        margin-top: 8px;
      }

      .sdw-built-badge {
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

      .sdw-built-badge:hover {
        opacity: 0.9;
      }

      /* Bottom-to-Top Popup Sheet (top-only radius + X icon) */
      .sdw-sheet-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.55);
        backdrop-filter: blur(4px);
        z-index: 9990;
        display: flex;
        align-items: flex-end;
        justify-content: center;
      }

      .sdw-sheet-panel {
        width: 100%;
        max-width: 780px;
        max-height: 92dvh;
        background: var(--surface-1);
        border: 1px solid var(--border);
        border-bottom: none;
        border-radius: 1.25rem 1.25rem 0 0;
        box-shadow: 0 -20px 60px rgba(0, 0, 0, 0.4);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        animation: sdwSheetUp 240ms cubic-bezier(0.16, 1, 0.3, 1);
      }

      .sdw-sheet-topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 14px 20px;
        border-bottom: 1px solid var(--border);
        background: var(--surface-1);
        flex-shrink: 0;
      }

      .sdw-sheet-back {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        border: none;
        background: transparent;
        padding: 4px 6px;
        border-radius: 0.5rem;
        color: var(--text-secondary);
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
      }

      .sdw-sheet-back:hover {
        color: var(--text-primary);
        background: var(--surface-2);
      }

      .sdw-sheet-close {
        width: 32px;
        height: 32px;
        border-radius: 0.5rem;
        border: 1px solid var(--border);
        background: var(--surface-2);
        color: var(--text-secondary);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        cursor: pointer;
        flex-shrink: 0;
      }

      .sdw-sheet-close:hover {
        color: var(--text-primary);
        border-color: var(--text-secondary);
      }

      .sdw-sheet-scroll {
        flex: 1;
        overflow-y: auto;
        padding: 26px 28px 40px;
        box-sizing: border-box;
      }

      .sdw-sheet-eyebrow {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        font-size: 11.5px;
        font-weight: 600;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: var(--accent);
        margin-bottom: 10px;
      }

      .sdw-sheet-title {
        margin: 0 0 12px 0;
        font-size: clamp(1.65rem, 3.6vw, 2.35rem);
        font-weight: 800;
        line-height: 1.12;
        letter-spacing: -0.025em;
        color: var(--text-primary);
      }

      .sdw-sheet-desc {
        margin: 0;
        font-size: 15px;
        line-height: 1.6;
        color: var(--text-secondary);
      }

      .sdw-sheet-dl-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
        margin: 22px 0;
      }

      .sdw-dl-pill {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 11px 20px;
        border-radius: 999px;
        font-size: 14px;
        font-weight: 700;
        text-decoration: none;
        border: 1px solid transparent;
        transition: filter 0.15s ease;
      }

      .sdw-dl-pill:hover {
        filter: brightness(0.94);
      }

      .sdw-dl-pill.secondary {
        background: var(--surface-2);
        color: var(--text-primary);
        border-color: var(--border);
      }

      .sdw-prompt-jump {
        border: none;
        background: transparent;
        padding: 6px 2px;
        font-size: 14px;
        font-weight: 600;
        color: var(--text-primary);
        text-decoration: underline;
        text-underline-offset: 4px;
        cursor: pointer;
      }

      .sdw-preview-frame {
        position: relative;
        width: 100%;
        aspect-ratio: 4 / 5;
        border-radius: 0.75rem;
        overflow: hidden;
        background: var(--surface-2);
        border: 1px solid var(--border);
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .sdw-preview-frame.is-video {
        aspect-ratio: 16 / 9;
        background: #000000;
      }

      .sdw-preview-img,
      .sdw-preview-video,
      .sdw-preview-iframe {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
        border: none;
      }

      .sdw-preview-video {
        object-fit: contain;
        background: #000000;
      }

      .sdw-preview-play-btn {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        border: none;
        padding: 0;
        background: rgba(0, 0, 0, 0.25);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }

      .sdw-preview-play-circle {
        width: 56px;
        height: 56px;
        border-radius: 999px;
        background: rgba(20, 22, 26, 0.85);
        color: #FFFFFF;
        border: 1px solid rgba(255, 255, 255, 0.22);
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
      }

      .sdw-preview-caption {
        position: absolute;
        left: 16px;
        right: 16px;
        bottom: 20%;
        text-align: center;
        font-size: clamp(1.35rem, 3vw, 1.85rem);
        font-weight: 800;
        color: #FFFFFF;
        text-shadow: 0 4px 18px rgba(0, 0, 0, 0.85);
        pointer-events: none;
      }

      .sdw-inside-box {
        margin-top: 22px;
        padding: 16px;
        border-radius: 0.75rem;
        background: var(--surface-2);
        border: 1px solid var(--border);
      }

      .sdw-inside-head {
        margin: 0 0 4px 0;
        padding-bottom: 10px;
        border-bottom: 1px solid var(--border);
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: var(--text-secondary);
      }

      .sdw-file-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 0;
        border-bottom: 1px solid var(--border);
      }

      .sdw-file-row:last-child {
        border-bottom: none;
        padding-bottom: 2px;
      }

      .sdw-file-meta {
        display: flex;
        flex-direction: column;
        gap: 3px;
        min-width: 0;
      }

      .sdw-file-name {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 14px;
        font-weight: 700;
        color: var(--text-primary);
      }

      .sdw-file-desc {
        font-size: 13px;
        line-height: 1.45;
        color: var(--text-secondary);
      }

      .sdw-file-dl {
        width: 32px;
        height: 32px;
        border-radius: 0.5rem;
        border: 1px solid var(--border);
        background: var(--surface-1);
        color: var(--text-secondary);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        text-decoration: none;
      }

      .sdw-howto-wrap {
        margin-top: 24px;
      }

      .sdw-howto-head {
        margin: 0 0 12px 0;
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: var(--text-secondary);
      }

      .sdw-howto-list {
        list-style: none;
        padding: 0;
        margin: 0;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .sdw-howto-item {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        font-size: 14px;
        line-height: 1.5;
        color: var(--text-primary);
      }

      .sdw-howto-num {
        width: 24px;
        height: 24px;
        border-radius: 0.5rem;
        border: 1px solid var(--border);
        background: var(--surface-2);
        color: var(--text-secondary);
        font-size: 12px;
        font-weight: 700;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      .sdw-prompt-box {
        margin-top: 22px;
        border-radius: 0.75rem;
        border: 1px solid var(--border);
        background: var(--surface-2);
        overflow: hidden;
      }

      .sdw-prompt-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 16px;
        border-bottom: 1px solid var(--border);
      }

      .sdw-prompt-filename {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 12px;
        color: var(--text-secondary);
      }

      .sdw-copy-btn {
        border: none;
        border-radius: 0.5rem;
        padding: 7px 14px;
        font-size: 12.5px;
        font-weight: 700;
        cursor: pointer;
        flex-shrink: 0;
      }

      .sdw-prompt-body {
        margin: 0;
        padding: 16px;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 13px;
        line-height: 1.6;
        color: var(--text-primary);
        white-space: pre-wrap;
        word-break: break-word;
      }

      .sdw-packs-wrap {
        margin-top: 22px;
      }

      .sdw-packs-box {
        border-radius: 0.75rem;
        background: var(--surface-2);
        border: 1px solid var(--border);
        overflow: hidden;
      }

      .sdw-pack-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 14px 16px;
        text-decoration: none;
        color: inherit;
        border-bottom: 1px solid var(--border);
      }

      .sdw-pack-row:last-child {
        border-bottom: none;
      }

      /* Gate inside Sheet */
      .sdw-actions-list {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin: 18px 0;
      }

      .sdw-action-card {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 14px 16px;
        border-radius: 0.75rem;
        background: var(--surface-2);
        border: 1px solid var(--border);
        text-decoration: none;
        color: inherit;
      }

      .sdw-action-card.done {
        border-color: var(--success, #10B981);
      }

      .sdw-action-card.attention {
        border-color: var(--error, #EF4444);
      }

      .sdw-action-left {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
      }

      .sdw-action-icon {
        width: 38px;
        height: 38px;
        border-radius: 0.5rem;
        background: var(--surface-1);
        border: 1px solid var(--border);
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--text-primary);
        flex-shrink: 0;
      }

      .sdw-action-text {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }

      .sdw-action-title {
        font-size: 14.5px;
        font-weight: 700;
        color: var(--text-primary);
      }

      .sdw-action-sub {
        font-size: 12.5px;
        color: var(--text-secondary);
      }

      .sdw-action-right {
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--text-secondary);
        flex-shrink: 0;
      }

      .sdw-action-right.done {
        color: var(--success, #10B981);
      }

      .sdw-email-gate {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-bottom: 16px;
      }

      @media (max-width: 768px) {
        .sdw-pinned-card {
          grid-template-columns: 1fr;
        }
        .sdw-pinned-right {
          min-height: 180px;
        }
        .sdw-pinned-right::after {
          background: linear-gradient(to top, #111827 0%, transparent 32%);
        }
      }

      @media (max-width: 640px) {
        .sdw-section {
          padding: 2.625rem 1rem 3rem;
        }
        .sdw-paste-btn {
          width: 38px;
          height: 36px;
          padding: 0;
        }
        .sdw-paste-label {
          display: none;
        }
        .sdw-paste-icon {
          display: inline-flex;
        }
        .sdw-row-thumb {
          width: 84px;
          height: 58px;
        }
        .sdw-lock-label {
          display: none;
        }
        .sdw-action-right {
          display: none !important;
        }
        .sdw-sheet-scroll {
          padding: 20px 16px 32px;
        }
      }

      :global([data-device-mode="tablet"]) .sdw-pinned-card {
        grid-template-columns: 1fr !important;
      }
      :global([data-device-mode="mobile"]) .sdw-section {
        padding: 2.625rem 1rem 3rem !important;
      }
      :global([data-device-mode="mobile"]) .sdw-pinned-card {
        grid-template-columns: 1fr !important;
      }
      :global([data-device-mode="mobile"]) .sdw-paste-btn {
        width: 38px !important;
        height: 36px !important;
        padding: 0 !important;
      }
      :global([data-device-mode="mobile"]) .sdw-paste-label {
        display: none !important;
      }
      :global([data-device-mode="mobile"]) .sdw-paste-icon {
        display: inline-flex !important;
      }
      :global([data-device-mode="mobile"]) .sdw-row-thumb {
        width: 84px !important;
        height: 58px !important;
      }
      :global([data-device-mode="mobile"]) .sdw-lock-label {
        display: none !important;
      }
      :global([data-device-mode="mobile"]) .sdw-action-right {
        display: none !important;
      }
    `);

    const d = {
      ...SkillDropSectionDefaultData,
      ...(typeof inputData === "object" && inputData !== null ? inputData : {}),
    };

    const drops: SkillDropItem[] =
      Array.isArray(d.drops) && d.drops.length > 0
        ? d.drops
        : SkillDropDefaultDrops;

    const followActions: SkillDropFollowAction[] =
      Array.isArray(d.followActions)
        ? d.followActions
        : SkillDropDefaultFollowActions;

    const loc = useLocation();
    const cleanHandle = normalizeHandle(d.creatorHandle);
    const displayHandle = d.creatorHandle?.startsWith("@")
      ? d.creatorHandle
      : `@${cleanHandle}`;

    const rawResQuery = (
      loc.url.searchParams.get("resource") ||
      loc.url.searchParams.get("drop") ||
      ""
    )
      .trim()
      .toLowerCase();
    const matchedResourceIdx = rawResQuery
      ? drops.findIndex((item, i) => {
          const slugTitle = (item.title || "")
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
          return (
            slugTitle === rawResQuery ||
            `drop-${i + 1}` === rawResQuery ||
            matchDrop(rawResQuery, [item], d.creatorHandle).matchedIndex === 0
          );
        })
      : -1;

    const btnBg = d.buttonBgColor || "var(--button-primary-bg)";
    const btnText = d.buttonTextColor || "var(--button-primary-text)";
    const emailMode = (d.collectEmail || "required") as "required" | "optional" | "off";
    const isEmailOnlyGate = followActions.length === 0 && emailMode !== "off";

    // Check browser storage fallback safely for SSR + client
    let persistedUnlocked = false;
    try {
      persistedUnlocked =
        typeof window !== "undefined" &&
        window.localStorage?.getItem(`bk_sd_gate_${cleanHandle}`) === "1";
    } catch {
      persistedUnlocked = false;
    }

    const initiallyGated =
      !persistedUnlocked &&
      (emailMode === "required" || followActions.length > 0);

    const linkOrKeywordInput = useSignal("");
    const errorMsg = useSignal("");
    const sheetOpen = useSignal(!editable && matchedResourceIdx !== -1);
    const selectedDropIndex = useSignal(matchedResourceIdx !== -1 ? matchedResourceIdx : 0);
    const sheetMode = useSignal<"gate" | "detail">(
      !editable && matchedResourceIdx !== -1 && initiallyGated ? "gate" : "detail"
    );
    const completedActions = useSignal<Record<number, boolean>>({});
    const highlightMissingActions = useSignal(false);
    const emailInput = useSignal("");
    const emailError = useSignal("");
    const submittingUnlock = useSignal(false);
    const hasUnlockedGate = useSignal(false);
    const playingVideoDrop = useSignal<number | null>(null);
    const copiedPrompt = useSignal(false);

    const isSheetScrollRef = useSignal<HTMLDivElement>();

    const trimmedEmail = emailInput.value.trim().toLowerCase();
    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);

    const allActionsCompleted =
      followActions.length === 0 ||
      followActions.every((_, idx) => !!completedActions.value[idx]);

    const isReadyToUnlock =
      allActionsCompleted &&
      (emailMode !== "required" || isValidEmail);

    const isGateUnlocked = hasUnlockedGate.value || persistedUnlocked;
    const isListLocked = !editable && emailMode === "required" && !isGateUnlocked;

    useOnDocument(
      "keydown",
      $((e: KeyboardEvent) => {
        if (e.key === "Escape" && sheetOpen.value) {
          sheetOpen.value = false;
        }
      })
    );

    const handlePaste$ = $(async () => {
      if (editable) return;
      try {
        if (typeof navigator !== "undefined" && navigator.clipboard?.readText) {
          const text = await navigator.clipboard.readText();
          if (text) {
            linkOrKeywordInput.value = text.trim();
            errorMsg.value = "";
          }
        }
      } catch {
        // Ignore clipboard denial
      }
    });

    const openDropSheet$ = $((dropIdx: number) => {
      selectedDropIndex.value = dropIdx;
      playingVideoDrop.value = null;
      copiedPrompt.value = false;
      emailError.value = "";
      highlightMissingActions.value = false;

      if (editable) {
        sheetMode.value = "detail";
        sheetOpen.value = true;
        return;
      }

      let storedOk = false;
      try {
        storedOk =
          typeof window !== "undefined" &&
          window.localStorage?.getItem(`bk_sd_gate_${cleanHandle}`) === "1";
      } catch {
        storedOk = false;
      }
      const gated =
        !(hasUnlockedGate.value || storedOk) &&
        (emailMode === "required" || followActions.length > 0);
      sheetMode.value = gated ? "gate" : "detail";
      sheetOpen.value = true;
    });

    const handleSubmitSearch$ = $(() => {
      if (editable) {
        openDropSheet$(0);
        return;
      }
      const res = matchDrop(linkOrKeywordInput.value, drops, d.creatorHandle);
      if (res.matchedIndex === -1) {
        errorMsg.value = res.error;
        return;
      }
      errorMsg.value = "";
      openDropSheet$(res.matchedIndex);
    });

    const handleUnlock$ = $(async () => {
      if (editable) {
        sheetMode.value = "detail";
        return;
      }
      if (submittingUnlock.value) return;

      const allDone =
        followActions.length === 0 ||
        followActions.every((_, idx) => !!completedActions.value[idx]);
      if (!allDone) {
        highlightMissingActions.value = true;
        return;
      }
      highlightMissingActions.value = false;

      const emailVal = emailInput.value.trim().toLowerCase();
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal);

      if (emailMode === "required" && !emailOk) {
        emailError.value = "Enter a valid email address to unlock.";
        return;
      }
      if (emailMode === "optional" && emailVal && !emailOk) {
        emailError.value = "Enter a valid email address or leave blank.";
        return;
      }
      emailError.value = "";

      if (emailMode !== "off" && emailVal && emailOk) {
        submittingUnlock.value = true;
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
                source: "drops_showcase",
              }),
            });
            if (!resp.ok) {
              const errBody = (await resp.json().catch(() => null)) as { error?: string } | null;
              throw new Error(errBody?.error || "Unable to save email right now.");
            }
          }
        } catch (err: any) {
          emailError.value =
            typeof err?.message === "string" && err.message.trim()
              ? err.message.trim()
              : "Unable to save email right now.";
          submittingUnlock.value = false;
          return;
        }
        submittingUnlock.value = false;
      }

      hasUnlockedGate.value = true;
      try {
        if (typeof window !== "undefined") {
          window.localStorage?.setItem(`bk_sd_gate_${cleanHandle}`, "1");
        }
      } catch {
        // ignore storage errors
      }
      sheetMode.value = "detail";
    });

    const handleCopyPrompt$ = $(async () => {
      const targetDrop = drops[selectedDropIndex.value] || drops[0];
      const textToCopy = targetDrop?.installPrompt || "";
      if (!textToCopy) return;
      try {
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(textToCopy);
          copiedPrompt.value = true;
          setTimeout(() => {
            copiedPrompt.value = false;
          }, 2200);
        }
      } catch {
        // Ignore clipboard errors
      }
    });

    // Partition drops into pinned featured card(s) and list rows
    const pinnedEntries: Array<{ drop: SkillDropItem; index: number }> = [];
    const regularEntries: Array<{ drop: SkillDropItem; index: number }> = [];
    drops.forEach((drop, idx) => {
      if (drop?.pinned === "yes") {
        pinnedEntries.push({ drop, index: idx });
      } else {
        regularEntries.push({ drop, index: idx });
      }
    });

    const topFollowAction = followActions[0];
    const topFollowLabel = getFollowButtonLabel(topFollowAction?.platform);

    const activeDrop = drops[selectedDropIndex.value] || drops[0];
    const downloadsList = parseDownloadsList(activeDrop);
    const filesList = parseFilesList(activeDrop);
    const howToSteps = parseHowToSteps(activeDrop);
    const optionalPacks = Array.isArray(activeDrop?.optionalPacks)
      ? activeDrop.optionalPacks.filter((p) => p && (p.title || p.subtitle))
      : [];

    return (
      <section
        class="sdw-section"
        data-field="bgColor"
        data-default-bg="var(--surface-1)"
        style={{
          order,
          backgroundColor: d.bgColor || "var(--surface-1)",
        }}
      >
        {d.bgImageUrl && (
          <>
            <div
              class="sdw-bg-media"
              style={{ backgroundImage: `url("${d.bgImageUrl}")` }}
            />
            <div
              class="sdw-bg-overlay"
              style={{ background: d.bgOverlayColor || "rgba(0, 0, 0, 0.35)" }}
            />
          </>
        )}

        <div class="sdw-container">
          {/* Edit-only preview bar */}
          {editable && !previewMode && (
            <div class="sdw-builder-bar">
              <button
                type="button"
                class={`sdw-builder-pill ${!sheetOpen.value ? "active" : ""}`}
                onClick$={() => { sheetOpen.value = false; }}
              >
                Directory View
              </button>
              <button
                type="button"
                class={`sdw-builder-pill ${sheetOpen.value && sheetMode.value === "gate" ? "active" : ""}`}
                onClick$={() => {
                  sheetMode.value = "gate";
                  sheetOpen.value = true;
                }}
              >
                Preview Gate Sheet
              </button>
              <button
                type="button"
                class={`sdw-builder-pill ${sheetOpen.value && sheetMode.value === "detail" ? "active" : ""}`}
                onClick$={() => {
                  sheetMode.value = "detail";
                  sheetOpen.value = true;
                }}
              >
                Preview Drop Sheet
              </button>
            </div>
          )}

          {/* Top Bar: Creator Profile Left + Dynamic Follow Button Right */}
          <div class="sdw-topbar">
            <div class="sdw-creator">
              {d.creatorAvatarUrl ? (
                <img
                  class="sdw-avatar"
                  src={d.creatorAvatarUrl}
                  alt={d.creatorName || "Creator"}
                  width={40}
                  height={40}
                  data-field="creatorAvatarUrl"
                  data-element-type="image"
                />
              ) : (
                <div
                  class="sdw-avatar-fallback"
                  data-field="creatorAvatarUrl"
                  data-element-type="image"
                >
                  {(d.creatorName || cleanHandle).charAt(0).toUpperCase()}
                </div>
              )}
              <div class="sdw-creator-meta">
                <span
                  class="sdw-creator-name"
                  data-field="creatorName"
                  contentEditable={editable ? "true" : undefined}
                >
                  {d.creatorName || "creator"}
                </span>
                <span
                  class="sdw-creator-handle"
                  data-field="creatorHandle"
                  contentEditable={editable ? "true" : undefined}
                >
                  {displayHandle}
                </span>
              </div>
            </div>

            {topFollowAction && (
              <a
                href={!editable ? topFollowAction.url || "#" : "#"}
                target={!editable ? "_blank" : undefined}
                rel={!editable ? "noopener noreferrer" : undefined}
                class="sdw-follow-pill"
                style={{ background: btnBg, color: btnText }}
                data-field="followActions.0.url"
                data-element-type="link"
                onClick$={(e) => {
                  if (editable) {
                    e.preventDefault();
                    return;
                  }
                  completedActions.value = {
                    ...completedActions.value,
                    0: true,
                  };
                }}
              >
                <span>{topFollowLabel}</span>
                {renderPlatformIcon(topFollowAction.platform, 14)}
                <span aria-hidden="true">↗</span>
              </a>
            )}
          </div>

          {/* Open Canvas Hero & Link Input */}
          <div class="sdw-hero-block">
            <h1
              class="sdw-title"
              data-field="title"
              contentEditable={editable ? "true" : undefined}
              style={{ color: d.titleColor || "var(--text-primary)" }}
            >
              {renderFormattedText(d.title || "Which skill do you want?")}
            </h1>
            <p
              class="sdw-subtitle"
              data-field="subtitle"
              contentEditable={editable ? "true" : undefined}
              style={{ color: d.subtitleColor || "var(--text-secondary)" }}
            >
              {renderFormattedText(
                d.subtitle ||
                  "Paste the link to my post, or type a keyword, to unlock its exact files, prompts, and setup."
              )}
            </p>

            <div class="sdw-search-area">
              <div class={`sdw-input-wrap ${errorMsg.value ? "has-error" : ""}`}>
                <input
                  type="text"
                  class="sdw-input"
                  aria-label="Post URL to match or keyword"
                  placeholder={d.inputPlaceholder || "Post URL to match or keyword (e.g. map)"}
                  value={linkOrKeywordInput.value}
                  onInput$={(e) => {
                    linkOrKeywordInput.value = (e.target as HTMLInputElement).value;
                    if (errorMsg.value) errorMsg.value = "";
                  }}
                  onKeyDown$={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSubmitSearch$();
                    }
                  }}
                />
                <button
                  type="button"
                  class="sdw-paste-btn"
                  aria-label={d.pasteButtonText || "Paste"}
                  title={d.pasteButtonText || "Paste"}
                  style={{ background: btnBg, color: btnText }}
                  onClick$={handlePaste$}
                >
                  <span class="sdw-paste-icon" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
                      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                    </svg>
                  </span>
                  <span class="sdw-paste-label">{d.pasteButtonText || "Paste"}</span>
                </button>
              </div>

              {errorMsg.value && (
                <p class="sdw-error-msg" role="alert">
                  {errorMsg.value}
                </p>
              )}

              <button
                type="button"
                class="sdw-primary-cta"
                style={{ background: btnBg, color: btnText }}
                onClick$={handleSubmitSearch$}
              >
                {d.continueButtonText || "Continue →"}
              </button>
            </div>
          </div>

          {/* Browse Divider */}
          {(d.browseLabel || drops.length > 0) && (
            <p
              class="sdw-browse-divider"
              data-field="browseLabel"
              contentEditable={editable ? "true" : undefined}
            >
              {d.browseLabel || "Or browse all free drops"}
            </p>
          )}

          {/* Pinned Drop Featured Card(s) */}
          {pinnedEntries.map(({ drop, index }) => {
            const thumb = resolveDropCardThumb(drop);
            return (
              <div
                key={`sdw-pin-${index}`}
                class="sdw-pinned-card"
                onClick$={() => openDropSheet$(index)}
              >
                <div class="sdw-pinned-left">
                  <div>
                    <span class="sdw-pinned-badge">
                      {drop.badgeText || d.topBadgeText || "FREE KIT"}
                    </span>
                    <h2 class="sdw-pinned-title">{drop.title || "Featured Drop"}</h2>
                    <p class="sdw-pinned-desc">{drop.description || ""}</p>
                  </div>
                  <div class="sdw-pinned-actions">
                    <span
                      class="sdw-pinned-cta"
                      style={{ background: btnBg, color: btnText }}
                    >
                      {isListLocked && (
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                        </svg>
                      )}
                      <span>
                        {isListLocked
                          ? "Unlock drop →"
                          : d.pinnedCtaLabel || "Open drop →"}
                      </span>
                    </span>
                  </div>
                </div>

                <div class="sdw-pinned-right">
                  {thumb ? (
                    <img
                      class="sdw-pinned-img"
                      src={thumb}
                      alt={drop.title || "Pinned preview"}
                      width={420}
                      height={300}
                      loading="lazy"
                    />
                  ) : (
                    <div
                      style={{
                        width: "100%",
                        height: "100%",
                        background:
                          "radial-gradient(circle at 55% 48%, rgba(59, 130, 246, 0.45) 0%, rgba(15, 23, 42, 0.95) 68%, #060914 100%)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "rgba(255,255,255,0.65)",
                      }}
                    >
                      <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <polygon points="5 3 19 12 5 21 5 3" />
                      </svg>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Remaining Drop List Cards */}
          {regularEntries.length > 0 && (
            <div class="sdw-list">
              {regularEntries.map(({ drop, index }) => {
                const thumb = resolveDropCardThumb(drop);
                return (
                  <button
                    key={`sdw-row-${index}`}
                    type="button"
                    class={`sdw-row-card ${isListLocked ? "is-locked" : ""}`}
                    onClick$={() => openDropSheet$(index)}
                  >
                    <div class="sdw-row-left">
                      <div class="sdw-row-thumb">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={drop.title || "Drop thumbnail"}
                            width={96}
                            height={62}
                            loading="lazy"
                          />
                        ) : (
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.7)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
                            <polyline points="14 2 14 8 20 8" />
                          </svg>
                        )}
                      </div>
                      <div class="sdw-row-meta">
                        <span class="sdw-row-title">{drop.title || `Drop ${index + 1}`}</span>
                        {drop.description && (
                          <span class="sdw-row-desc">{drop.description}</span>
                        )}
                      </div>
                    </div>

                    <span class="sdw-row-trail">
                      {isListLocked ? (
                        <span class="sdw-lock-badge">
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                          </svg>
                          <span class="sdw-lock-label">Locked</span>
                        </span>
                      ) : (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="M5 12h14" />
                          <path d="m12 5 7 7-7 7" />
                        </svg>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Built in BusinessKit Badge */}
          {d.showBuiltInBadge !== "no" && (
            <div class="sdw-built-wrap">
              <a
                href={`https://businesskit.io/?ref=drops-showcase&utm_source=${encodeURIComponent(cleanHandle)}`}
                class="sdw-built-badge"
                target="_blank"
                rel="noopener noreferrer"
                onClick$={(e) => editable && e.preventDefault()}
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

        {/* Bottom-to-Top Popup Sheet (top-only radius + X close icon) */}
        {sheetOpen.value && activeDrop && (
          <div
            class="sdw-sheet-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={activeDrop.title || "Drop details"}
            onClick$={(e) => {
              if (e.target === e.currentTarget) {
                sheetOpen.value = false;
              }
            }}
          >
            <div class="sdw-sheet-panel" onClick$={(e) => e.stopPropagation()}>
              <div class="sdw-sheet-topbar">
                <button
                  type="button"
                  class="sdw-sheet-back"
                  onClick$={() => {
                    sheetOpen.value = false;
                  }}
                >
                  <span>← All drops</span>
                </button>
                <button
                  type="button"
                  class="sdw-sheet-close"
                  aria-label="Close popup"
                  onClick$={() => {
                    sheetOpen.value = false;
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              <div ref={isSheetScrollRef} class="sdw-sheet-scroll">
                {sheetMode.value === "gate" ? (
                  <div>
                    <div class="sdw-sheet-eyebrow">
                      <span>•</span>
                      <span>Unlock Required</span>
                    </div>
                    <h2 class="sdw-sheet-title">{activeDrop.title || "Unlock Drop"}</h2>
                    <p class="sdw-sheet-desc">
                      {d.step2PromptSuffix &&
                      d.step2PromptSuffix !== SkillDropSectionDefaultData.step2PromptSuffix
                        ? d.step2PromptSuffix
                        : isEmailOnlyGate
                          ? "Enter your email below to unlock this drop and the full library:"
                          : d.step2PromptSuffix ||
                            "Complete the quick step below to unlock this drop and the full library:"}
                    </p>

                    {followActions.length > 0 && (
                      <div class="sdw-actions-list">
                        {followActions.map((act, idx) => {
                          const isDone = !!completedActions.value[idx];
                          const needsAttn = highlightMissingActions.value && !isDone;
                          return (
                            <a
                              key={`sdw-act-${idx}`}
                              href={!editable ? act.url || "#" : "#"}
                              target={!editable ? "_blank" : undefined}
                              rel={!editable ? "noopener noreferrer" : undefined}
                              class={`sdw-action-card ${isDone ? "done" : ""} ${needsAttn ? "attention" : ""}`}
                              onClick$={(e) => {
                                if (editable) {
                                  e.preventDefault();
                                  return;
                                }
                                completedActions.value = {
                                  ...completedActions.value,
                                  [idx]: true,
                                };
                                highlightMissingActions.value = false;
                              }}
                            >
                              <div class="sdw-action-left">
                                <div class="sdw-action-icon">
                                  {renderPlatformIcon(act.platform, 18)}
                                </div>
                                <div class="sdw-action-text">
                                  <span class="sdw-action-title">{act.title}</span>
                                  <span class="sdw-action-sub">{act.subtitle}</span>
                                </div>
                              </div>
                              <span class={`sdw-action-right ${isDone ? "done" : ""}`}>
                                {isDone ? "OPENED ✓" : act.actionLabel || "OPEN ↗"}
                              </span>
                            </a>
                          );
                        })}
                      </div>
                    )}

                    {highlightMissingActions.value && !allActionsCompleted && (
                      <p class="sdw-error-msg" role="status" style={{ marginBottom: "12px" }}>
                        Open each follow link above first to unlock.
                      </p>
                    )}

                    {emailMode !== "off" && (
                      <div class="sdw-email-gate">
                        <label style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>
                          {d.emailLabel || "Your email"}
                        </label>
                        <div class={`sdw-input-wrap ${emailError.value ? "has-error" : ""}`}>
                          <input
                            type="email"
                            name="email"
                            autocomplete="email"
                            class="sdw-input"
                            placeholder={d.emailPlaceholder || "you@example.com"}
                            value={emailInput.value}
                            disabled={submittingUnlock.value}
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
                        </div>
                        {emailError.value && (
                          <p class="sdw-error-msg" role="alert">
                            {emailError.value}
                          </p>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      class="sdw-primary-cta"
                      disabled={!editable && (!isReadyToUnlock || submittingUnlock.value)}
                      style={
                        editable || isReadyToUnlock
                          ? { background: btnBg, color: btnText }
                          : undefined
                      }
                      onClick$={handleUnlock$}
                    >
                      {submittingUnlock.value ? "Unlocking…" : d.unlockButtonText || "Unlock →"}
                    </button>
                  </div>
                ) : (
                  <div>
                    <div class="sdw-sheet-eyebrow">
                      <span>•</span>
                      <span>{activeDrop.badgeText || d.topBadgeText || "FREE KIT"}</span>
                    </div>

                    <h2 class="sdw-sheet-title">{activeDrop.title || "Skill Drop"}</h2>

                    {activeDrop.description && (
                      <p class="sdw-sheet-desc">{renderFormattedText(activeDrop.description)}</p>
                    )}

                    {(downloadsList.length > 0 || activeDrop.installPrompt) && (
                      <div class="sdw-sheet-dl-bar">
                        {downloadsList.map((dl, dlIdx) => (
                          <a
                            key={`sdw-dl-${dlIdx}`}
                            href={!editable ? dl.url || "#" : "#"}
                            target={!editable && dl.url?.startsWith("http") ? "_blank" : undefined}
                            rel={!editable && dl.url?.startsWith("http") ? "noopener noreferrer" : undefined}
                            class={`sdw-dl-pill ${dl.variant === "secondary" ? "secondary" : ""}`}
                            style={
                              dl.variant !== "secondary"
                                ? { background: btnBg, color: btnText }
                                : undefined
                            }
                            onClick$={(e) => editable && e.preventDefault()}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                              <path d="M12 5v14" />
                              <path d="m19 12-7 7-7-7" />
                            </svg>
                            <span>{dl.title}</span>
                          </a>
                        ))}

                        {activeDrop.installPrompt && (
                          <button
                            type="button"
                            class="sdw-prompt-jump"
                            onClick$={() => {
                              const el = isSheetScrollRef.value?.querySelector("#sdw-install-prompt");
                              el?.scrollIntoView({ behavior: "smooth", block: "start" });
                            }}
                          >
                            Install prompt ↓
                          </button>
                        )}
                      </div>
                    )}

                    {/* Showcase Media Stage (YouTube / MP4 Video / Image + Thumbnail poster) */}
                    {(() => {
                      const previewRaw = (activeDrop?.previewImageUrl || "").trim();
                      const thumbRaw = (activeDrop?.thumbnailUrl || "").trim();
                      const ytId = getYouTubeEmbedId(previewRaw);
                      const isMp4 = isDirectVideoUrl(previewRaw);
                      const isVideo = Boolean(ytId || isMp4);
                      const fallbackPoster =
                        thumbRaw || (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : "");
                      const isPlayingYt = Boolean(
                        ytId && !editable && (playingVideoDrop.value === selectedDropIndex.value || !thumbRaw)
                      );
                      const showCaption = Boolean(activeDrop?.previewCaption && !isPlayingYt && !isMp4);

                      return (
                        <div class={`sdw-preview-frame ${isVideo ? "is-video" : ""}`}>
                          {ytId ? (
                            isPlayingYt ? (
                              <iframe
                                class="sdw-preview-iframe"
                                src={`https://www.youtube.com/embed/${ytId}?${playingVideoDrop.value === selectedDropIndex.value ? "autoplay=1&" : ""}rel=0`}
                                title={activeDrop?.title || "YouTube preview"}
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                allowFullscreen
                              />
                            ) : (
                              <>
                                <img
                                  class="sdw-preview-img"
                                  src={fallbackPoster}
                                  alt={activeDrop?.title || "Video preview"}
                                  width={640}
                                  height={360}
                                />
                                <button
                                  type="button"
                                  class="sdw-preview-play-btn"
                                  aria-label="Play video"
                                  onClick$={() => {
                                    if (!editable) {
                                      playingVideoDrop.value = selectedDropIndex.value;
                                    }
                                  }}
                                >
                                  <span class="sdw-preview-play-circle">
                                    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                      <polygon points="6 3 20 12 6 21 6 3" />
                                    </svg>
                                  </span>
                                </button>
                              </>
                            )
                          ) : isMp4 ? (
                            <video
                              class="sdw-preview-video"
                              src={previewRaw}
                              poster={thumbRaw || undefined}
                              controls={!editable}
                              playsInline
                              preload="metadata"
                            />
                          ) : previewRaw || thumbRaw ? (
                            <img
                              class="sdw-preview-img"
                              src={previewRaw || thumbRaw}
                              alt={activeDrop?.title || "Drop preview"}
                              width={640}
                              height={400}
                              loading="lazy"
                            />
                          ) : (
                            <div
                              style={{
                                width: "100%",
                                height: "100%",
                                background:
                                  "radial-gradient(circle at 52% 48%, rgba(234, 179, 8, 0.28) 0%, rgba(29, 78, 216, 0.45) 28%, rgba(12, 20, 48, 0.96) 66%, #060914 100%)",
                              }}
                            />
                          )}
                          {showCaption && (
                            <div class="sdw-preview-caption">{activeDrop?.previewCaption}</div>
                          )}
                        </div>
                      );
                    })()}

                    {/* WHAT'S INSIDE (hides download button if no URL) */}
                    {filesList.length > 0 && (
                      <div class="sdw-inside-box">
                        <p class="sdw-inside-head">{activeDrop.insideHeading || "WHAT'S INSIDE"}</p>
                        <div>
                          {filesList.map((file, fIdx) => {
                            const hasUrl = Boolean(file.url && file.url.trim());
                            return (
                              <div class="sdw-file-row" key={`sdw-file-${fIdx}`}>
                                <div class="sdw-file-meta">
                                  <span class="sdw-file-name">{file.name}</span>
                                  {file.description && (
                                    <span class="sdw-file-desc">{file.description}</span>
                                  )}
                                </div>
                                {hasUrl && (
                                  <a
                                    class="sdw-file-dl"
                                    href={!editable ? file.url : "#"}
                                    target={!editable && file.url.startsWith("http") ? "_blank" : undefined}
                                    rel={!editable && file.url.startsWith("http") ? "noopener noreferrer" : undefined}
                                    aria-label={`Download ${file.name}`}
                                    onClick$={(e) => editable && e.preventDefault()}
                                  >
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                      <path d="M12 5v14" />
                                      <path d="m19 12-7 7-7-7" />
                                    </svg>
                                  </a>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* HOW TO USE IT */}
                    {howToSteps.length > 0 && (
                      <div class="sdw-howto-wrap">
                        <p class="sdw-howto-head">{activeDrop.howToHeading || "HOW TO USE IT"}</p>
                        <ol class="sdw-howto-list">
                          {howToSteps.map((stepText, sIdx) => (
                            <li class="sdw-howto-item" key={`sdw-step-${sIdx}`}>
                              <span class="sdw-howto-num">{sIdx + 1}</span>
                              <span>{stepText}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {/* Install Prompt Box */}
                    {activeDrop.installPrompt && (
                      <div id="sdw-install-prompt" class="sdw-prompt-box">
                        <div class="sdw-prompt-header">
                          <span class="sdw-prompt-filename">
                            {activeDrop.promptFilename || "install-prompt.txt"}
                          </span>
                          <button
                            type="button"
                            class="sdw-copy-btn"
                            style={{ background: btnBg, color: btnText }}
                            onClick$={handleCopyPrompt$}
                          >
                            {copiedPrompt.value
                              ? "Copied! ✓"
                              : activeDrop.copyPromptButtonText || "Copy install prompt"}
                          </button>
                        </div>
                        <pre class="sdw-prompt-body">{activeDrop.installPrompt}</pre>
                      </div>
                    )}

                    {/* Optional Packs */}
                    {optionalPacks.length > 0 && (
                      <div class="sdw-packs-wrap">
                        <p class="sdw-howto-head">{activeDrop.optionalPacksHeading || "Optional packs"}</p>
                        <div class="sdw-packs-box">
                          {optionalPacks.map((pack, pIdx) => {
                            const packUrl = typeof pack.url === "string" ? pack.url.trim() : "";
                            const hasPackUrl = packUrl.length > 0;
                            const body = (
                              <>
                                <div class="sdw-file-meta">
                                  <span style={{ fontSize: "14.5px", fontWeight: 600, color: "var(--text-primary)" }}>
                                    {pack.title}
                                  </span>
                                  {pack.subtitle && (
                                    <span style={{ fontSize: "12.5px", color: "var(--text-secondary)" }}>
                                      {pack.subtitle}
                                    </span>
                                  )}
                                </div>
                                {hasPackUrl && (
                                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                    <polyline points="7 10 12 15 17 10" />
                                    <line x1="12" y1="15" x2="12" y2="3" />
                                  </svg>
                                )}
                              </>
                            );
                            return hasPackUrl ? (
                              <a
                                key={`sdw-pack-${pIdx}`}
                                class="sdw-pack-row"
                                href={!editable ? packUrl : "#"}
                                target={!editable && packUrl.startsWith("http") ? "_blank" : undefined}
                                rel={!editable && packUrl.startsWith("http") ? "noopener noreferrer" : undefined}
                                onClick$={(e) => editable && e.preventDefault()}
                              >
                                {body}
                              </a>
                            ) : (
                              <div key={`sdw-pack-${pIdx}`} class="sdw-pack-row">
                                {body}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    );
  }
);

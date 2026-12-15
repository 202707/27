// src/components/pagex/SkillDropSection.tsx
// ============================================================================
// Skill Drop Gate Section Component
//
// Interactive 3-step skill / free-drop unlocker section featuring:
// 1. Creator header bar with avatar, display name, handle, and live status pill.
// 2. Step 1 (Link or keyword): X post author validation + keyword matching + Paste CTA.
// 3. Step 2 (Follow gate): Configurable X / Telegram / social follow action cards.
// 4. Step 3 (Unlocked): Preview media, unlimited downloads list, What's Inside
//    file list, How To Use steps, copyable install prompt, and Optional Packs.
// 5. BusinessKit theme-token defaults (light/dark adaptive), background image
//    support, 0.75rem radius system, and Visual Builder inline/inspector editing.
// ============================================================================

import {
  component$,
  useSignal,
  useStylesScoped$,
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
} from "./skill-drop-shared";

export {
  type SkillDropFollowAction,
  type SkillDropDownloadItem,
  type SkillDropFileItem,
  type SkillDropStepItem,
  type SkillDropOptionalPackItem,
  type SkillDropItem,
  SkillDropDefaultFollowActions,
  SkillDropDefaultDrops,
  SkillDropSectionSchema,
  SkillDropSectionDefaultData,
} from "./skill-drop-shared";

export interface SkillDropSectionProps {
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

const renderPlatformIcon = (platform?: string) => {
  const key = (platform || "x").toLowerCase();
  switch (key) {
    case "x":
    case "twitter":
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case "linkedin":
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="#0A66C2" aria-hidden="true">
          <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
        </svg>
      );
    case "telegram":
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="#38BDF8" aria-hidden="true">
          <path d="M21.94 3.45a1.5 1.5 0 0 0-1.56-.21L2.6 10.67a1.48 1.48 0 0 0 .1 2.77l4.47 1.48 1.72 5.41a1.1 1.1 0 0 0 1.85.44l2.53-2.56 4.55 3.36a1.5 1.5 0 0 0 2.36-.91l3-15.48a1.5 1.5 0 0 0-1.24-1.73zM9.67 14.37l-.34 3.74-1.16-3.65 9.81-6.56z" />
        </svg>
      );
    case "youtube":
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="#EF4444" aria-hidden="true">
          <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
        </svg>
      );
    case "github":
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.11.79-.25.79-.55v-2.16c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.27 5.68.42.36.79 1.07.79 2.15v3.19c0 .31.21.67.8.55A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
        </svg>
      );
    case "discord":
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="#818CF8" aria-hidden="true">
          <path d="M20.32 4.37a19.8 19.8 0 0 0-4.9-1.52.07.07 0 0 0-.08.04c-.21.38-.44.87-.61 1.26a18.27 18.27 0 0 0-5.46 0c-.17-.4-.41-.88-.62-1.26a.08.08 0 0 0-.08-.04 19.74 19.74 0 0 0-4.9 1.52.07.07 0 0 0-.03.03C.53 9.05-.32 13.58.1 18.06a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 6 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.23-2a.08.08 0 0 0-.04-.11 13.1 13.1 0 0 1-1.87-.89.08.08 0 0 1-.01-.13c.13-.09.25-.19.37-.29a.08.08 0 0 1 .08-.01c3.93 1.79 8.18 1.79 12.06 0a.08.08 0 0 1 .08.01c.12.1.24.2.37.29a.08.08 0 0 1-.01.13c-.6.35-1.22.65-1.87.89a.08.08 0 0 0-.04.11c.36.7.77 1.37 1.22 2a.08.08 0 0 0 .08.03 19.83 19.83 0 0 0 6.01-3.03.08.08 0 0 0 .03-.06c.5-5.18-.84-9.68-3.55-13.66a.06.06 0 0 0-.03-.03zM8.02 15.33c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.96 2.42-2.16 2.42zm7.97 0c-1.18 0-2.16-1.08-2.16-2.42 0-1.33.96-2.42 2.16-2.42 1.21 0 2.18 1.1 2.16 2.42 0 1.34-.95 2.42-2.16 2.42z" />
        </svg>
      );
    case "newsletter":
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
        </svg>
      );
    default:
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </svg>
      );
  }
};

export const SkillDropSection = component$<SkillDropSectionProps>(
  ({ data: inputData, order, previewMode = false, editable = false, onSubscribeEmail$ }) => {
    useStylesScoped$(`
      .sd-section {
        position: relative;
        width: 100%;
        padding: 4.5rem 4rem;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: center;
        color: var(--text-primary);
        font-family: inherit;
        overflow-x: hidden;
      }

      .sd-section button {
        text-transform: none !important;
        letter-spacing: normal !important;
      }

      .sd-bg-media {
        position: absolute;
        inset: 0;
        background-size: cover;
        background-position: center;
        background-repeat: no-repeat;
        z-index: 0;
        pointer-events: none;
      }

      .sd-bg-overlay {
        position: absolute;
        inset: 0;
        z-index: 0;
        pointer-events: none;
      }

      .sd-shell {
        position: relative;
        z-index: 1;
        width: 100%;
        max-width: 540px;
        display: flex;
        flex-direction: column;
        gap: 1.125rem;
      }

      .sd-builder-bar {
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

      .sd-builder-pill {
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

      .sd-builder-pill.active {
        background: var(--surface-2);
        color: var(--text-primary);
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
      }

      .sd-topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 0 2px;
      }

      .sd-creator {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
      }

      .sd-avatar {
        width: 40px;
        height: 40px;
        border-radius: 0.75rem;
        object-fit: cover;
        border: 1px solid var(--border);
        background: var(--surface-2);
        flex-shrink: 0;
      }

      .sd-avatar-fallback {
        width: 40px;
        height: 40px;
        border-radius: 0.75rem;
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

      .sd-creator-meta {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }

      .sd-creator-name {
        font-size: 15px;
        font-weight: 700;
        line-height: 1.2;
        color: var(--text-primary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .sd-creator-handle {
        font-size: 13px;
        line-height: 1.3;
        color: var(--text-secondary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .sd-top-pill {
        padding: 6px 14px;
        border-radius: 0.75rem;
        background: var(--surface-2);
        border: 1px solid var(--border);
        color: var(--text-secondary);
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.13em;
        text-transform: uppercase;
        white-space: nowrap;
        flex-shrink: 0;
      }

      .sd-card {
        width: 100%;
        border-radius: 0.75rem;
        border: 1px solid var(--border);
        padding: 28px;
        box-sizing: border-box;
        box-shadow: 0 12px 36px rgba(0, 0, 0, 0.08);
      }

      .sd-title {
        margin: 0;
        font-size: clamp(1.65rem, 3.2vw, 2rem);
        font-weight: 800;
        line-height: 1.15;
        letter-spacing: -0.025em;
        color: var(--text-primary);
      }

      .sd-subtitle {
        margin: 10px 0 0 0;
        font-size: 15px;
        line-height: 1.55;
        color: var(--text-secondary);
      }

      .sd-tabs {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.25rem;
        padding: 3px;
        margin: 22px 0;
        border-radius: 0.5rem;
        background: var(--surface-3);
      }

      .sd-tab {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        min-width: 0;
        padding: 9px 12px;
        border-radius: 0.375rem;
        border: none;
        background: transparent;
        color: var(--text-secondary);
        font-size: 13.5px;
        font-weight: 500;
        text-transform: none;
        letter-spacing: normal;
        white-space: nowrap;
        overflow: hidden;
        cursor: pointer;
        transition: background 0.15s ease, color 0.15s ease;
      }

      .sd-tab.active {
        background: var(--surface-2);
        color: var(--text-primary);
        font-weight: 600;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
      }

      .sd-tab > span:last-child {
        min-width: 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .sd-tab.done {
        color: var(--success, #10B981);
      }

      .sd-tab-dot {
        width: 6px;
        height: 6px;
        border-radius: 0.75rem;
        background: currentColor;
        flex-shrink: 0;
      }

      .sd-helper {
        margin: 0 0 14px 0;
        font-size: 14px;
        line-height: 1.55;
        color: var(--text-secondary);
      }

      .sd-input-wrap {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 5px 5px 5px 14px;
        border-radius: 0.75rem;
        background: var(--field-fill, var(--surface-1));
        border: 1.5px solid var(--border);
        transition: border-color 0.15s ease;
      }

      .sd-input-wrap:focus-within {
        border-color: var(--text-primary);
      }

      .sd-input-wrap.has-error {
        border-color: var(--error, #EF4444);
      }

      .sd-input {
        flex: 1;
        min-width: 0;
        background: transparent;
        border: none;
        outline: none;
        color: var(--text-primary);
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 13.5px;
        line-height: 1.4;
        padding: 8px 0;
      }

      .sd-input::placeholder {
        color: var(--text-secondary);
        opacity: 0.7;
      }

      .sd-paste-btn {
        border: none;
        border-radius: 0.75rem;
        padding: 9px 16px;
        font-size: 13.5px;
        font-weight: 700;
        text-transform: none;
        letter-spacing: normal;
        cursor: pointer;
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        transition: filter 0.15s ease;
      }

      .sd-paste-icon {
        display: none;
        align-items: center;
        justify-content: center;
      }

      .sd-paste-btn:hover {
        filter: brightness(0.92);
      }

      .sd-error-msg {
        margin: 10px 0 0 0;
        font-size: 13px;
        line-height: 1.45;
        color: var(--error, #EF4444);
      }

      .sd-primary-cta {
        width: 100%;
        height: 52px;
        margin-top: 16px;
        border: none;
        border-radius: 0.75rem;
        font-size: 16px;
        font-weight: 700;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        transition: opacity 0.15s ease, filter 0.15s ease;
      }

      .sd-primary-cta:hover {
        filter: brightness(0.94);
      }

      .sd-primary-cta.locked,
      .sd-primary-cta:disabled {
        background: var(--surface-3) !important;
        color: var(--text-secondary) !important;
        border: 1px solid var(--border);
        opacity: 0.55;
        cursor: not-allowed;
        filter: none;
      }

      .sd-found-line {
        margin: 0 0 16px 0;
        font-size: 14.5px;
        line-height: 1.5;
        color: var(--text-secondary);
      }

      .sd-actions-list {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .sd-action-card {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 14px 16px;
        border-radius: 0.75rem;
        background: var(--surface-1);
        border: 1px solid var(--border);
        text-decoration: none;
        color: inherit;
        transition: border-color 0.15s ease, background 0.15s ease;
      }

      .sd-action-card:hover {
        border-color: var(--text-secondary);
        background: var(--surface-3);
      }

      .sd-action-card.done {
        border-color: var(--success, #10B981);
      }

      .sd-action-card.attention {
        border-color: var(--error, #EF4444);
      }

      .sd-action-left {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
      }

      .sd-action-icon {
        width: 40px;
        height: 40px;
        border-radius: 0.75rem;
        background: var(--surface-2);
        border: 1px solid var(--border);
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--text-primary);
        flex-shrink: 0;
      }

      .sd-action-text {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }

      .sd-action-title {
        font-size: 15px;
        font-weight: 700;
        color: var(--text-primary);
        line-height: 1.25;
      }

      .sd-action-sub {
        font-size: 13px;
        color: var(--text-secondary);
        line-height: 1.35;
      }

      .sd-action-right {
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: var(--text-secondary);
        white-space: nowrap;
        flex-shrink: 0;
      }

      .sd-action-right.done {
        color: var(--success, #10B981);
      }

      .sd-eyebrow {
        margin: 0 0 10px 0;
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.15em;
        text-transform: uppercase;
        color: var(--text-secondary);
      }

      .sd-preview-frame {
        position: relative;
        width: 100%;
        aspect-ratio: 4 / 5;
        border-radius: 0.75rem;
        overflow: hidden;
        background: var(--surface-1);
        border: 1px solid var(--border);
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .sd-preview-frame.is-video {
        aspect-ratio: 16 / 9;
        background: #000000;
      }

      .sd-preview-img,
      .sd-preview-video,
      .sd-preview-iframe {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
        border: none;
      }

      .sd-preview-video {
        object-fit: contain;
        background: #000000;
      }

      .sd-preview-play-btn {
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
        transition: background 0.15s ease;
      }

      .sd-preview-play-btn:hover {
        background: rgba(0, 0, 0, 0.38);
      }

      .sd-preview-play-circle {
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

      .sd-preview-caption {
        position: absolute;
        left: 16px;
        right: 16px;
        bottom: 22%;
        text-align: center;
        font-size: clamp(1.35rem, 3vw, 1.85rem);
        font-weight: 800;
        color: #FFFFFF;
        letter-spacing: -0.02em;
        text-shadow: 0 4px 18px rgba(0, 0, 0, 0.85);
        pointer-events: none;
      }

      .sd-drop-title {
        margin: 20px 0 8px 0;
        font-size: clamp(1.45rem, 2.8vw, 1.75rem);
        font-weight: 800;
        line-height: 1.2;
        letter-spacing: -0.02em;
        color: var(--text-primary);
      }

      .sd-drop-desc {
        margin: 0;
        font-size: 14.5px;
        line-height: 1.6;
        color: var(--text-secondary);
      }

      .sd-unlocked-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin: 20px 0 12px 0;
      }

      .sd-unlocked-pill {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        font-size: 11.5px;
        font-weight: 700;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        color: var(--success, #10B981);
      }

      .sd-unlocked-dot {
        width: 6px;
        height: 6px;
        border-radius: 0.75rem;
        background: var(--success, #10B981);
      }

      .sd-reset-link {
        background: transparent;
        border: none;
        padding: 0;
        font-size: 13px;
        color: var(--text-secondary);
        text-decoration: underline;
        text-underline-offset: 3px;
        cursor: pointer;
      }

      .sd-reset-link:hover {
        color: var(--text-primary);
      }

      .sd-download-stack {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .sd-dl-btn {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 14px 16px;
        border-radius: 0.75rem;
        text-decoration: none;
        transition: filter 0.15s ease, border-color 0.15s ease;
      }

      .sd-dl-btn.primary:hover {
        filter: brightness(0.94);
      }

      .sd-dl-btn.secondary {
        background: var(--surface-1);
        color: var(--text-primary);
        border: 1px solid var(--border);
      }

      .sd-dl-btn.secondary:hover {
        border-color: var(--text-secondary);
      }

      .sd-dl-text {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }

      .sd-dl-title {
        font-size: 15px;
        font-weight: 700;
        line-height: 1.3;
      }

      .sd-dl-sub {
        font-size: 13px;
        line-height: 1.35;
      }

      .sd-dl-btn.primary .sd-dl-sub {
        opacity: 0.75;
      }

      .sd-dl-btn.secondary .sd-dl-sub {
        color: var(--text-secondary);
      }

      .sd-inside-box {
        margin-top: 18px;
        padding: 16px;
        border-radius: 0.75rem;
        background: var(--surface-1);
        border: 1px solid var(--border);
      }

      .sd-inside-head {
        margin: 0 0 4px 0;
        padding-bottom: 12px;
        border-bottom: 1px solid var(--border);
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.15em;
        text-transform: uppercase;
        color: var(--text-secondary);
      }

      .sd-file-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 14px 0;
        border-bottom: 1px solid var(--border);
      }

      .sd-file-row:last-child {
        border-bottom: none;
        padding-bottom: 2px;
      }

      .sd-file-meta {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
      }

      .sd-file-name {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 14px;
        font-weight: 700;
        color: var(--text-primary);
      }

      .sd-file-desc {
        font-size: 13px;
        line-height: 1.45;
        color: var(--text-secondary);
      }

      .sd-file-dl {
        width: 32px;
        height: 32px;
        border-radius: 0.75rem;
        border: 1px solid var(--border);
        background: var(--surface-2);
        color: var(--text-secondary);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        text-decoration: none;
        transition: background 0.15s ease, color 0.15s ease;
      }

      .sd-file-dl:hover {
        background: var(--surface-3);
        color: var(--text-primary);
      }

      .sd-howto-wrap {
        margin-top: 22px;
      }

      .sd-howto-list {
        list-style: none;
        margin: 12px 0 0 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 11px;
      }

      .sd-howto-item {
        display: flex;
        align-items: flex-start;
        gap: 11px;
        font-size: 14px;
        line-height: 1.45;
        color: var(--text-primary);
      }

      .sd-howto-num {
        width: 22px;
        height: 22px;
        border-radius: 0.75rem;
        border: 1px solid var(--border);
        background: var(--surface-1);
        color: var(--text-secondary);
        font-size: 12px;
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      .sd-prompt-box {
        margin-top: 16px;
        border-radius: 0.75rem;
        background: var(--surface-1);
        border: 1px solid var(--border);
        overflow: hidden;
      }

      .sd-prompt-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 14px;
        border-bottom: 1px solid var(--border);
      }

      .sd-prompt-filename {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 12.5px;
        color: var(--text-secondary);
        word-break: break-word;
      }

      .sd-copy-btn {
        border: none;
        border-radius: 0.75rem;
        padding: 9px 14px;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
        flex-shrink: 0;
        transition: filter 0.15s ease;
      }

      .sd-copy-btn:hover {
        filter: brightness(0.94);
      }

      .sd-prompt-body {
        margin: 0;
        padding: 14px;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 12.5px;
        line-height: 1.65;
        color: var(--text-primary);
        white-space: pre-wrap;
        word-break: break-word;
      }

      .sd-packs-wrap {
        margin-top: 20px;
      }

      .sd-packs-heading {
        margin: 0 0 10px 0;
        font-size: 13.5px;
        font-weight: 500;
        color: var(--text-secondary);
      }

      .sd-packs-box {
        border-radius: 0.75rem;
        background: var(--surface-1);
        border: 1px solid var(--border);
        overflow: hidden;
      }

      .sd-pack-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 15px 18px;
        text-decoration: none;
        color: inherit;
        border-bottom: 1px solid var(--border);
        transition: background 0.15s ease;
      }

      .sd-pack-row:last-child {
        border-bottom: none;
      }

      .sd-pack-row:hover {
        background: var(--surface-3);
      }

      .sd-pack-meta {
        display: flex;
        flex-direction: column;
        gap: 3px;
        min-width: 0;
      }

      .sd-pack-title {
        font-size: 15px;
        font-weight: 600;
        color: var(--text-primary);
        line-height: 1.3;
      }

      .sd-pack-sub {
        font-size: 13px;
        color: var(--text-secondary);
        line-height: 1.35;
      }

      .sd-pack-icon {
        color: var(--text-secondary);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      .sd-bottom-reset-row {
        margin-top: 16px;
        padding-top: 4px;
      }

      .sd-footer-note {
        margin: 4px 0 0 0;
        text-align: center;
        font-size: 13px;
        line-height: 1.45;
        color: var(--text-secondary);
      }

      .sd-email-gate {
        margin-top: 14px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .sd-email-label {
        font-size: 13px;
        font-weight: 600;
        color: var(--text-primary);
      }

      .sd-email-icon {
        color: var(--text-secondary);
        display: inline-flex;
        align-items: center;
        flex-shrink: 0;
      }

      .sd-built-wrap {
        display: flex;
        justify-content: center;
        margin-top: 4px;
      }

      .sd-built-badge {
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

      .sd-built-badge:hover {
        opacity: 0.9;
      }

      @media (min-width: 641px) and (max-width: 1024px) {
        .sd-section {
          padding: 4rem 2rem;
        }
      }

      @media (max-width: 640px) {
        .sd-section {
          padding: 2.5rem 1rem;
        }
        .sd-card {
          padding: 18px;
          border-radius: 0.75rem;
        }
        .sd-title {
          font-size: 1.55rem !important;
        }
        .sd-subtitle {
          font-size: 0.95rem !important;
        }
        .sd-tabs {
          grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
        }
        .sd-tab {
          font-size: 12px;
          padding: 8px 6px;
          gap: 5px;
        }
        .sd-tab-dot {
          width: 5px;
          height: 5px;
        }
        .sd-paste-btn {
          width: 38px;
          height: 36px;
          padding: 0;
        }
        .sd-paste-label {
          display: none;
        }
        .sd-paste-icon {
          display: inline-flex;
        }
        .sd-action-right {
          display: none !important;
        }
        .sd-prompt-header {
          flex-wrap: wrap;
        }
      }

      @media (max-width: 400px) {
        .sd-card {
          padding: 16px;
        }
        .sd-tab {
          font-size: 11px;
          padding: 8px 4px;
          gap: 4px;
        }
      }

      :global([data-device-mode="tablet"]) .sd-section {
        padding-top: 4rem !important;
        padding-bottom: 4rem !important;
        padding-left: 2rem !important;
        padding-right: 2rem !important;
      }

      :global([data-device-mode="mobile"]) .sd-section {
        padding-top: 2.5rem !important;
        padding-bottom: 2.5rem !important;
        padding-left: 1rem !important;
        padding-right: 1rem !important;
      }
      :global([data-device-mode="mobile"]) .sd-card {
        padding: 18px !important;
      }
      :global([data-device-mode="mobile"]) .sd-title {
        font-size: 1.55rem !important;
      }
      :global([data-device-mode="mobile"]) .sd-subtitle {
        font-size: 0.95rem !important;
      }
      :global([data-device-mode="mobile"]) .sd-tabs {
        grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr) !important;
      }
      :global([data-device-mode="mobile"]) .sd-tab {
        font-size: 11.5px !important;
        padding: 8px 6px !important;
        gap: 5px !important;
      }
      :global([data-device-mode="mobile"]) .sd-tab-dot {
        width: 5px;
        height: 5px;
      }
      :global([data-device-mode="mobile"]) .sd-paste-btn {
        width: 38px !important;
        height: 36px !important;
        padding: 0 !important;
      }
      :global([data-device-mode="mobile"]) .sd-paste-label {
        display: none !important;
      }
      :global([data-device-mode="mobile"]) .sd-paste-icon {
        display: inline-flex !important;
      }
      :global([data-device-mode="mobile"]) .sd-action-right {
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

    let initialUnlock = false;
    try {
      initialUnlock =
        typeof window !== "undefined" &&
        window.localStorage?.getItem(`bk_sd_gate_${cleanHandle}`) === "1";
    } catch {
      initialUnlock = false;
    }

    const initialStepVal: 1 | 2 | 3 =
      !editable && matchedResourceIdx !== -1
        ? initialUnlock ||
          (followActions.length === 0 && (d.collectEmail || "required") === "off")
          ? 3
          : 2
        : 1;

    // 1 = Link or keyword, 2 = Follow gate, 3 = Unlocked drop
    const activeStep = useSignal<1 | 2 | 3>(initialStepVal);
    const linkOrKeywordInput = useSignal("");
    const errorMsg = useSignal("");
    const matchedDropIndex = useSignal(matchedResourceIdx !== -1 ? matchedResourceIdx : 0);
    const completedActions = useSignal<Record<number, boolean>>({});
    const highlightMissingActions = useSignal(false);
    const emailInput = useSignal("");
    const emailError = useSignal("");
    const submittingUnlock = useSignal(false);
    const hasUnlockedGate = useSignal(false);
    const playingVideoDrop = useSignal<number | null>(null);
    const copiedPrompt = useSignal(false);

    const activeDrop = drops[matchedDropIndex.value] || drops[0];

    const accentBg = d.accentColor || "var(--button-primary-bg)";
    const btnBg = d.buttonBgColor || "var(--button-primary-bg)";
    const btnText = d.buttonTextColor || "var(--button-primary-text)";

    const emailMode = (d.collectEmail || "required") as "required" | "optional" | "off";
    const isEmailOnlyGate = followActions.length === 0 && emailMode !== "off";
    const trimmedEmail = emailInput.value.trim().toLowerCase();
    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);

    const allActionsCompleted =
      followActions.length === 0 ||
      followActions.every((_, idx) => !!completedActions.value[idx]);

    const isReadyToUnlock =
      allActionsCompleted &&
      (emailMode !== "required" || isValidEmail);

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
        // Browser may deny clipboard permission without user gesture
      }
    });

    const handleContinue$ = $(() => {
      if (editable) {
        activeStep.value = 2;
        return;
      }
      const res = matchDrop(linkOrKeywordInput.value, drops, d.creatorHandle);
      if (res.matchedIndex === -1) {
        errorMsg.value = res.error;
        return;
      }
      errorMsg.value = "";
      matchedDropIndex.value = res.matchedIndex;
      let persistedUnlock = false;
      try {
        persistedUnlock =
          typeof window !== "undefined" &&
          window.localStorage?.getItem(`bk_sd_gate_${cleanHandle}`) === "1";
      } catch {
        persistedUnlock = false;
      }
      if (
        hasUnlockedGate.value ||
        persistedUnlock ||
        (followActions.length === 0 && (d.collectEmail || "required") === "off")
      ) {
        activeStep.value = 3;
      } else {
        activeStep.value = 2;
      }
    });

    const handleUnlock$ = $(async () => {
      if (editable) {
        activeStep.value = 3;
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

      const mode = d.collectEmail || "required";
      const emailVal = emailInput.value.trim().toLowerCase();
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal);

      if (mode === "required" && !emailOk) {
        emailError.value = "Enter a valid email address to unlock.";
        return;
      }
      if (mode === "optional" && emailVal && !emailOk) {
        emailError.value = "Enter a valid email address or leave blank.";
        return;
      }
      emailError.value = "";

      if (mode !== "off" && emailVal && emailOk) {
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
                source: "skill_drop",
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
        // Ignore storage errors in restricted contexts
      }
      activeStep.value = 3;
    });

    const handleReset$ = $(() => {
      activeStep.value = 1;
      linkOrKeywordInput.value = "";
      errorMsg.value = "";
      emailError.value = "";
      highlightMissingActions.value = false;
      playingVideoDrop.value = null;
      copiedPrompt.value = false;
    });

    const handleCopyPrompt$ = $(async () => {
      const textToCopy = activeDrop?.installPrompt || "";
      if (!textToCopy) return;
      try {
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(textToCopy);
        }
        copiedPrompt.value = true;
        setTimeout(() => {
          copiedPrompt.value = false;
        }, 2000);
      } catch {
        // Fallback ignore
      }
    });

    const downloadsList = parseDownloadsList(activeDrop);
    const filesList = parseFilesList(activeDrop);
    const howToSteps = parseHowToSteps(activeDrop);
    const optionalPacks = Array.isArray(activeDrop?.optionalPacks)
      ? activeDrop.optionalPacks.filter((p) => p && (p.title || p.subtitle))
      : [];
    const topRightBadge =
      activeStep.value === 3
        ? activeDrop?.badgeText || d.topBadgeText || "CLAUDE CODE SKILL"
        : d.topBadgeText || "FREE DROPS";

    return (
      <section
        class="sd-section"
        aria-label={d.title || "Skill Drop"}
        data-field="bgColor"
        data-element-type="box"
        data-default-bg="var(--surface-1)"
        style={{
          background: d.bgColor || "var(--surface-1)",
          order,
        }}
      >
        {d.bgImageUrl && (
          <>
            <div
              class="sd-bg-media"
              data-field="bgImageUrl"
              data-element-type="image"
              style={{
                backgroundImage: `url(${d.bgImageUrl})`,
                cursor: editable ? "pointer" : "default",
              }}
            />
            <div
              class="sd-bg-overlay"
              style={{
                background: d.bgOverlayColor || "rgba(0, 0, 0, 0.35)",
              }}
            />
          </>
        )}

        <div class="sd-shell">
          {editable && !previewMode && (
            <div class="sd-builder-bar" aria-label="Builder Step Preview">
              <button
                type="button"
                class={`sd-builder-pill ${activeStep.value === 1 ? "active" : ""}`}
                onClick$={() => {
                  activeStep.value = 1;
                }}
              >
                Step 1: Link / Keyword
              </button>
              <button
                type="button"
                class={`sd-builder-pill ${activeStep.value === 2 ? "active" : ""}`}
                onClick$={() => {
                  activeStep.value = 2;
                }}
              >
                Step 2: Follow Gate
              </button>
              <button
                type="button"
                class={`sd-builder-pill ${activeStep.value === 3 ? "active" : ""}`}
                onClick$={() => {
                  activeStep.value = 3;
                }}
              >
                Step 3: Unlocked
              </button>
            </div>
          )}

          {/* Creator Header Row */}
          <div class="sd-topbar">
            <div class="sd-creator">
              {d.creatorAvatarUrl ? (
                <img
                  class="sd-avatar"
                  src={d.creatorAvatarUrl}
                  alt={d.creatorName || "Creator avatar"}
                  width={40}
                  height={40}
                  loading="eager"
                  data-field="creatorAvatarUrl"
                  data-element-type="image"
                  style={{ cursor: editable ? "pointer" : "default" }}
                />
              ) : (
                <div
                  class="sd-avatar-fallback"
                  data-field="creatorAvatarUrl"
                  data-element-type="image"
                  style={{ cursor: editable ? "pointer" : "default" }}
                  title={editable ? "Click to set avatar image" : undefined}
                >
                  {(d.creatorName || "C").slice(0, 1).toUpperCase()}
                </div>
              )}
              <div class="sd-creator-meta">
                <span
                  class="sd-creator-name"
                  data-field="creatorName"
                  data-default-color="var(--text-primary)"
                  contentEditable={editable ? "true" : undefined}
                  style={{ cursor: editable ? "text" : "default" }}
                >
                  {d.creatorName || "creator"}
                </span>
                <span
                  class="sd-creator-handle"
                  data-field="creatorHandle"
                  data-default-color="var(--text-secondary)"
                  contentEditable={editable ? "true" : undefined}
                  style={{ cursor: editable ? "text" : "default" }}
                >
                  {displayHandle}
                </span>
              </div>
            </div>

            <div
              class="sd-top-pill"
              data-field={
                activeStep.value === 3
                  ? `drops.${matchedDropIndex.value}.badgeText`
                  : "topBadgeText"
              }
              data-default-color="var(--text-secondary)"
              contentEditable={editable ? "true" : undefined}
              style={{ cursor: editable ? "text" : "default" }}
            >
              {topRightBadge}
            </div>
          </div>

          {/* Main Card */}
          <div
            class="sd-card"
            data-field="cardBgColor"
            data-element-type="box"
            data-default-bg="var(--surface-2)"
            style={{
              background: d.cardBgColor || "var(--surface-2)",
            }}
          >
            {activeStep.value !== 3 ? (
              <>
                <h2
                  class="sd-title"
                  data-field="title"
                  data-default-color="var(--text-primary)"
                  contentEditable={editable ? "true" : undefined}
                  style={{
                    color: d.titleColor || "var(--text-primary)",
                    cursor: editable ? "text" : "default",
                  }}
                >
                  {renderFormattedText(d.title || "Which skill do you want?")}
                </h2>
                <p
                  class="sd-subtitle"
                  data-field="subtitle"
                  data-default-color="var(--text-secondary)"
                  contentEditable={editable ? "true" : undefined}
                  style={{
                    color: d.subtitleColor || "var(--text-secondary)",
                    cursor: editable ? "text" : "default",
                  }}
                >
                  {renderFormattedText(
                    d.subtitle ||
                      "Paste the link to my X post, or type the keyword from it, to unlock its exact skill file, prompts, and setup."
                  )}
                </p>

                {/* 2-Step Tab Switcher */}
                <div class="sd-tabs" role="tablist" aria-label="Unlock steps">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeStep.value === 1}
                    class={`sd-tab ${
                      activeStep.value === 1 ? "active" : "done"
                    }`}
                    onClick$={() => {
                      activeStep.value = 1;
                    }}
                  >
                    <span class="sd-tab-dot" />
                    <span
                      data-field="step1TabLabel"
                      contentEditable={editable ? "true" : undefined}
                    >
                      {d.step1TabLabel || "1. Link or keyword"}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeStep.value === 2}
                    class={`sd-tab ${activeStep.value === 2 ? "active" : ""}`}
                    onClick$={() => {
                      if (editable) {
                        activeStep.value = 2;
                      } else if (linkOrKeywordInput.value.trim()) {
                        handleContinue$();
                      }
                    }}
                  >
                    <span class="sd-tab-dot" />
                    <span
                      data-field="step2TabLabel"
                      contentEditable={editable ? "true" : undefined}
                    >
                      {d.step2TabLabel && d.step2TabLabel !== "2. Follow"
                        ? d.step2TabLabel
                        : isEmailOnlyGate
                          ? "2. Email"
                          : d.step2TabLabel || "2. Follow"}
                    </span>
                  </button>
                </div>

                {activeStep.value === 1 ? (
                  <div>
                    <p
                      class="sd-helper"
                      data-field="step1HelperText"
                      contentEditable={editable ? "true" : undefined}
                      style={{ cursor: editable ? "text" : "default" }}
                    >
                      {d.step1HelperText ||
                        "On my X post, tap Share → Copy link and paste it here, or just type the keyword from the post."}
                    </p>

                    <div
                      class={`sd-input-wrap ${errorMsg.value ? "has-error" : ""}`}
                    >
                      <input
                        type="text"
                        class="sd-input"
                        aria-label="X post link or keyword"
                        placeholder={
                          d.inputPlaceholder ||
                          "Post URL to match or keyword (e.g. map)"
                        }
                        value={linkOrKeywordInput.value}
                        onInput$={(e) => {
                          linkOrKeywordInput.value = (
                            e.target as HTMLInputElement
                          ).value;
                          if (errorMsg.value) errorMsg.value = "";
                        }}
                        onKeyDown$={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleContinue$();
                          }
                        }}
                      />
                      <button
                        type="button"
                        class="sd-paste-btn"
                        aria-label={d.pasteButtonText || "Paste"}
                        title={d.pasteButtonText || "Paste"}
                        data-field="pasteButtonText"
                        data-color-field="accentColor"
                        data-current-color={accentBg}
                        data-default-bg="var(--button-primary-bg)"
                        style={{ background: accentBg, color: btnText }}
                        onClick$={handlePaste$}
                      >
                        <span class="sd-paste-icon" aria-hidden="true">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
                            <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                          </svg>
                        </span>
                        <span class="sd-paste-label">{d.pasteButtonText || "Paste"}</span>
                      </button>
                    </div>

                    {errorMsg.value && (
                      <p class="sd-error-msg" role="alert">
                        {errorMsg.value}
                      </p>
                    )}

                    <button
                      type="button"
                      class="sd-primary-cta"
                      data-field="continueButtonText"
                      data-element-type="button"
                      data-color-field="buttonBgColor"
                      data-current-color={btnBg}
                      data-default-color="var(--button-primary-text)"
                      data-default-bg="var(--button-primary-bg)"
                      style={{
                        background: btnBg,
                        color: btnText,
                      }}
                      onClick$={handleContinue$}
                    >
                      {d.continueButtonText || "Continue →"}
                    </button>
                  </div>
                ) : (
                  <div>
                    <p class="sd-found-line">
                      <span
                        data-field="step2PromptPrefix"
                        contentEditable={editable ? "true" : undefined}
                      >
                        {d.step2PromptPrefix || "Found it:"}
                      </span>{" "}
                      <strong style={{ color: "var(--text-primary)", fontWeight: 700 }}>
                        {activeDrop?.title || "Skill Drop"}
                      </strong>
                      .{" "}
                      <span
                        data-field="step2PromptSuffix"
                        contentEditable={editable ? "true" : undefined}
                      >
                        {d.step2PromptSuffix &&
                        d.step2PromptSuffix !==
                          SkillDropSectionDefaultData.step2PromptSuffix
                          ? d.step2PromptSuffix
                          : isEmailOnlyGate
                            ? "Enter your email below to unlock the files:"
                            : d.step2PromptSuffix ||
                              "One last thing, then the files are yours:"}
                      </span>
                    </p>

                    {followActions.length > 0 && (
                      <div class="sd-actions-list">
                        {followActions.map((act, idx) => {
                          const isDone = !!completedActions.value[idx];
                          const needsAttention =
                            highlightMissingActions.value && !isDone;
                          return (
                            <a
                              key={`sd-act-${idx}`}
                              class={`sd-action-card ${isDone ? "done" : ""} ${
                                needsAttention ? "attention" : ""
                              }`}
                              href={!editable ? act.url || "#" : "#"}
                              target={!editable ? "_blank" : undefined}
                              rel={!editable ? "noopener noreferrer" : undefined}
                              aria-label={act.title}
                              title={act.title}
                              data-field={`followActions.${idx}.url`}
                              data-element-type="link"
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
                              <div class="sd-action-left">
                                <div class="sd-action-icon">
                                  {renderPlatformIcon(act.platform)}
                                </div>
                                <div class="sd-action-text">
                                  <span
                                    class="sd-action-title"
                                    data-field={`followActions.${idx}.title`}
                                    contentEditable={editable ? "true" : undefined}
                                  >
                                    {act.title}
                                  </span>
                                  <span
                                    class="sd-action-sub"
                                    data-field={`followActions.${idx}.subtitle`}
                                    contentEditable={editable ? "true" : undefined}
                                  >
                                    {act.subtitle}
                                  </span>
                                </div>
                              </div>
                              <span
                                class={`sd-action-right ${isDone ? "done" : ""}`}
                              >
                                {isDone ? "OPENED ✓" : act.actionLabel || "OPEN ↗"}
                              </span>
                            </a>
                          );
                        })}
                      </div>
                    )}

                    {highlightMissingActions.value && !allActionsCompleted && (
                      <p class="sd-error-msg" role="status">
                        Open the follow links above first to unlock the files.
                      </p>
                    )}

                    {emailMode !== "off" && (
                      <div class="sd-email-gate">
                        <label
                          class="sd-email-label"
                          data-field="emailLabel"
                          contentEditable={editable ? "true" : undefined}
                          style={{ cursor: editable ? "text" : "default" }}
                        >
                          {d.emailLabel || "Your email"}
                        </label>
                        <div class={`sd-input-wrap ${emailError.value ? "has-error" : ""}`}>
                          <span class="sd-email-icon" aria-hidden="true">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                              <rect x="2" y="4" width="20" height="16" rx="2" />
                              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                            </svg>
                          </span>
                          <input
                            type="email"
                            name="email"
                            autocomplete="email"
                            class="sd-input"
                            aria-label={d.emailLabel || "Your email"}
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
                          <p class="sd-error-msg" role="alert">
                            {emailError.value}
                          </p>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={!editable && (!isReadyToUnlock || submittingUnlock.value)}
                      aria-disabled={!editable && !isReadyToUnlock}
                      class={`sd-primary-cta ${
                        !editable && !isReadyToUnlock ? "locked" : ""
                      }`}
                      data-field="unlockButtonText"
                      data-element-type="button"
                      data-color-field="buttonBgColor"
                      data-current-color={btnBg}
                      data-default-color="var(--button-primary-text)"
                      data-default-bg="var(--button-primary-bg)"
                      style={
                        editable || isReadyToUnlock
                          ? { background: btnBg, color: btnText }
                          : undefined
                      }
                      onClick$={handleUnlock$}
                    >
                      {submittingUnlock.value
                        ? "Unlocking…"
                        : d.unlockButtonText || "Unlock →"}
                    </button>
                  </div>
                )}
              </>
            ) : (
              /* Step 3: Unlocked View */
              <div>
                <p
                  class="sd-eyebrow"
                  data-field={`drops.${matchedDropIndex.value}.previewEyebrow`}
                  contentEditable={editable ? "true" : undefined}
                  style={{ cursor: editable ? "text" : "default" }}
                >
                  {activeDrop?.previewEyebrow || "WHAT IT MAKES"}
                </p>

                {(() => {
                  const previewRaw = (activeDrop?.previewImageUrl || "").trim();
                  const thumbRaw = (activeDrop?.thumbnailUrl || "").trim();
                  const ytId = getYouTubeEmbedId(previewRaw);
                  const isMp4 = isDirectVideoUrl(previewRaw);
                  const isVideo = Boolean(ytId || isMp4);
                  const fallbackPoster = thumbRaw || (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : "");
                  const isPlayingYt = Boolean(ytId && !editable && (playingVideoDrop.value === matchedDropIndex.value || !thumbRaw));
                  const showCaption = Boolean(activeDrop?.previewCaption && !isPlayingYt && !isMp4);

                  return (
                    <div class={`sd-preview-frame ${isVideo ? "is-video" : ""}`}>
                      {ytId ? (
                        isPlayingYt ? (
                          <iframe
                            class="sd-preview-iframe"
                            src={`https://www.youtube.com/embed/${ytId}?${playingVideoDrop.value === matchedDropIndex.value ? "autoplay=1&" : ""}rel=0`}
                            title={activeDrop?.title || "YouTube preview"}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullscreen
                          />
                        ) : (
                          <>
                            <img
                              class="sd-preview-img"
                              src={fallbackPoster}
                              alt={activeDrop?.title || "Video preview"}
                              width={640}
                              height={360}
                              data-field={`drops.${matchedDropIndex.value}.previewImageUrl`}
                              data-element-type="image"
                            />
                            <button
                              type="button"
                              class="sd-preview-play-btn"
                              aria-label="Play video"
                              onClick$={() => {
                                if (!editable) {
                                  playingVideoDrop.value = matchedDropIndex.value;
                                }
                              }}
                            >
                              <span class="sd-preview-play-circle">
                                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                  <polygon points="6 3 20 12 6 21 6 3" />
                                </svg>
                              </span>
                            </button>
                          </>
                        )
                      ) : isMp4 ? (
                        <video
                          class="sd-preview-video"
                          src={previewRaw}
                          poster={thumbRaw || undefined}
                          controls={!editable}
                          playsInline
                          preload="metadata"
                          data-field={`drops.${matchedDropIndex.value}.previewImageUrl`}
                          data-element-type="image"
                        />
                      ) : (previewRaw || thumbRaw) ? (
                        <img
                          class="sd-preview-img"
                          src={previewRaw || thumbRaw}
                          alt={activeDrop?.title || "Skill preview"}
                          width={480}
                          height={600}
                          loading="lazy"
                          data-field={`drops.${matchedDropIndex.value}.previewImageUrl`}
                          data-element-type="image"
                          style={{ cursor: editable ? "pointer" : "default" }}
                        />
                      ) : (
                        <div
                          data-field={`drops.${matchedDropIndex.value}.previewImageUrl`}
                          data-element-type="image"
                          style={{
                            width: "100%",
                            height: "100%",
                            cursor: editable ? "pointer" : "default",
                            background:
                              "radial-gradient(circle at 52% 48%, rgba(234, 179, 8, 0.28) 0%, rgba(29, 78, 216, 0.45) 28%, rgba(12, 20, 48, 0.96) 66%, #060914 100%)",
                            position: "relative",
                          }}
                        >
                          <svg
                            viewBox="0 0 400 500"
                            width="400"
                            height="500"
                            style={{ width: "100%", height: "100%", display: "block" }}
                            aria-hidden="true"
                          >
                            <defs>
                              <radialGradient id="sd-map-glow" cx="54%" cy="51%" r="48%">
                                <stop offset="0%" stop-color="#1D4ED8" stop-opacity="0.55" />
                                <stop offset="55%" stop-color="#0F172A" stop-opacity="0.85" />
                                <stop offset="100%" stop-color="#060914" stop-opacity="1" />
                              </radialGradient>
                            </defs>
                            <rect width="400" height="500" fill="url(#sd-map-glow)" />
                            <path
                              d="M0,40 Q70,70 110,140 T185,220 L215,245 Q245,270 250,330 T290,460 L0,500 Z"
                              fill="#1B2118"
                              stroke="rgba(255,255,255,0.08)"
                              stroke-width="1"
                            />
                            <path
                              d="M235,235 Q300,210 380,260 L400,500 L270,500 Q245,380 230,275 Z"
                              fill="#1E251A"
                              stroke="rgba(255,255,255,0.08)"
                              stroke-width="1"
                            />
                            <path
                              d="M210,235 Q214,244 218,252"
                              stroke="#FACC15"
                              stroke-width="5"
                              stroke-linecap="round"
                              fill="none"
                            />
                            <circle cx="214" cy="243" r="14" fill="#FACC15" fill-opacity="0.22" />
                          </svg>
                        </div>
                      )}
                      {showCaption && (
                        <div
                          class="sd-preview-caption"
                          data-field={`drops.${matchedDropIndex.value}.previewCaption`}
                          contentEditable={editable ? "true" : undefined}
                          style={{ cursor: editable ? "text" : "default" }}
                        >
                          {activeDrop?.previewCaption}
                        </div>
                      )}
                    </div>
                  );
                })()}

                <h3
                  class="sd-drop-title"
                  data-field={`drops.${matchedDropIndex.value}.title`}
                  contentEditable={editable ? "true" : undefined}
                  style={{ cursor: editable ? "text" : "default" }}
                >
                  {activeDrop?.title || "The map explainer kit"}
                </h3>

                <p
                  class="sd-drop-desc"
                  data-field={`drops.${matchedDropIndex.value}.description`}
                  contentEditable={editable ? "true" : undefined}
                  style={{ cursor: editable ? "text" : "default" }}
                >
                  {renderFormattedText(activeDrop?.description || "")}
                </p>

                <div class="sd-unlocked-row">
                  <span class="sd-unlocked-pill">
                    <span class="sd-unlocked-dot" />
                    UNLOCKED
                  </span>
                  <button
                    type="button"
                    class="sd-reset-link"
                    onClick$={handleReset$}
                  >
                    Use another link
                  </button>
                </div>

                {/* Unlimited Downloads List */}
                {downloadsList.length > 0 && (
                  <div class="sd-download-stack">
                    {downloadsList.map((dl, dlIdx) => {
                      const isPrimary = dl.variant !== "secondary";
                      return (
                        <a
                          key={`sd-dl-${dlIdx}`}
                          class={`sd-dl-btn ${isPrimary ? "primary" : "secondary"}`}
                          href={!editable ? dl.url || "#" : "#"}
                          target={!editable && dl.url?.startsWith("http") ? "_blank" : undefined}
                          rel={!editable && dl.url?.startsWith("http") ? "noopener noreferrer" : undefined}
                          data-field={`drops.${matchedDropIndex.value}.downloads.${dlIdx}.url`}
                          data-element-type="link"
                          style={
                            isPrimary
                              ? { background: btnBg, color: btnText }
                              : undefined
                          }
                          onClick$={(e) => editable && e.preventDefault()}
                        >
                          <div class="sd-dl-text">
                            <span
                              class="sd-dl-title"
                              data-field={`drops.${matchedDropIndex.value}.downloads.${dlIdx}.title`}
                              contentEditable={editable ? "true" : undefined}
                            >
                              {dl.title}
                            </span>
                            {(dl.subtitle || editable) && (
                              <span
                                class="sd-dl-sub"
                                data-field={`drops.${matchedDropIndex.value}.downloads.${dlIdx}.subtitle`}
                                contentEditable={editable ? "true" : undefined}
                              >
                                {dl.subtitle}
                              </span>
                            )}
                          </div>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M12 5v14" />
                            <path d="m19 12-7 7-7-7" />
                          </svg>
                        </a>
                      );
                    })}
                  </div>
                )}

                {/* WHAT'S INSIDE */}
                {filesList.length > 0 && (
                  <div class="sd-inside-box">
                    <p
                      class="sd-inside-head"
                      data-field={`drops.${matchedDropIndex.value}.insideHeading`}
                      contentEditable={editable ? "true" : undefined}
                    >
                      {activeDrop?.insideHeading || "WHAT'S INSIDE"}
                    </p>
                    <div>
                      {filesList.map((file, fIdx) => {
                        const fileUrl = typeof file.url === "string" ? file.url.trim() : "";
                        const hasFileUrl = fileUrl.length > 0;
                        return (
                          <div class="sd-file-row" key={`sd-file-${fIdx}`}>
                            <div class="sd-file-meta">
                              <span
                                class="sd-file-name"
                                data-field={`drops.${matchedDropIndex.value}.files.${fIdx}.name`}
                                contentEditable={editable ? "true" : undefined}
                                style={{ cursor: editable ? "text" : "default" }}
                              >
                                {file.name}
                              </span>
                              {(file.description || editable) && (
                                <span
                                  class="sd-file-desc"
                                  data-field={`drops.${matchedDropIndex.value}.files.${fIdx}.description`}
                                  contentEditable={editable ? "true" : undefined}
                                  style={{ cursor: editable ? "text" : "default" }}
                                >
                                  {file.description}
                                </span>
                              )}
                            </div>
                            {hasFileUrl && (
                              <a
                                class="sd-file-dl"
                                href={!editable ? fileUrl : "#"}
                                target={!editable && fileUrl.startsWith("http") ? "_blank" : undefined}
                                rel={!editable && fileUrl.startsWith("http") ? "noopener noreferrer" : undefined}
                                aria-label={`Download ${file.name}`}
                                data-field={`drops.${matchedDropIndex.value}.files.${fIdx}.url`}
                                data-element-type="link"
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
                  <div class="sd-howto-wrap">
                    <p
                      class="sd-eyebrow"
                      data-field={`drops.${matchedDropIndex.value}.howToHeading`}
                      contentEditable={editable ? "true" : undefined}
                    >
                      {activeDrop?.howToHeading || "HOW TO USE IT"}
                    </p>
                    <ol class="sd-howto-list">
                      {howToSteps.map((stepText, sIdx) => (
                        <li class="sd-howto-item" key={`sd-step-${sIdx}`}>
                          <span class="sd-howto-num">{sIdx + 1}</span>
                          <span
                            data-field={`drops.${matchedDropIndex.value}.howToSteps.${sIdx}.text`}
                            contentEditable={editable ? "true" : undefined}
                            style={{ cursor: editable ? "text" : "default" }}
                          >
                            {stepText}
                          </span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {/* Install Prompt Box */}
                {activeDrop?.installPrompt && (
                  <div class="sd-prompt-box">
                    <div class="sd-prompt-header">
                      <span
                        class="sd-prompt-filename"
                        data-field={`drops.${matchedDropIndex.value}.promptFilename`}
                        contentEditable={editable ? "true" : undefined}
                      >
                        {activeDrop.promptFilename || "install-prompt.txt"}
                      </span>
                      <button
                        type="button"
                        class="sd-copy-btn"
                        style={{ background: btnBg, color: btnText }}
                        onClick$={handleCopyPrompt$}
                      >
                        {copiedPrompt.value
                          ? "Copied! ✓"
                          : activeDrop.copyPromptButtonText || "Copy install prompt"}
                      </button>
                    </div>
                    <pre
                      class="sd-prompt-body"
                      data-field={`drops.${matchedDropIndex.value}.installPrompt`}
                      contentEditable={editable ? "true" : undefined}
                      style={{ cursor: editable ? "text" : "default" }}
                    >
                      {activeDrop.installPrompt}
                    </pre>
                  </div>
                )}

                {/* Optional Packs */}
                {optionalPacks.length > 0 && (
                  <div class="sd-packs-wrap">
                    <p
                      class="sd-packs-heading"
                      data-field={`drops.${matchedDropIndex.value}.optionalPacksHeading`}
                      contentEditable={editable ? "true" : undefined}
                      style={{ cursor: editable ? "text" : "default" }}
                    >
                      {activeDrop?.optionalPacksHeading || "Optional packs"}
                    </p>
                    <div class="sd-packs-box">
                      {optionalPacks.map((pack, pIdx) => {
                        const packUrl = typeof pack.url === "string" ? pack.url.trim() : "";
                        const hasPackUrl = packUrl.length > 0;
                        const content = (
                          <>
                            <div class="sd-pack-meta">
                              <span
                                class="sd-pack-title"
                                data-field={`drops.${matchedDropIndex.value}.optionalPacks.${pIdx}.title`}
                                contentEditable={editable ? "true" : undefined}
                                style={{ cursor: editable ? "text" : "default" }}
                              >
                                {pack.title || `Pack ${pIdx + 1}`}
                              </span>
                              {(pack.subtitle || editable) && (
                                <span
                                  class="sd-pack-sub"
                                  data-field={`drops.${matchedDropIndex.value}.optionalPacks.${pIdx}.subtitle`}
                                  contentEditable={editable ? "true" : undefined}
                                  style={{ cursor: editable ? "text" : "default" }}
                                >
                                  {pack.subtitle}
                                </span>
                              )}
                            </div>
                            {hasPackUrl && (
                              <span class="sd-pack-icon" aria-hidden="true">
                                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                  <polyline points="7 10 12 15 17 10" />
                                  <line x1="12" y1="15" x2="12" y2="3" />
                                </svg>
                              </span>
                            )}
                          </>
                        );
                        return hasPackUrl ? (
                          <a
                            key={`sd-pack-${pIdx}`}
                            class="sd-pack-row"
                            href={!editable ? packUrl : "#"}
                            target={!editable && packUrl.startsWith("http") ? "_blank" : undefined}
                            rel={!editable && packUrl.startsWith("http") ? "noopener noreferrer" : undefined}
                            data-field={`drops.${matchedDropIndex.value}.optionalPacks.${pIdx}.url`}
                            data-element-type="link"
                            onClick$={(e) => editable && e.preventDefault()}
                          >
                            {content}
                          </a>
                        ) : (
                          <div key={`sd-pack-${pIdx}`} class="sd-pack-row" style={{ cursor: "default" }}>
                            {content}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div class="sd-bottom-reset-row">
                  <button
                    type="button"
                    class="sd-reset-link"
                    onClick$={handleReset$}
                  >
                    Use another post link
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Micro-Note */}
          {activeStep.value !== 3 && (d.footerNote || editable) && (
            <p
              class="sd-footer-note"
              data-field="footerNote"
              contentEditable={editable ? "true" : undefined}
              style={{ cursor: editable ? "text" : "default" }}
            >
              {d.footerNote ||
                `Works for any ${displayHandle} X post or Article drop.`}
            </p>
          )}

          {/* Built in BusinessKit Attribution Badge */}
          {d.showBuiltInBadge !== "no" && (
            <div class="sd-built-wrap">
              <a
                href={`https://businesskit.io/?ref=skill-drop-badge&utm_source=${encodeURIComponent(cleanHandle)}`}
                class="sd-built-badge"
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
      </section>
    );
  }
);

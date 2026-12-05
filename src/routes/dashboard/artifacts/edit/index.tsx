// src/routes/dashboard/artifacts/edit/index.tsx
//
// Artifacts Editor route (SSG query param: /dashboard/artifacts/edit/?id=<id>).
// Supports Report (section-by-section), Slides (1920x1080), Carousel (horizontal multi-card filmstrip),
// and Video (@hyperframes/player + Timeline + Desktop Render/Studio).
// Every slide / carousel card / report section supports inline comments/notes (`data-comment`)
// plus one-click "Improve with AI" targeting that specific slide/section or All Slides.

import {
  component$,
  useContext,
  useSignal,
  useComputed$,
  useVisibleTask$,
  useStylesScoped$,
  untrack,
  noSerialize,
  type NoSerialize,
  $,
} from "@builder.io/qwik";
import { useLocation, useNavigate, type DocumentHead } from "@builder.io/qwik-city";
import { AppContext } from "~/lib/app-context";
import {
  LuArrowLeft,
  LuUndo2,
  LuRedo2,
  LuHistory,
  LuSave,
  LuPlay,
  LuShare2,
  LuDownload,
  LuCode,
  LuMessageSquare,
  LuPalette,
  LuShieldCheck,
  LuRotateCcw,
  LuAlertTriangle,
  LuPlus,
  LuMessageSquarePlus,
  LuSparkles,
  LuSend,
  LuMinus,
  LuPanelLeft,
  LuPanelRight,
  LuLayoutGrid,
  LuChevronDown,
  LuCheck,
  LuLoader,
  LuFileText,
  LuExternalLink,
  LuImage,
  LuVideo,
  LuMusic,
  LuUpload,
  LuTrash2,
} from "@qwikest/icons/lucide";
import { invoke } from "@tauri-apps/api/core";
import { getArtifactPlatformIconSvg } from "~/lib/artifacts/social-icons";
import {
  getArtifact,
  updateArtifact,
  revertArtifact,
  openArtifactInStudio,
  pullArtifactFromStudio,
} from "~/lib/ipc";
import {
  buildSandboxedSrcdoc,
  buildIsolationProbeSrcdoc,
  generatePreviewNonce,
  parseValidBridgeMessage,
} from "~/lib/artifacts/sandbox";
import { buildBridgeScript } from "~/lib/artifacts/bridge";
import {
  openArtifactComposition,
  collectCommentsFromComposition,
  extractCssVariablesFromHtml,
  replaceCssVariableInHtml,
  extractSectionsOrSlidesFromComposition,
  findNotesHfIdForSlide,
  parseArtifactMetadata,
  serializeArtifactMetadata,
  buildSlideThumbnailSrcdocs,
  CAROUSEL_ASPECT_RATIOS,
  CAROUSEL_THEMES,
  type Composition,
  type ArtifactCommentEntry,
  type CssVarEntry,
  type SlideInfo,
} from "~/lib/artifacts/sdk-client";
import { ArtifactAgentChat } from "~/components/artifacts/ArtifactAgentChat";
import { SlideOver } from "~/components/SlideOver";
import {
  ArtifactDesignPanel,
  type SelectedElementState,
} from "~/components/artifacts/ArtifactDesignPanel";
import { ArtifactCaptionPanel } from "~/components/artifacts/ArtifactCaptionPanel";
import { ArtifactShareModal } from "~/components/artifacts/ArtifactShareModal";
import { ArtifactPresentModal } from "~/components/artifacts/ArtifactPresentModal";
import { ArtifactExportModal } from "~/components/artifacts/ArtifactExportModal";
import { ArtifactSocialPostModal } from "~/components/artifacts/ArtifactSocialPostModal";
import { ArtifactVideoPlayer } from "~/components/artifacts/ArtifactVideoPlayer";
import {
  ArtifactVideoTimeline,
  type TimelineClip,
} from "~/components/artifacts/ArtifactVideoTimeline";
import { MediaPickerModal, type MediaItem } from "~/components/media/MediaPickerModal";
import { MediaModal } from "~/components/media/MediaModal";
import type { ArtifactMetadata, ArtifactRecord } from "~/lib/types";

function resolveElementDuration(el: any): number {
  if (typeof el.duration === "number" && Number.isFinite(el.duration) && el.duration > 0) {
    return el.duration;
  }
  const durAttr = parseFloat(el.attributes?.["data-duration"] || "");
  if (Number.isFinite(durAttr) && durAttr > 0) {
    return durAttr;
  }
  const startAttr = parseFloat(el.attributes?.["data-start"] || "");
  const endAttr = parseFloat(el.attributes?.["data-end"] || "");
  if (Number.isFinite(startAttr) && Number.isFinite(endAttr) && endAttr > startAttr) {
    return Math.round((endAttr - startAttr) * 100) / 100;
  }
  return 2;
}

function buildSelectedStateFromElement(el: any): SelectedElementState {
  const inline = el.inlineStyles || {};
  const attrs = el.attributes || {};
  return {
    hfId: el.scopedId || el.id,
    tag: String(el.tag || "div").toLowerCase(),
    elementId: attrs.id || "",
    className: (el.classNames || []).join(" "),
    sectionTitle: attrs["data-section-title"] || "",
    isTextEditable: !["img", "video", "audio", "svg", "hr", "table"].includes(
      String(el.tag || "").toLowerCase(),
    ),
    text: el.text || "",
    comment: attrs["data-comment"] || "",
    src: attrs.src || "",
    alt: attrs.alt || "",
    href: attrs.href || "",
    timing: {
      start: el.start ?? 0,
      duration: resolveElementDuration(el),
      trackIndex: el.trackIndex ?? 0,
    },
    styles: {
      fontSize: inline.fontSize || "",
      color: inline.color || "",
      backgroundColor: inline.backgroundColor || "",
      textAlign: inline.textAlign || "",
      fontWeight: inline.fontWeight || "",
      fontStyle: inline.fontStyle || "",
      textDecoration: inline.textDecoration || "",
      lineHeight: inline.lineHeight || "",
      letterSpacing: inline.letterSpacing || "",
      width: inline.width || "",
      height: inline.height || "",
      padding: inline.padding || "",
      paddingTop: inline.paddingTop || "",
      paddingRight: inline.paddingRight || "",
      paddingBottom: inline.paddingBottom || "",
      paddingLeft: inline.paddingLeft || "",
      margin: inline.margin || "",
      marginTop: inline.marginTop || "",
      marginRight: inline.marginRight || "",
      marginBottom: inline.marginBottom || "",
      marginLeft: inline.marginLeft || "",
      position: inline.position || "",
      left: inline.left || "",
      top: inline.top || "",
      borderRadius: inline.borderRadius || "",
      borderColor: inline.borderColor || "",
      borderWidth: inline.borderWidth || "",
      opacity: inline.opacity || "1",
    },
  };
}

const STYLES = `
  .ed-shell {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    padding: 1rem;
    gap: 0.75rem;
    box-sizing: border-box;
    overflow: hidden;
    background: var(--surface-1);
  }
  .ed-main-col {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
    min-height: 0;
    gap: 0.75rem;
  }
  .ed-header {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 0.75rem;
    padding: 0.5rem 0.85rem;
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    background: var(--surface-2);
    flex-shrink: 0;
  }
  .ed-header-left {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    min-width: 0;
  }
  .ed-header-top-row {
    display: contents;
  }
  .ed-header-center {
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .ed-header-right {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.4rem;
    flex-wrap: wrap;
  }
  .ed-btn.ed-mobile-side-btn {
    display: none;
  }
  .ed-save-inline {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    font-size: 0.74rem;
    font-weight: 500;
    color: var(--text-secondary);
    white-space: nowrap;
    margin-left: 0.25rem;
  }
  @keyframes edSpin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  .ed-spin {
    animation: edSpin 0.9s linear infinite;
  }
  .ed-name-input {
    height: 1.9rem;
    padding: 0 0.5rem;
    border-radius: 0.4rem;
    border: 1px solid transparent;
    background: transparent;
    color: var(--text-primary);
    font-size: 0.875rem;
    font-weight: 700;
    min-width: 160px;
  }
  .ed-name-input:focus {
    background: var(--surface-1);
    border-color: var(--border);
    outline: none;
  }
  .ed-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    height: 1.9rem;
    padding: 0 0.58rem;
    border-radius: 0.45rem;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-primary);
    font-size: 0.74rem;
    font-weight: 600;
    cursor: pointer;
  }
  .ed-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .ed-btn-primary {
    background: var(--button-primary-bg, #6366f1);
    border-color: var(--button-primary-bg, #6366f1);
    color: var(--button-primary-text, #fff);
  }
  .ed-btn.is-active {
    background: rgba(245, 158, 11, 0.16);
    border-color: #f59e0b;
    color: #f59e0b;
  }
  .ed-mode-switch {
    display: inline-flex;
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    padding: 2px;
    gap: 2px;
  }
  .ed-mode-pill {
    height: 1.65rem;
    padding: 0 0.7rem;
    border-radius: 0.38rem;
    border: none;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.73rem;
    font-weight: 600;
    cursor: pointer;
  }
  .ed-mode-pill.is-active {
    background: var(--button-primary-bg, #6366f1);
    color: var(--button-primary-text, #fff);
  }
  .ed-body {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 340px;
    gap: 0.75rem;
  }
  .ed-body.has-rail {
    grid-template-columns: 255px minmax(0, 1fr) 340px;
  }
  .ed-center-col {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    min-width: 0;
    min-height: 0;
  }
  .ed-rail {
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    background: var(--surface-2);
    overflow-y: auto;
    padding: 0.65rem;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }
  .ed-rail-title {
    font-size: 0.6875rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-secondary);
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.2rem;
    gap: 0.35rem;
  }
  .ed-rail-card {
    border-radius: 0.5rem;
    border: 1px solid transparent;
    background: transparent;
    display: flex;
    flex-direction: column;
    transition: background 0.12s ease, border-color 0.12s ease;
  }
  .ed-rail-card.is-active {
    background: var(--surface-3);
    border-color: var(--border);
  }
  .ed-rail-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.35rem;
    padding: 0.35rem 0.45rem;
  }
  .ed-rail-item {
    flex: 1;
    min-width: 0;
    text-align: left;
    border: none;
    background: transparent;
    color: var(--text-primary);
    font-size: 0.75rem;
    cursor: pointer;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    padding: 0.15rem 0.2rem;
    font-weight: 500;
  }
  .ed-rail-card.is-active .ed-rail-item {
    font-weight: 700;
  }
  .ed-rail-tabs {
    display: flex;
    gap: 0.25rem;
    background: var(--surface-1);
    padding: 0.2rem;
    border-radius: 0.45rem;
    border: 1px solid var(--border);
  }
  .ed-rail-tab {
    flex: 1;
    height: 1.6rem;
    border: none;
    border-radius: 0.35rem;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.72rem;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
  }
  .ed-rail-tab.is-active {
    background: var(--surface-3);
    color: var(--text-primary);
  }
  .ed-asset-subtabs {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.25rem;
  }
  .ed-asset-grid {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    min-height: 0;
  }
  .ed-asset-card {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.35rem;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: var(--surface-1);
    cursor: pointer;
    text-align: left;
    color: var(--text-primary);
    width: 100%;
    transition: border-color 0.14s ease;
  }
  .ed-asset-card:hover {
    border-color: var(--accent, #6366f1);
  }
  .ed-asset-thumb {
    width: 40px;
    height: 40px;
    border-radius: 0.35rem;
    background: var(--surface-3);
    object-fit: cover;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--text-secondary);
  }
  .ed-rail-note-btn {
    width: 1.45rem;
    height: 1.45rem;
    border-radius: 0.35rem;
    border: 1px solid transparent;
    background: transparent;
    color: var(--text-secondary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
  }
  .ed-rail-note-btn.has-note {
    color: #f59e0b;
    background: rgba(245, 158, 11, 0.14);
    border-color: rgba(245, 158, 11, 0.35);
  }
  .ed-rail-note-box {
    padding: 0 0.45rem 0.45rem;
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }
  .ed-canvas-wrap {
    position: relative;
    flex: 1;
    border: none;
    border-radius: 0;
    background: transparent;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }
  .ed-stage-area {
    position: relative;
    flex: 1;
    min-height: 0;
    width: 100%;
    overflow: hidden;
    background: transparent;
  }
  .ed-iframe {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: none;
    background: transparent;
    display: block;
  }
  .ed-canvas-controls {
    position: absolute;
    left: 0.75rem;
    right: 0.75rem;
    bottom: 0.85rem;
    z-index: 20;
    pointer-events: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    background: transparent;
    border: none;
  }
  .ed-canvas-controls > * {
    pointer-events: auto;
  }
  .ed-floating-bar {
    position: relative;
    flex: 1;
    max-width: 600px;
    height: 3rem;
    box-sizing: border-box;
    margin: 0 auto;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 0 0.4rem 0 0.45rem;
    display: flex;
    align-items: center;
    gap: 0.45rem;
  }
  .ed-zoom-pill {
    flex-shrink: 0;
    height: 2.35rem;
    box-sizing: border-box;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 0 0.35rem;
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    font-size: 0.72rem;
    color: var(--text-primary);
  }
  .ed-zoom-btn {
    width: 1.65rem;
    height: 1.65rem;
    border-radius: 0.45rem;
    border: none;
    background: transparent;
    color: var(--text-primary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    padding: 0;
  }
  .ed-zoom-btn:hover {
    background: var(--surface-3);
  }
  .ed-grid-btn {
    flex-shrink: 0;
    height: 2.35rem;
    box-sizing: border-box;
    padding: 0 0.75rem;
    border-radius: 0.75rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.75rem;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    gap: 0.38rem;
    cursor: pointer;
  }
  .ed-grid-btn:hover {
    background: var(--surface-3);
  }
  .ed-grid-btn.is-active {
    background: var(--button-primary-bg, #6366f1);
    border-color: var(--button-primary-bg, #6366f1);
    color: var(--button-primary-text, #fff);
  }
  .ed-scope-wrap {
    position: relative;
    flex-shrink: 0;
  }
  .ed-scope-menu {
    position: absolute;
    left: 0;
    bottom: calc(100% + 8px);
    min-width: 175px;
    max-height: 260px;
    overflow-y: auto;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    padding: 0.3rem;
    display: flex;
    flex-direction: column;
    gap: 2px;
    box-shadow: 0 12px 28px rgba(0, 0, 0, 0.28);
    z-index: 40;
  }
  .ed-scope-item {
    border: none;
    background: transparent;
    color: var(--text-primary);
    text-align: left;
    padding: 0.4rem 0.55rem;
    border-radius: 0.45rem;
    font-size: 0.74rem;
    font-weight: 500;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }
  .ed-scope-item:hover, .ed-scope-item.is-active {
    background: var(--surface-3);
  }
  .ed-canvas-grid {
    position: absolute;
    inset: 0;
    overflow-y: auto;
    padding: 0.75rem;
    display: grid;
    grid-template-columns: repeat(auto-fill, 220px);
    justify-content: center;
    align-content: start;
    gap: 0.85rem;
    background: transparent;
  }
  .ed-thumbs,
  .ed-thumb-strip {
    flex-shrink: 0;
    display: flex;
    flex-direction: row;
    flex-wrap: nowrap;
    align-items: center;
    justify-content: flex-start;
    gap: 0.5rem;
    padding: 0.55rem 0.85rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    overflow-x: auto;
    width: fit-content;
    max-width: 100%;
    margin: 0 auto;
    box-sizing: border-box;
  }
  .ed-thumb-card {
    flex: 0 0 auto;
    padding: 0;
    border-radius: 0.45rem;
    border: 2px solid var(--border);
    background: var(--surface-1);
    color: var(--text-primary);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    position: relative;
    overflow: hidden;
    transition: border-color 0.12s ease, transform 0.12s ease;
  }
  .ed-thumb-card:hover {
    transform: translateY(-1px);
  }
  .ed-thumb-card.is-active {
    border-color: #6366f1;
    box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.25);
  }
  .ed-thumb-idx {
    position: absolute;
    left: 3px;
    top: 3px;
    z-index: 3;
    min-width: 15px;
    height: 15px;
    padding: 0 3px;
    border-radius: 4px;
    background: rgba(15, 23, 42, 0.85);
    color: #fff;
    font-size: 9px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
  }
  .ed-side {
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    overflow: hidden;
    background: var(--surface-2);
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .ed-tabs {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    border-bottom: 1px solid var(--border);
    background: var(--surface-2);
  }
  .ed-tabs.is-carousel {
    grid-template-columns: repeat(4, 1fr);
  }
  .ed-tab {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.3rem;
    height: 2.8rem;
    border: none;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.74rem;
    font-weight: 600;
    cursor: pointer;
    border-bottom: 2px solid transparent;
  }
  .ed-tab.is-active {
    color: var(--text-primary);
    border-bottom-color: var(--accent, #6366f1);
    background: var(--surface-2);
  }
  .ed-code-wrap {
    flex: 1;
    display: flex;
    flex-direction: column;
    padding: 0.65rem;
    gap: 0.5rem;
    min-height: 0;
    background: var(--surface-2);
  }
  .ed-code-area {
    flex: 1;
    width: 100%;
    resize: none;
    padding: 0.6rem;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-primary);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.75rem;
    line-height: 1.45;
    box-sizing: border-box;
    outline: none;
  }
  .ed-shell.is-compact .ed-header {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 0;
    padding: 0;
    overflow: hidden;
  }
  .ed-shell.is-compact .ed-header-top-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.45rem;
    padding: 0.45rem 0.6rem;
    min-width: 0;
  }
  .ed-shell.is-compact .ed-header-left {
    flex: 1;
    min-width: 0;
  }
  .ed-shell.is-compact .ed-name-input {
    min-width: 0;
    flex: 1;
    width: auto;
    font-size: 0.8rem;
  }
  .ed-rail.ed-rail-drawer {
    width: 100%;
    height: 100%;
    border: none;
    border-radius: 0;
    box-sizing: border-box;
  }
  .ed-shell.is-compact .ed-body > .ed-rail {
    display: none !important;
  }
  .ed-shell.is-compact .ed-header-center {
    flex-shrink: 0;
    justify-content: center;
  }
  .ed-shell.is-compact .ed-header-right {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 0.35rem;
    width: 100%;
    box-sizing: border-box;
    padding: 0.4rem 0.6rem;
    border-top: 1px solid var(--border);
    overflow-x: auto;
    flex-wrap: nowrap;
    scrollbar-width: none;
  }
  .ed-shell.is-compact .ed-header-right > * {
    flex-shrink: 0;
  }
  .ed-shell.is-compact .ed-header-right::-webkit-scrollbar {
    display: none;
  }
  .ed-shell.is-compact .ed-btn.ed-mobile-side-btn {
    display: inline-flex;
    flex-shrink: 0;
  }
  .ed-shell.is-compact .ed-body,
  .ed-shell.is-compact .ed-body.has-rail {
    grid-template-columns: 1fr;
    grid-template-rows: minmax(0, 1fr);
  }
  .ed-shell.is-compact .ed-body .ed-side {
    display: none;
  }
  .ed-shell.is-compact.is-desktop-inline {
    flex-direction: row;
    align-items: stretch;
  }
  .ed-shell.is-compact.is-desktop-inline .ed-main-col {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
    min-height: 0;
    gap: 0.75rem;
  }
  .ed-shell.is-compact.is-desktop-inline .ed-side.is-top-to-bottom {
    display: flex;
    width: 340px;
    flex-shrink: 0;
    height: 100%;
    min-height: 0;
  }
  .ed-shell.is-compact .ed-canvas-controls {
    flex-wrap: wrap;
    gap: 0.4rem;
  }
  .ed-shell.is-compact .ed-floating-bar {
    order: 3;
    width: 100%;
    flex: 1 0 100%;
  }
  @media (max-width: 1024px) {
    .ed-header {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 0;
      padding: 0;
      overflow: hidden;
    }
    .ed-header-top-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.45rem;
      padding: 0.45rem 0.6rem;
      min-width: 0;
    }
    .ed-header-left {
      flex: 1;
      min-width: 0;
    }
    .ed-name-input {
      min-width: 0;
      flex: 1;
      width: auto;
      font-size: 0.8rem;
    }
    .ed-body > .ed-rail {
      display: none !important;
    }
    .ed-header-center {
      flex-shrink: 0;
      justify-content: center;
    }
    .ed-header-right {
      display: flex;
      align-items: center;
      justify-content: flex-start;
      gap: 0.35rem;
      width: 100%;
      box-sizing: border-box;
      padding: 0.4rem 0.6rem;
      border-top: 1px solid var(--border);
      overflow-x: auto;
      flex-wrap: nowrap;
      scrollbar-width: none;
    }
    .ed-header-right > * {
      flex-shrink: 0;
    }
    .ed-header-right::-webkit-scrollbar {
      display: none;
    }
    .ed-btn.ed-mobile-side-btn {
      display: inline-flex;
      flex-shrink: 0;
    }
    .ed-body, .ed-body.has-rail {
      grid-template-columns: 1fr;
      grid-template-rows: minmax(0, 1fr);
    }
    .ed-side {
      display: none;
    }
    .ed-canvas-controls {
      flex-wrap: wrap;
      gap: 0.4rem;
    }
    .ed-floating-bar {
      order: 3;
      width: 100%;
      flex: 1 0 100%;
    }
  }
  @media (max-width: 768px) {
    .ed-shell {
      padding: 0.75rem;
      gap: 0.5rem;
    }
    .ed-main-col {
      gap: 0.5rem;
    }
  }
`;

export default component$(() => {
  useStylesScoped$(STYLES);
  const loc = useLocation();
  const nav = useNavigate();
  const appCtx = useContext(AppContext, null as any);
  const shellRef = useSignal<HTMLDivElement>();

  const artifact = useSignal<ArtifactRecord | null>(null);
  const loading = useSignal(true);
  const loadError = useSignal<string | null>(null);
  const saveStatus = useSignal<string | null>(null);

  const editName = useSignal("");
  const renderedHtml = useSignal("");
  const codeDraft = useSignal("");
  const metadataObj = useSignal<ArtifactMetadata>({});
  const rightTab = useSignal<"chat" | "design" | "caption" | "code">("chat");
  const designMode = useSignal<"design" | "caption">("design");
  const currentSlideIndex = useSignal(0);
  const carouselZoom = useSignal(0.35);
  const selectedEl = useSignal<SelectedElementState | null>(null);
  const commentMode = useSignal(false);
  const expandedNoteHfId = useSignal<string | null>(null);
  const showLeftRail = useSignal(false);
  const showRightSide = useSignal(false);
  const isCompactViewport = useSignal(false);
  const isMobileDrawer = useSignal(false);
  const scopeMenuOpen = useSignal(false);
  const showAllSlides = useSignal(false);
  const floatingPrompt = useSignal("");
  const floatingScope = useSignal<"all" | "current">("current");
  const canvasBg = useSignal("#2C2C2C");

  const compRef = useSignal<NoSerialize<Composition>>(undefined);
  const canUndo = useSignal(false);
  const canRedo = useSignal(false);
  const slidesList = useSignal<SlideInfo[]>([]);
  const commentsList = useSignal<ArtifactCommentEntry[]>([]);
  const cssVars = useSignal<CssVarEntry[]>([]);
  const timelineClips = useSignal<TimelineClip[]>([]);
  const totalDuration = useSignal(2);
  const currentTime = useSignal(0);
  const isPlaying = useSignal(false);
  const seekTime = useSignal<number | null>(null);
  const seekNonce = useSignal(0);
  const timelineExpanded = useSignal(false);
  const timelineZoom = useSignal(1);

  const showShare = useSignal(false);
  const showPresent = useSignal(false);
  const showExport = useSignal(false);
  const showSocialPost = useSignal(false);
  const ratioMenuOpen = useSignal(false);
  const studioOpening = useSignal(false);
  const studioPulling = useSignal(false);
  const studioActive = useSignal(false);
  const mediaPickerOpen = useSignal(false);
  const mediaPickerKind = useSignal<"image" | "video" | "audio">("image");
  const mediaPickerTargetHfId = useSignal<string | null>(null);
  const leftRailTab = useSignal<"layers" | "assets">("layers");
  const leftAssetTab = useSignal<"image" | "video" | "audio">("image");
  const leftAssets = useSignal<MediaItem[]>([]);
  const leftAssetsLoading = useSignal(false);
  const showRailUpload = useSignal(false);

  const queuedChatPrompt = useSignal<string | null>(null);
  const queuedChatNonce = useSignal(0);

  const iframeRef = useSignal<HTMLIFrameElement>();
  const probeIframeRef = useSignal<HTMLIFrameElement>();
  const isolationStatus = useSignal<string | null>(null);
  const runProbe = useSignal(false);
  const probeNonce = useSignal(generatePreviewNonce());

  const autosaveTimer = useSignal<NoSerialize<ReturnType<typeof setTimeout>>>(undefined);
  const saveClearTimer = useSignal<NoSerialize<ReturnType<typeof setTimeout>>>(undefined);
  const scrollMemRef = useSignal<NoSerialize<{ x: number; y: number }>>(noSerialize({ x: 0, y: 0 }));
  const historyRef = useSignal<
    NoSerialize<{
      past: Array<{
        id: number;
        label: string;
        html: string;
        metadata: ArtifactMetadata;
        selectedHfId: string | null;
        slideIndex: number;
        ts: number;
      }>;
      future: Array<{
        id: number;
        label: string;
        html: string;
        metadata: ArtifactMetadata;
        selectedHfId: string | null;
        slideIndex: number;
        ts: number;
      }>;
      nextId: number;
      lastKeyTs: number;
    }>
  >(noSerialize({ past: [], future: [], nextId: 1, lastKeyTs: 0 }));
  const historyList = useSignal<Array<{ id: number; label: string; ts: number }>>([]);
  const showHistoryMenu = useSignal(false);
  const artifactId = loc.url.searchParams.get("id") || "";

  const syncHistorySignals = $(() => {
    const h = historyRef.value;
    if (!h) return;
    canUndo.value = h.past.length > 0;
    canRedo.value = h.future.length > 0;
    historyList.value = [...h.past]
      .reverse()
      .slice(0, 20)
      .map((s) => ({ id: s.id, label: s.label, ts: s.ts }));
  });

  const pushHistoryVersion = $((label: string) => {
    const h = historyRef.value;
    const art = artifact.value;
    const curHtml = renderedHtml.value || art?.html || "";
    if (!h || !curHtml) return;
    const top = h.past[h.past.length - 1];
    // Skip duplicate identical consecutive snapshots
    if (
      top &&
      top.html === curHtml &&
      JSON.stringify(top.metadata) === JSON.stringify(metadataObj.value)
    ) {
      return;
    }
    h.past.push({
      id: h.nextId++,
      label,
      html: curHtml,
      metadata: { ...metadataObj.value },
      selectedHfId: selectedEl.value?.hfId || null,
      slideIndex: currentSlideIndex.value,
      ts: Date.now(),
    });
    if (h.past.length > 60) h.past.shift();
    h.future = [];
    syncHistorySignals();
  });

  const refreshMetadataFromComposition = $(
    (comp: Composition, html: string, artType: ArtifactRecord["type"]) => {
      const h = historyRef.value;
      canUndo.value = (h?.past.length || 0) > 0 || comp.canUndo();
      canRedo.value = (h?.future.length || 0) > 0 || comp.canRedo();
      commentsList.value = collectCommentsFromComposition(comp);
      cssVars.value = extractCssVariablesFromHtml(html);
      slidesList.value = extractSectionsOrSlidesFromComposition(comp, artType);

      const els = comp.getElements();
      const clips: TimelineClip[] = [];
      for (const el of els) {
        if (el.attributes["data-composition-id"]) continue;
        if (el.start !== null || el.duration !== null || el.attributes["data-duration"] || el.classNames.includes("clip")) {
          const cleanClass = (el.classNames || []).filter((c) => c !== "clip").join(" ");
          const friendly = (el.text || el.attributes["data-section-title"] || cleanClass || el.tag).trim();
          clips.push({
            hfId: el.scopedId || el.id,
            label: friendly.slice(0, 26),
            tag: el.tag,
            start: el.start ?? 0,
            duration: resolveElementDuration(el),
            trackIndex: el.trackIndex ?? 0,
            hidden:
              el.attributes["data-track-hidden"] === "1" || el.inlineStyles.display === "none",
          });
        }
      }
      timelineClips.value = clips;
      const rootComp = els.find((el) => Boolean(el.attributes["data-composition-id"]));
      const rootDur = rootComp?.attributes["data-duration"]
        ? parseFloat(rootComp.attributes["data-duration"])
        : 0;
      totalDuration.value =
        Number.isFinite(rootDur) && rootDur > 0
          ? rootDur
          : Math.max(2, ...clips.map((c) => c.start + c.duration));
    },
  );

  const initComposition = $(async (html: string, artType?: ArtifactRecord["type"]) => {
    const activeType = artType || artifact.value?.type || "report";
    try {
      const comp = await openArtifactComposition(html);
      compRef.value = noSerialize(comp);
      const stamped = comp.serialize();
      renderedHtml.value = stamped;
      codeDraft.value = stamped;
      await refreshMetadataFromComposition(comp, stamped, activeType);
    } catch (e: any) {
      console.error("[artifacts] openComposition failed:", e);
      renderedHtml.value = html;
      codeDraft.value = html;
    }
  });

  const loadFromDb = $(async (id: string) => {
    if (!id) {
      loadError.value = "Missing artifact id (?id=...).";
      loading.value = false;
      return;
    }
    try {
      const row = await getArtifact(id);
      if (!row) {
        loadError.value = "Artifact not found.";
      } else {
        artifact.value = row;
        editName.value = row.name;
        metadataObj.value = parseArtifactMetadata(row.metadata);
        carouselZoom.value = row.type === "carousel" ? 0.35 : 1;
        loadError.value = null;
        await initComposition(row.html, row.type);
      }
    } catch (e: any) {
      loadError.value = e?.message || String(e);
    } finally {
      loading.value = false;
    }
  });

  const scheduleAutosave = $(
    async (nextHtml: string, nextName?: string, nextMeta?: ArtifactMetadata) => {
      const prevTimer = autosaveTimer.value as ReturnType<typeof setTimeout> | undefined;
      if (prevTimer) clearTimeout(prevTimer);

      const timer = setTimeout(async () => {
        const art = artifact.value;
        if (!art) return;
        const resolvedName = nextName ?? editName.value;
        const resolvedMeta = serializeArtifactMetadata(nextMeta ?? metadataObj.value);
        if (nextHtml === art.html && resolvedName === art.name && resolvedMeta === art.metadata) {
          return;
        }
        saveStatus.value = "saving";
        try {
          const res = await updateArtifact(art.id, art.rev, {
            name: resolvedName,
            html: nextHtml,
            metadata: resolvedMeta,
          });
          artifact.value = res.artifact;
          if (res.conflict) {
            metadataObj.value = parseArtifactMetadata(res.artifact.metadata);
            await initComposition(res.artifact.html, res.artifact.type);
          }
          saveStatus.value = "saved";
          const prevClr = saveClearTimer.value as ReturnType<typeof setTimeout> | undefined;
          if (prevClr) clearTimeout(prevClr);
          saveClearTimer.value = noSerialize(
            setTimeout(() => {
              if (saveStatus.value === "saved") saveStatus.value = null;
            }, 1800),
          );
        } catch (e: any) {
          saveStatus.value = e?.message || String(e);
        }
      }, 800);

      autosaveTimer.value = noSerialize(timer);
    },
  );

  const selectClipByHfId = $((hfId: string | null) => {
    const playerIframe = (document.querySelector("hyperframes-player") as any)?.iframeElement as
      | HTMLIFrameElement
      | undefined;
    const targetWin = playerIframe?.contentWindow || iframeRef.value?.contentWindow;
    targetWin?.postMessage(
      { channel: "bk-artifact-host", op: "selectHfId", hfId: hfId || "" },
      "*",
    );
    if (!hfId) {
      selectedEl.value = null;
      return;
    }
    const comp = compRef.value as Composition | undefined;
    const el = comp?.getElement(hfId);
    if (el) {
      selectedEl.value = buildSelectedStateFromElement(el);
      return;
    }
    const c = timelineClips.value.find((item) => item.hfId === hfId);
    if (c) {
      selectedEl.value = {
        hfId: c.hfId,
        tag: c.tag,
        text: c.label,
        comment: "",
        src: "",
        href: "",
        timing: { start: c.start, duration: c.duration, trackIndex: c.trackIndex },
        styles: { fontSize: "", color: "", backgroundColor: "", textAlign: "", fontWeight: "" },
      };
    }
  });

  const syncAfterSdkOp = $(async () => {
    const comp = compRef.value as Composition | undefined;
    const art = artifact.value;
    if (!comp || !art) return;
    const nextHtml = comp.serialize();
    renderedHtml.value = nextHtml;
    codeDraft.value = nextHtml;
    await refreshMetadataFromComposition(comp, nextHtml, art.type);
    if (selectedEl.value?.hfId) {
      const updatedEl = comp.getElement(selectedEl.value.hfId);
      if (updatedEl) {
        selectedEl.value = buildSelectedStateFromElement(updatedEl);
      }
    }
    await scheduleAutosave(nextHtml);
  });

  const dispatchSdkOp = $(async (op: any) => {
    const comp = compRef.value as Composition | undefined;
    if (!comp) return;
    try {
      const lbl =
        op?.type === "setText"
          ? "Edit text"
          : op?.type === "setStyle"
            ? op?.styles?.width || op?.styles?.height
              ? "Resize / position"
              : "Update style"
            : op?.type === "setAttribute"
              ? `Update ${op.name || "attribute"}`
              : op?.type === "addElement"
                ? "Add element"
                : op?.type === "removeElement"
                  ? "Remove element"
                  : "Edit";
      await pushHistoryVersion(lbl);
      comp.dispatch(op);
      await syncAfterSdkOp();
    } catch (e: any) {
      saveStatus.value = e?.message || String(e);
    }
  });

  const applyHistorySnapshot = $(async (snap: {
    html: string;
    metadata: ArtifactMetadata;
    selectedHfId: string | null;
    slideIndex: number;
  }) => {
    const art = artifact.value;
    if (!art) return;
    metadataObj.value = { ...snap.metadata };
    currentSlideIndex.value = snap.slideIndex;
    if (!snap.selectedHfId) selectedEl.value = null;
    await initComposition(snap.html, art.type);
    await scheduleAutosave(snap.html, undefined, snap.metadata);
    await syncHistorySignals();
  });

  const handleUndo = $(async () => {
    const h = historyRef.value;
    if (h && h.past.length > 0) {
      const snap = h.past.pop()!;
      const curHtml = renderedHtml.value || artifact.value?.html || "";
      h.future.push({
        id: h.nextId++,
        label: snap.label,
        html: curHtml,
        metadata: { ...metadataObj.value },
        selectedHfId: selectedEl.value?.hfId || null,
        slideIndex: currentSlideIndex.value,
        ts: Date.now(),
      });
      await applyHistorySnapshot(snap);
      return;
    }
    const comp = compRef.value as Composition | undefined;
    if (!comp || !comp.canUndo()) return;
    comp.undo();
    await syncAfterSdkOp();
  });

  const handleRedo = $(async () => {
    const h = historyRef.value;
    if (h && h.future.length > 0) {
      const snap = h.future.pop()!;
      const curHtml = renderedHtml.value || artifact.value?.html || "";
      h.past.push({
        id: h.nextId++,
        label: snap.label,
        html: curHtml,
        metadata: { ...metadataObj.value },
        selectedHfId: selectedEl.value?.hfId || null,
        slideIndex: currentSlideIndex.value,
        ts: Date.now(),
      });
      await applyHistorySnapshot(snap);
      return;
    }
    const comp = compRef.value as Composition | undefined;
    if (!comp || !comp.canRedo()) return;
    comp.redo();
    await syncAfterSdkOp();
  });

  const handleRestoreVersion = $(async (snapId: number) => {
    const h = historyRef.value;
    if (!h) return;
    const idx = h.past.findIndex((s) => s.id === snapId);
    if (idx === -1) return;
    const target = h.past[idx];
    const curHtml = renderedHtml.value || artifact.value?.html || "";
    h.past.push({
      id: h.nextId++,
      label: `Before restore (${target.label})`,
      html: curHtml,
      metadata: { ...metadataObj.value },
      selectedHfId: selectedEl.value?.hfId || null,
      slideIndex: currentSlideIndex.value,
      ts: Date.now(),
    });
    if (h.past.length > 60) h.past.shift();
    h.future = [];
    showHistoryMenu.value = false;
    await applyHistorySnapshot(target);
  });

  const moveSectionToOrder = $(async (hfId: string, targetSecPos: number | null, direction?: "up" | "down") => {
    const comp = compRef.value as Composition | undefined;
    const art = artifact.value;
    if (!comp || !art || !hfId) return;
    const serialized = comp.serialize();
    const doc = new DOMParser().parseFromString(serialized, "text/html");
    const target = doc.querySelector(`[data-hf-id="${hfId.replace(/"/g, "")}"]`) as HTMLElement | null;
    const parent = target?.parentElement;
    if (!target || !parent) return;

    const allChildren = Array.from(parent.children);
    const sibSecs = allChildren.filter((c) => c.tagName.toUpperCase() === "SECTION");
    const curSecPos = sibSecs.indexOf(target);
    if (curSecPos === -1) return;

    const resolvedPos =
      typeof targetSecPos === "number"
        ? Math.max(0, Math.min(sibSecs.length - 1, targetSecPos))
        : direction === "up"
          ? curSecPos - 1
          : curSecPos + 1;
    if (resolvedPos < 0 || resolvedPos >= sibSecs.length || resolvedPos === curSecPos) return;

    const remainingChildren = allChildren.filter((c) => c !== target);
    const remainingSecs = remainingChildren.filter((c) => c.tagName.toUpperCase() === "SECTION");
    const insertChildIdx =
      resolvedPos >= remainingSecs.length
        ? remainingSecs.length > 0
          ? remainingChildren.indexOf(remainingSecs[remainingSecs.length - 1]) + 1
          : remainingChildren.length
        : remainingChildren.indexOf(remainingSecs[resolvedPos]);

    await pushHistoryVersion(
      direction ? `Move section ${direction}` : "Reorder section",
    );
    const sectionOuterHtml = target.outerHTML;
    const parentHfId = parent.getAttribute("data-hf-id") || null;
    comp.batch(() => {
      comp.removeElement(hfId);
      comp.addElement(parentHfId, insertChildIdx, sectionOuterHtml);
    });
    currentSlideIndex.value = resolvedPos;
    await syncAfterSdkOp();
  });

  const handleMoveSection = $((hfId: string, direction: "up" | "down") => {
    return moveSectionToOrder(hfId, null, direction);
  });

  // Boot load & track --surface-2 color across theme switches
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ cleanup }) => {
    const syncSurface = () => {
      const val = getComputedStyle(document.documentElement)
        .getPropertyValue("--surface-2")
        .trim();
      if (val) canvasBg.value = val;
    };
    syncSurface();
    const obs = new MutationObserver(syncSurface);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class"],
    });
    const mq = window.matchMedia("(max-width: 1024px)");
    const syncViewport = () => {
      const shellW = shellRef.value?.clientWidth || window.innerWidth;
      const agentOpen = Boolean(appCtx?.agentChatOpen?.value);
      isMobileDrawer.value = mq.matches;
      isCompactViewport.value = mq.matches || agentOpen || shellW <= 1024;
    };
    syncViewport();
    mq.addEventListener("change", syncViewport);
    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined" && shellRef.value) {
      ro = new ResizeObserver(syncViewport);
      ro.observe(shellRef.value);
    }
    cleanup(() => {
      obs.disconnect();
      mq.removeEventListener("change", syncViewport);
      if (ro) ro.disconnect();
    });
    await loadFromDb(artifactId);
  });

  // React immediately when global AgentChatSidebar opens or closes
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const agentOpen = track(() => Boolean(appCtx?.agentChatOpen?.value));
    const shellW = shellRef.value?.clientWidth || (typeof window !== "undefined" ? window.innerWidth : 1280);
    const mqMatch = typeof window !== "undefined" ? window.matchMedia("(max-width: 1024px)").matches : false;
    isMobileDrawer.value = mqMatch;
    isCompactViewport.value = mqMatch || agentOpen || shellW <= 1024;
  });

  // Strict source-checked postMessage bridge handler
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    const onMessage = async (ev: MessageEvent) => {
      const probeMsg = parseValidBridgeMessage(ev, probeIframeRef.value?.contentWindow);
      if (probeMsg && probeMsg.op === "isolationReport") {
        const p = probeMsg.payload || {};
        const ok =
          p.parentTauriBlocked === true &&
          p.windowTauriBlocked === true &&
          p.ipcFetchBlocked === true;
        isolationStatus.value = ok
          ? "PASS: parent.__TAURI_INTERNALS__, window.__TAURI_INTERNALS__, and fetch(ipc.localhost) blocked."
          : `FAIL: ${JSON.stringify(p)}`;
        return;
      }

      const msg = parseValidBridgeMessage(ev, iframeRef.value?.contentWindow);
      if (!msg) return;
      const p = msg.payload || {};

      if (msg.op === "ready") {
        const mem = scrollMemRef.value as { x: number; y: number } | undefined;
        if (mem && (mem.x > 0 || mem.y > 0)) {
          iframeRef.value?.contentWindow?.postMessage(
            { channel: "bk-artifact-host", op: "restoreScroll", x: mem.x, y: mem.y },
            "*",
          );
        }
        const ae = document.activeElement as HTMLElement | null;
        const aeTag = (ae?.tagName || "").toUpperCase();
        const isTypingOut = aeTag === "INPUT" || aeTag === "TEXTAREA" || aeTag === "SELECT" || Boolean(ae?.isContentEditable);
        if (!isTypingOut) {
          iframeRef.value?.focus?.();
        }
      } else if (msg.op === "scrollState") {
        const mem = scrollMemRef.value as { x: number; y: number } | undefined;
        if (mem) {
          mem.x = Number(p.x || 0);
          mem.y = Number(p.y || 0);
        }
      } else if (msg.op === "undo") {
        await handleUndo();
      } else if (msg.op === "redo") {
        await handleRedo();
      } else if (msg.op === "moveSection" && typeof p.hfId === "string") {
        await handleMoveSection(p.hfId, p.direction === "down" ? "down" : "up");
      } else if (msg.op === "moveSectionTo" && typeof p.hfId === "string" && typeof p.targetIndex === "number") {
        await moveSectionToOrder(p.hfId, p.targetIndex);
      } else if (msg.op === "select") {
        if (!p.hfId) {
          selectedEl.value = null;
          return;
        }
        const comp = compRef.value as Composition | undefined;
        const matchedEl = comp?.getElement(String(p.hfId || ""));
        selectedEl.value = {
          hfId: String(p.hfId || ""),
          tag: String(p.tag || "div"),
          elementId: p.elementId ? String(p.elementId) : "",
          className: p.className ? String(p.className) : "",
          sectionTitle: p.sectionTitle ? String(p.sectionTitle) : "",
          roleType: p.roleType || undefined,
          isTextEditable: p.isTextEditable !== false,
          parentHfId: p.parentHfId ? String(p.parentHfId) : "",
          text: String(p.text || ""),
          comment: String(p.comment || ""),
          src: String(p.src || ""),
          alt: p.alt ? String(p.alt) : "",
          href: String(p.href || ""),
          timing: matchedEl
            ? {
              start: matchedEl.start ?? 0,
              duration: resolveElementDuration(matchedEl),
              trackIndex: matchedEl.trackIndex ?? 0,
            }
            : undefined,
          styles: {
            fontSize: String(p.styles?.fontSize || ""),
            color: String(p.styles?.color || ""),
            backgroundColor: String(p.styles?.backgroundColor || ""),
            textAlign: String(p.styles?.textAlign || ""),
            fontWeight: String(p.styles?.fontWeight || ""),
            fontStyle: String(p.styles?.fontStyle || ""),
            textDecoration: String(p.styles?.textDecoration || ""),
            lineHeight: String(p.styles?.lineHeight || ""),
            letterSpacing: String(p.styles?.letterSpacing || ""),
            width: String(p.styles?.width || ""),
            height: String(p.styles?.height || ""),
            padding: String(p.styles?.padding || ""),
            paddingTop: String(p.styles?.paddingTop || ""),
            paddingRight: String(p.styles?.paddingRight || ""),
            paddingBottom: String(p.styles?.paddingBottom || ""),
            paddingLeft: String(p.styles?.paddingLeft || ""),
            margin: String(p.styles?.margin || ""),
            marginTop: String(p.styles?.marginTop || ""),
            marginRight: String(p.styles?.marginRight || ""),
            marginBottom: String(p.styles?.marginBottom || ""),
            marginLeft: String(p.styles?.marginLeft || ""),
            position: String(p.styles?.position || ""),
            left: String(p.styles?.left || ""),
            top: String(p.styles?.top || ""),
            borderRadius: String(p.styles?.borderRadius || ""),
            borderColor: String(p.styles?.borderColor || ""),
            borderWidth: String(p.styles?.borderWidth || ""),
            opacity: String(p.styles?.opacity || "1"),
          },
        };
      } else if (msg.op === "slideChange" && typeof p.index === "number") {
        currentSlideIndex.value = p.index;
      } else if (msg.op === "setText" && typeof p.hfId === "string") {
        await dispatchSdkOp({ type: "setText", target: p.hfId, value: String(p.value || "") });
      } else if (msg.op === "setStyle" && typeof p.hfId === "string") {
        await dispatchSdkOp({ type: "setStyle", target: p.hfId, styles: p.styles || {} });
      } else if (msg.op === "setComment" && typeof p.hfId === "string") {
        const c = p.comment ? String(p.comment) : null;
        await dispatchSdkOp({ type: "setAttribute", target: p.hfId, name: "data-comment", value: c });
      } else if (msg.op === "removeElement" && typeof p.hfId === "string") {
        if (selectedEl.value?.hfId === p.hfId) selectedEl.value = null;
        await dispatchSdkOp({ type: "removeElement", target: p.hfId });
      }
    };
    const onKeyDown = async (e: KeyboardEvent) => {
      if (
        (e.key === "Delete" || e.key === "Backspace") &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        const aeDel = document.activeElement as HTMLElement | null;
        const delTag = (aeDel?.tagName || "").toUpperCase();
        const delInputType = ((aeDel as HTMLInputElement | null)?.type || "text").toLowerCase();
        const inDelTextField =
          delTag === "TEXTAREA" ||
          delTag === "SELECT" ||
          Boolean(aeDel?.isContentEditable) ||
          (delTag === "INPUT" &&
            !["button", "submit", "reset", "checkbox", "radio", "color", "range"].includes(
              delInputType,
            ));
        const selDel = selectedEl.value;
        if (
          !inDelTextField &&
          selDel &&
          selDel.tag.toLowerCase() !== "section"
        ) {
          const hDel = historyRef.value;
          const nowDel = Date.now();
          e.preventDefault();
          e.stopPropagation();
          if (hDel && nowDel - hDel.lastKeyTs < 25) return;
          if (hDel) hDel.lastKeyTs = nowDel;
          const targetId = selDel.hfId;
          selectedEl.value = null;
          await dispatchSdkOp({ type: "removeElement", target: targetId });
          return;
        }
      }
      if (
        artifact.value?.type === "video" &&
        (e.code === "Space" || e.key === " ") &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        const aeSpace = document.activeElement as HTMLElement | null;
        const spaceTag = (aeSpace?.tagName || "").toUpperCase();
        const spaceInputType = ((aeSpace as HTMLInputElement | null)?.type || "text").toLowerCase();
        const inTextField =
          spaceTag === "TEXTAREA" ||
          spaceTag === "SELECT" ||
          Boolean(aeSpace?.isContentEditable) ||
          (spaceTag === "INPUT" &&
            !["button", "submit", "reset", "checkbox", "radio", "color", "range"].includes(
              spaceInputType,
            ));
        if (!inTextField) {
          const hSp = historyRef.value;
          const nowSp = Date.now();
          e.preventDefault();
          e.stopPropagation();
          if (hSp && nowSp - hSp.lastKeyTs < 25) return;
          if (hSp) hSp.lastKeyTs = nowSp;
          if (aeSpace && typeof aeSpace.blur === "function" && (spaceTag === "BUTTON" || spaceInputType === "range")) {
            aeSpace.blur();
          }
          isPlaying.value = !isPlaying.value;
          return;
        }
      }
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const k = (e.key || "").toLowerCase();
      const code = e.code || "";
      const isZ = k === "z" || code === "KeyZ" || e.keyCode === 90;
      const isY = k === "y" || code === "KeyY" || e.keyCode === 89;
      if (!isZ && !isY) return;
      const ae = document.activeElement as HTMLElement | null;
      const tag = (ae?.tagName || "").toUpperCase();
      const inputType = ((ae as HTMLInputElement | null)?.type || "text").toLowerCase();
      const isTextEditing =
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        Boolean(ae?.isContentEditable) ||
        (tag === "INPUT" &&
          !["button", "submit", "reset", "checkbox", "radio", "color", "range"].includes(inputType));
      if (isTextEditing) return;
      const h = historyRef.value;
      const now = Date.now();
      if (h && now - h.lastKeyTs < 25) {
        e.preventDefault();
        return;
      }
      if (h) h.lastKeyTs = now;
      e.preventDefault();
      const isRedo = (isY && e.ctrlKey && !e.metaKey) || (isZ && e.shiftKey);
      if (isRedo) {
        await handleRedo();
      } else {
        await handleUndo();
      }
    };
    const triggerUndoOrRedo = async (isRedo: boolean) => {
      const ae = document.activeElement as HTMLElement | null;
      if (ae === iframeRef.value && iframeRef.value?.contentWindow) {
        iframeRef.value.contentWindow.postMessage(
          { channel: "bk-artifact-host", op: "hostUndoKey", redo: isRedo },
          "*",
        );
        return;
      }
      if (ae?.tagName?.toUpperCase() === "HYPERFRAMES-PLAYER") {
        const playerIframe = (ae as any)?.iframeElement as HTMLIFrameElement | undefined;
        if (playerIframe?.contentWindow) {
          playerIframe.contentWindow.postMessage(
            { channel: "bk-artifact-host", op: "hostUndoKey", redo: isRedo },
            "*",
          );
          return;
        }
      }
      if (isRedo) {
        await handleRedo();
      } else {
        await handleUndo();
      }
    };

    const onAppUndo = async () => {
      await triggerUndoOrRedo(false);
    };
    const onAppRedo = async () => {
      await triggerUndoOrRedo(true);
    };

    window.addEventListener("message", onMessage);
    window.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("bk-app-undo", onAppUndo);
    window.addEventListener("bk-app-redo", onAppRedo);
    cleanup(() => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("bk-app-undo", onAppUndo);
      window.removeEventListener("bk-app-redo", onAppRedo);
    });
  });

  // Notify slide/carousel iframe when active slide, comment mode, or zoom changes without reload
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const idx = track(() => currentSlideIndex.value);
    const cm = track(() => commentMode.value);
    const z = track(() => carouselZoom.value);
    iframeRef.value?.contentWindow?.postMessage(
      { channel: "bk-artifact-host", op: "setSlide", index: idx },
      "*",
    );
    iframeRef.value?.contentWindow?.postMessage(
      { channel: "bk-artifact-host", op: "setCommentMode", enabled: cm },
      "*",
    );
    iframeRef.value?.contentWindow?.postMessage(
      { channel: "bk-artifact-host", op: "setZoom", zoom: z },
      "*",
    );
  });

  const loadLeftAssets = $(async () => {
    leftAssetsLoading.value = true;
    try {
      const tab = leftAssetTab.value;
      const rows = await invoke<MediaItem[]>("media_list", {
        fileType: tab === "audio" ? null : tab,
        search: null,
      });
      const list = Array.isArray(rows) ? rows : [];
      leftAssets.value =
        tab === "audio"
          ? list.filter(
            (m) =>
              Boolean(m.mime_type?.startsWith("audio/")) ||
              /\.(mp3|wav|m4a|ogg|aac|flac)(\?|$)/i.test(m.url || m.filename || ""),
          )
          : list;
    } catch {
      leftAssets.value = [];
    } finally {
      leftAssetsLoading.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const typeVal = track(() => artifact.value?.type);
    const railOpen = track(() => showLeftRail.value);
    const railTab = track(() => leftRailTab.value);
    track(() => leftAssetTab.value);
    if (typeVal === "video" && railOpen && railTab === "assets") {
      loadLeftAssets();
    }
  });

  const activeRatioId = useComputed$(() => metadataObj.value.aspectRatio || CAROUSEL_ASPECT_RATIOS[0].id);

  const previewSrcdoc = useComputed$(() => {
    const htmlBody = renderedHtml.value;
    const art = untrack(() => artifact.value);
    if (!art || art.type === "video") return "";
    const resolvedHtml = htmlBody || art.html;
    if (!resolvedHtml) return "";
    const nonce = generatePreviewNonce();
    let slideWidth = 1920;
    let slideHeight = 1080;
    if (art.type === "carousel") {
      const ratio = activeRatioId.value;
      const ratioSpec =
        CAROUSEL_ASPECT_RATIOS.find((r) => r.id === ratio) ||
        CAROUSEL_ASPECT_RATIOS[0];
      slideWidth = ratioSpec.width;
      slideHeight = ratioSpec.height;
    }
    const bridge = buildBridgeScript({
      artifactType: art.type,
      activeSlideIndex: untrack(() => currentSlideIndex.value),
      zoom: untrack(() => carouselZoom.value),
      slideWidth,
      slideHeight,
      canvasBg: canvasBg.value,
      commentMode: untrack(() => commentMode.value),
      selectedHfId: untrack(() => selectedEl.value?.hfId || null),
    });
    return buildSandboxedSrcdoc({
      html: resolvedHtml,
      css: art.css,
      js: art.js,
      title: art.name,
      nonce,
      artifactType: art.type,
      mode: "edit",
      bridgeScript: bridge,
    });
  });

  const thumbPreviewData = useComputed$(() => {
    const art = artifact.value;
    if (!art || (art.type !== "carousel" && art.type !== "slides")) {
      return { thumbW: 52, thumbH: 65, srcdocs: [] as string[] };
    }
    let slideW = 1920;
    let slideH = 1080;
    let thumbW = 84;
    let thumbH = 48;
    if (art.type === "carousel") {
      const ratioSpec =
        CAROUSEL_ASPECT_RATIOS.find((r) => r.id === metadataObj.value.aspectRatio) ||
        CAROUSEL_ASPECT_RATIOS[0];
      slideW = ratioSpec.width;
      slideH = ratioSpec.height;
      const ratio = ratioSpec.id;
      if (ratio === "1:1") {
        thumbW = 58;
        thumbH = 58;
      } else if (ratio === "9:16") {
        thumbW = 36;
        thumbH = 64;
      } else if (ratio === "16:9") {
        thumbW = 84;
        thumbH = 48;
      } else {
        thumbW = 50;
        thumbH = 63;
      }
    }
    const srcdocs = buildSlideThumbnailSrcdocs(
      renderedHtml.value || art.html,
      art.css,
      thumbW,
      thumbH,
      slideW,
      slideH,
    );
    return { thumbW, thumbH, srcdocs };
  });

  const gridPreviewData = useComputed$(() => {
    const art = artifact.value;
    if (!art || (art.type !== "carousel" && art.type !== "slides" && art.type !== "report")) {
      return { gridW: 220, gridH: 275, srcdocs: [] as string[] };
    }
    let slideW = 1920;
    let slideH = 1080;
    let gridW = 220;
    let gridH = 124;
    if (art.type === "carousel") {
      const ratioSpec =
        CAROUSEL_ASPECT_RATIOS.find((r) => r.id === metadataObj.value.aspectRatio) ||
        CAROUSEL_ASPECT_RATIOS[0];
      slideW = ratioSpec.width;
      slideH = ratioSpec.height;
      gridH = Math.round((gridW * slideH) / slideW);
    } else if (art.type === "report") {
      gridW = 280;
      gridH = 190;
      slideW = 920;
      slideH = 624;
    }
    const srcdocs = buildSlideThumbnailSrcdocs(
      renderedHtml.value || art.html,
      art.css,
      gridW,
      gridH,
      slideW,
      slideH,
      art.type,
    );
    return { gridW, gridH, srcdocs };
  });

  const handleSaveNow = $(async (nextMeta?: ArtifactMetadata) => {
    const art = artifact.value;
    if (!art) return;
    const htmlToSave = rightTab.value === "code" ? codeDraft.value : renderedHtml.value || art.html;
    if (rightTab.value === "code" && htmlToSave !== renderedHtml.value) {
      await pushHistoryVersion("Edit raw HTML");
      await initComposition(htmlToSave, art.type);
    } else if (rightTab.value === "code") {
      await initComposition(htmlToSave, art.type);
    }
    const metaPayload = nextMeta || metadataObj.value;
    saveStatus.value = "saving";
    try {
      const res = await updateArtifact(art.id, art.rev, {
        name: editName.value,
        html: htmlToSave,
        metadata: serializeArtifactMetadata(metaPayload),
      });
      artifact.value = res.artifact;
      editName.value = res.artifact.name;
      metadataObj.value = parseArtifactMetadata(res.artifact.metadata);
      if (res.conflict) {
        await initComposition(res.artifact.html, res.artifact.type);
      }
      saveStatus.value = "saved";
      const prevClr = saveClearTimer.value as ReturnType<typeof setTimeout> | undefined;
      if (prevClr) clearTimeout(prevClr);
      saveClearTimer.value = noSerialize(
        setTimeout(() => {
          if (saveStatus.value === "saved") saveStatus.value = null;
        }, 1800),
      );
    } catch (e: any) {
      saveStatus.value = e?.message || String(e);
    }
  });

  const handleRevertAgent = $(async () => {
    const art = artifact.value;
    if (!art || !art.prev_html) return;
    try {
      await pushHistoryVersion("Before revert agent");
      const reverted = await revertArtifact(art.id);
      artifact.value = reverted;
      await initComposition(reverted.html, reverted.type);
      saveStatus.value = `Reverted last agent write · rev ${reverted.rev}`;
    } catch (e: any) {
      saveStatus.value = e?.message || String(e);
    }
  });

  const handleAddSlideOrSection = $(async () => {
    const comp = compRef.value as Composition | undefined;
    const art = artifact.value;
    if (!comp || !art) return;
    const n = slidesList.value.length + 1;
    let fragment = "";
    if (art.type === "carousel") {
      const sigName = metadataObj.value.signatureName || "BusinessKit Studio";
      const sigHandle = metadataObj.value.signatureHandle || "@businesskit";
      const initials = sigName
        .split(/\s+/)
        .map((w) => w[0] || "")
        .join("")
        .slice(0, 2)
        .toUpperCase();
      fragment = `<section class="slide" data-section-title="Slide ${n}"><div class="slide-body"><h2>Slide ${n}</h2><p>Double-click to edit or ask AI to write this card.</p></div><footer class="slide-signature"><div class="sig-avatar">${initials || "BK"}</div><div class="sig-meta"><span class="sig-name">${sigName}</span><span class="sig-role">${sigHandle}</span></div></footer><aside class="notes">Notes for slide ${n}.</aside></section>`;
    } else if (art.type === "slides") {
      fragment = `<section class="slide" data-section-title="Slide ${n}"><h2>Slide ${n}</h2><p>Click to edit content.</p><aside class="notes">Speaker notes for slide ${n}.</aside></section>`;
    } else if (art.type === "report") {
      const rootMain = comp.getElements().find((el) => el.tag.toLowerCase() === "main");
      await dispatchSdkOp({
        type: "addElement",
        parent: rootMain ? rootMain.scopedId || rootMain.id : null,
        index: 999,
        html: `<section class="report-section" data-section-title="New Section ${n}"><h2>Section ${n}</h2><p>Add key takeaways or ask AI to populate live metrics here.</p></section>`,
      });
      currentSlideIndex.value = n - 1;
      return;
    }
    if (!fragment) return;
    await dispatchSdkOp({
      type: "addElement",
      parent: null,
      index: 999,
      html: fragment,
    });
    currentSlideIndex.value = n - 1;
  });

  const insertElementToArtifact = $(async (kind: "text" | "image" | "video" | "audio", url?: string, alt?: string) => {
    const comp = compRef.value as Composition | undefined;
    if (!comp) return;
    const art = artifact.value;
    let parentId: string | null = null;
    if (art?.type === "slides" || art?.type === "carousel" || art?.type === "report") {
      parentId = slidesList.value[currentSlideIndex.value]?.hfId || null;
    } else if (art?.type === "video") {
      const rootEl = comp.getRootElements().find((el) => el.attributes["data-composition-id"]);
      parentId = rootEl ? rootEl.scopedId || rootEl.id : null;
    }
    const maxTrack = timelineClips.value.reduce((m, c) => Math.max(m, c.trackIndex), -1);
    const trackIdx = maxTrack + 1;
    const startSec = Math.round((currentTime.value || 0) * 10) / 10;
    const clipEnd = Math.min(totalDuration.value || 10, startSec + 3);
    const clipDur = Math.max(1, Math.round((clipEnd - startSec) * 10) / 10);
    const startAttr =
      art?.type === "video"
        ? ` class="clip" data-start="${startSec}" data-duration="${clipDur}" data-track-index="${trackIdx}"`
        : "";
    const safeUrl = (url || "").replace(/"/g, "&quot;");
    const safeAlt = (alt || "Media").replace(/"/g, "&quot;");
    const videoBoxStyle =
      art?.type === "video"
        ? "position:absolute;left:96px;top:140px;width:480px;height:270px;object-fit:cover;border-radius:14px;"
        : "max-width:100%;border-radius:12px;";
    const fragment =
      kind === "image"
        ? `<img${startAttr} src="${safeUrl}" alt="${safeAlt}" style="${videoBoxStyle}" />`
        : kind === "video"
          ? `<video${startAttr} src="${safeUrl}" playsinline preload="metadata" style="${videoBoxStyle}"></video>`
          : kind === "audio"
            ? `<audio${startAttr} src="${safeUrl}" preload="auto"></audio>`
            : art?.type === "video"
              ? `<p${startAttr} style="position:absolute;left:96px;top:240px;font-size:40px;font-weight:700;color:#ffffff;margin:0;">New text clip</p>`
              : `<p${startAttr} style="font-size:28px;">New text block</p>`;
    await dispatchSdkOp({ type: "addElement", parent: parentId, index: 999, html: fragment });
  });

  const handleAddElement = $(async (kind: "text" | "image" | "video" | "audio") => {
    if (kind === "text") {
      await insertElementToArtifact("text");
      return;
    }
    mediaPickerTargetHfId.value = null;
    mediaPickerKind.value = kind;
    mediaPickerOpen.value = true;
  });

  const handleMediaPicked = $(async (item: MediaItem) => {
    const resolvedUrl = item.url || item.local_url || "";
    if (!resolvedUrl || resolvedUrl.startsWith("data:")) {
      alert("Selected asset does not have a hosted/HTTP URL.");
      return;
    }
    const targetHfId = mediaPickerTargetHfId.value;
    mediaPickerOpen.value = false;
    mediaPickerTargetHfId.value = null;
    if (targetHfId) {
      await dispatchSdkOp({ type: "setAttribute", target: targetHfId, name: "src", value: resolvedUrl });
      return;
    }
    const inferredKind: "image" | "video" | "audio" =
      item.file_type === "video"
        ? "video"
        : item.mime_type?.startsWith("audio/") || mediaPickerKind.value === "audio"
          ? "audio"
          : mediaPickerKind.value;
    await insertElementToArtifact(inferredKind, resolvedUrl, item.alt_text || item.name || item.filename);
  });

  const handleMoveTrack = $(async (fromTrack: number, toTrack: number) => {
    const comp = compRef.value as Composition | undefined;
    if (!comp || fromTrack === toTrack || toTrack < 0) return;
    const fromClips = timelineClips.value.filter((c) => c.trackIndex === fromTrack);
    if (fromClips.length === 0) return;
    const toClips = timelineClips.value.filter((c) => c.trackIndex === toTrack);
    await pushHistoryVersion("Reorder track");
    for (const c of fromClips) {
      comp.dispatch({
        type: "setTiming",
        target: c.hfId,
        start: c.start,
        duration: c.duration,
        trackIndex: toTrack,
      });
    }
    for (const c of toClips) {
      comp.dispatch({
        type: "setTiming",
        target: c.hfId,
        start: c.start,
        duration: c.duration,
        trackIndex: fromTrack,
      });
    }
    await syncAfterSdkOp();
  });

  const handleToggleTrackHidden = $(async (trackIndex: number, hide: boolean) => {
    const comp = compRef.value as Composition | undefined;
    if (!comp) return;
    const targetClips = timelineClips.value.filter((c) => c.trackIndex === trackIndex);
    if (targetClips.length === 0) return;
    await pushHistoryVersion(hide ? `Hide track ${trackIndex}` : `Show track ${trackIndex}`);
    for (const c of targetClips) {
      comp.dispatch({
        type: "setStyle",
        target: c.hfId,
        styles: { display: hide ? "none" : null },
      });
      comp.dispatch({
        type: "setAttribute",
        target: c.hfId,
        name: "data-track-hidden",
        value: hide ? "1" : null,
      });
    }
    await syncAfterSdkOp();
  });

  const handleImproveSectionWithAi = $((item: SlideInfo) => {
    const unitName = artifact.value?.type === "report" ? "Section" : "Slide";
    const noteText = item.comment.trim() || "Polish clarity, impact, and visual hierarchy";
    queuedChatPrompt.value =
      `Improve ONLY ${unitName} ${item.index + 1} ("${item.title}", data-hf-id="${item.hfId}") using ` +
      `artifact_edit based on this user note:\n` +
      `Note: "${noteText}"\n\n` +
      `Keep changes focused on that ${unitName.toLowerCase()}, preserve styling conventions, and remove the data-comment attribute from data-hf-id="${item.hfId}" once applied.`;
    queuedChatNonce.value = queuedChatNonce.value + 1;
    rightTab.value = "chat";
  });

  const handleApplyComments = $(() => {
    if (commentsList.value.length === 0) return;
    const lines = commentsList.value.map(
      (c, idx) =>
        `${idx + 1}. Element data-hf-id="${c.hfId}" (<${c.tag}> "${c.text}"): "${c.comment}"`,
    );
    queuedChatPrompt.value =
      `Apply all pinned user notes below to the artifact using artifact_edit, and remove every data-comment attribute once addressed:\n\n` +
      lines.join("\n");
    queuedChatNonce.value = queuedChatNonce.value + 1;
    rightTab.value = "chat";
  });

  const handleFloatingPromptSubmit = $(() => {
    const txt = floatingPrompt.value.trim();
    if (!txt) return;
    const art = artifact.value;
    const slide = slidesList.value[currentSlideIndex.value];
    const scopePrefix =
      floatingScope.value === "current" && slide
        ? `[Target ONLY ${art?.type === "report" ? "Section" : "Slide"} ${slide.index + 1} "${slide.title}" (data-hf-id="${slide.hfId}")]\n`
        : `[Target: All ${art?.type === "report" ? "sections" : "slides"}]\n`;
    queuedChatPrompt.value = `${scopePrefix}${txt}`;
    queuedChatNonce.value = queuedChatNonce.value + 1;
    floatingPrompt.value = "";
    rightTab.value = "chat";
    showRightSide.value = true;
  });

  const handleAspectRatioChange = $(async (ratioId: string) => {
    const art = artifact.value;
    if (!art) return;
    await pushHistoryVersion("Change aspect ratio");
    const spec =
      CAROUSEL_ASPECT_RATIOS.find((r) => r.id === ratioId) || CAROUSEL_ASPECT_RATIOS[0];
    let html = renderedHtml.value || art.html;
    html = html.replace(
      /(section\.slide\s*\{[^}]*?)width\s*:\s*\d+px\s*;([^}]*?)height\s*:\s*\d+px\s*;/i,
      `$1width: ${spec.width}px;$2height: ${spec.height}px;`,
    );
    const nextMeta: ArtifactMetadata = {
      ...metadataObj.value,
      aspectRatio: spec.id as ArtifactMetadata["aspectRatio"],
      platform: spec.platform as ArtifactMetadata["platform"],
    };
    metadataObj.value = nextMeta;
    await initComposition(html, art.type);
    await scheduleAutosave(html, undefined, nextMeta);
  });

  const handleApplyCarouselTheme = $(async (themeId: string) => {
    const art = artifact.value;
    if (!art) return;
    const theme = CAROUSEL_THEMES.find((t) => t.id === themeId);
    if (!theme) return;
    await pushHistoryVersion(`Theme: ${theme.label}`);
    let html = renderedHtml.value || art.html;
    html = replaceCssVariableInHtml(html, "--slide-bg", theme.slideBg);
    html = replaceCssVariableInHtml(html, "--slide-text", theme.slideText);
    html = replaceCssVariableInHtml(html, "--slide-muted", theme.slideMuted);
    html = replaceCssVariableInHtml(html, "--slide-accent", theme.slideAccent);
    const nextMeta: ArtifactMetadata = { ...metadataObj.value, theme: theme.id };
    metadataObj.value = nextMeta;
    await initComposition(html, art.type);
    await scheduleAutosave(html, undefined, nextMeta);
  });

  const handleUpdateSignature = $(async (sigName: string, sigHandle: string) => {
    const art = artifact.value;
    if (!art) return;
    const comp = compRef.value as Composition | undefined;
    const initials = sigName
      .split(/\s+/)
      .map((w) => w[0] || "")
      .join("")
      .slice(0, 2)
      .toUpperCase();
    if (comp) {
      await pushHistoryVersion("Update signature");
      for (const el of comp.getElements()) {
        if (el.classNames.includes("sig-name")) {
          comp.dispatch({ type: "setText", target: el.scopedId || el.id, value: sigName });
        } else if (el.classNames.includes("sig-role")) {
          comp.dispatch({ type: "setText", target: el.scopedId || el.id, value: sigHandle });
        } else if (el.classNames.includes("sig-avatar") && initials) {
          comp.dispatch({ type: "setText", target: el.scopedId || el.id, value: initials });
        }
      }
      const nextHtml = comp.serialize();
      renderedHtml.value = nextHtml;
      codeDraft.value = nextHtml;
      const nextMeta: ArtifactMetadata = {
        ...metadataObj.value,
        signatureName: sigName,
        signatureHandle: sigHandle,
      };
      metadataObj.value = nextMeta;
      await scheduleAutosave(nextHtml, undefined, nextMeta);
    }
  });

  const handleUpdateCaption = $(async (caption: string) => {
    const nextMeta: ArtifactMetadata = { ...metadataObj.value, caption };
    metadataObj.value = nextMeta;
    await scheduleAutosave(renderedHtml.value || artifact.value?.html || "", undefined, nextMeta);
  });

  const handleOpenInStudio = $(async () => {
    const art = artifact.value;
    if (!art || studioOpening.value) return;
    studioOpening.value = true;
    try {
      await handleSaveNow();
      await openArtifactInStudio(art.id);
      studioActive.value = true;
    } catch (e: any) {
      alert(e?.message || String(e));
    } finally {
      studioOpening.value = false;
    }
  });

  const handlePullFromStudio = $(async () => {
    const art = artifact.value;
    if (!art || studioPulling.value) return;
    studioPulling.value = true;
    try {
      const res = await pullArtifactFromStudio(art.id, art.rev);
      await pushHistoryVersion("Pull from Studio");
      artifact.value = res.artifact;
      editName.value = res.artifact.name;
      metadataObj.value = parseArtifactMetadata(res.artifact.metadata);
      await initComposition(res.artifact.html, res.artifact.type);
    } catch (e: any) {
      alert(e?.message || String(e));
    } finally {
      studioPulling.value = false;
    }
  });

  const handleUpdatePlatform = $(async (platform: string) => {
    const nextMeta: ArtifactMetadata = {
      ...metadataObj.value,
      platform: platform as ArtifactMetadata["platform"],
    };
    metadataObj.value = nextMeta;
    await scheduleAutosave(renderedHtml.value || artifact.value?.html || "", undefined, nextMeta);
  });

  if (loading.value) {
    return <div style="padding:2rem;color:var(--text-secondary);">Loading artifact…</div>;
  }

  if (loadError.value || !artifact.value) {
    return (
      <div style="padding:2rem;display:flex;flex-direction:column;gap:0.75rem;align-items:flex-start;">
        <div style="color:#ef4444;font-weight:600;">{loadError.value || "Artifact not found"}</div>
        <button type="button" class="ed-btn" onClick$={() => nav("/dashboard/artifacts/")}>
          <LuArrowLeft style="width:13px;height:13px;" /> Back to Artifacts
        </button>
      </div>
    );
  }

  const art = artifact.value;
  const activeSlide = slidesList.value[currentSlideIndex.value];
  const isCarousel = art.type === "carousel";
  const isDeck = art.type === "slides" || art.type === "carousel";
  const ratioValue = metadataObj.value.aspectRatio || "4:5";
  const firstSlideWords = (() => {
    const html = renderedHtml.value || art.html || "";
    const match = html.match(/<section\b[^>]*class=["'][^"']*slide[^"']*["'][^>]*>([\s\S]*?)<\/section>/i);
    if (!match) return 0;
    const hMatch = match[1].match(/<(?:h1|h2)[^>]*>([\s\S]*?)<\/(?:h1|h2)>/i);
    const rawText = (hMatch ? hMatch[1] : match[1]).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    return rawText ? rawText.split(/\s+/).length : 0;
  })();
  const hasPlaceholderSignature = /your name/i.test(renderedHtml.value || art.html || "");

  const rightSidebarTabs = (
    <div class={`ed-tabs ${isCarousel ? "is-carousel" : ""}`}>
      <button
        type="button"
        class={`ed-tab ${rightTab.value === "chat" ? "is-active" : ""}`}
        onClick$={() => {
          rightTab.value = "chat";
        }}
      >
        <LuMessageSquare style="width:11px;height:11px;" /> Chat
      </button>
      <button
        type="button"
        class={`ed-tab ${rightTab.value === "design" ? "is-active" : ""}`}
        onClick$={() => {
          rightTab.value = "design";
          designMode.value = "design";
        }}
      >
        <LuPalette style="width:11px;height:11px;" /> Design
      </button>
      {isCarousel && (
        <button
          type="button"
          class={`ed-tab ${rightTab.value === "caption" ? "is-active" : ""}`}
          onClick$={() => {
            rightTab.value = "caption";
            designMode.value = "caption";
          }}
        >
          <LuFileText style="width:11px;height:11px;" /> Caption
        </button>
      )}
      <button
        type="button"
        class={`ed-tab ${rightTab.value === "code" ? "is-active" : ""}`}
        onClick$={() => {
          rightTab.value = "code";
        }}
      >
        <LuCode style="width:11px;height:11px;" /> Code
      </button>
    </div>
  );

  const rightSidebarBody = (
    <>
      {rightTab.value === "chat" && (
        <div style="flex:1;min-height:0;display:flex;flex-direction:column;background:var(--surface-2);">
          <ArtifactAgentChat
            artifactId={art.id}
            artifactName={art.name}
            artifactType={art.type}
            artifactRev={art.rev}
            sessionId={art.session_id}
            currentSlideIndex={currentSlideIndex.value}
            currentTime={art.type === "video" ? currentTime.value : undefined}
            selectedHfId={selectedEl.value?.hfId || null}
            selectedComment={selectedEl.value?.comment || null}
            queuedPrompt={queuedChatPrompt.value}
            queuedNonce={queuedChatNonce.value}
            onArtifactMutated$={() => loadFromDb(art.id)}
          />
        </div>
      )}

      {rightTab.value === "design" && (
        <ArtifactDesignPanel
          artifactType={art.type}
          designMode={designMode.value}
          metadata={metadataObj.value}
          selected={selectedEl.value}
          cssVars={cssVars.value}
          comments={commentsList.value}
          commentMode={commentMode.value}
          onSetText$={(hfId, value) => dispatchSdkOp({ type: "setText", target: hfId, value })}
          onSetStyle$={(hfId, styles) => dispatchSdkOp({ type: "setStyle", target: hfId, styles })}
          onSetAttr$={(hfId, name, value) =>
            dispatchSdkOp({ type: "setAttribute", target: hfId, name, value })
          }
          onSetTiming$={(hfId, start, duration, trackIndex) =>
            dispatchSdkOp({ type: "setTiming", target: hfId, start, duration, trackIndex })
          }
          onRemoveElement$={async (hfId) => {
            selectedEl.value = null;
            await dispatchSdkOp({ type: "removeElement", target: hfId });
          }}
          onAddElement$={(kind) => handleAddElement(kind)}
          onOpenMediaPicker$={(targetHfId, kind) => {
            mediaPickerTargetHfId.value = targetHfId;
            mediaPickerKind.value = kind;
            mediaPickerOpen.value = true;
          }}
          onSetCssVar$={async (name, value) => {
            await pushHistoryVersion(`Theme ${name}`);
            const updatedHtml = replaceCssVariableInHtml(renderedHtml.value || art.html, name, value);
            await initComposition(updatedHtml, art.type);
            await scheduleAutosave(updatedHtml);
          }}
          onApplyCarouselTheme$={handleApplyCarouselTheme}
          onUpdateSignature$={handleUpdateSignature}
          onUpdateCaption$={handleUpdateCaption}
          onToggleCommentMode$={() => {
            commentMode.value = !commentMode.value;
          }}
          onApplyComments$={handleApplyComments}
          onSelectHfId$={(hfId) => {
            iframeRef.value?.contentWindow?.postMessage(
              { channel: "bk-artifact-host", op: "selectHfId", hfId },
              "*",
            );
          }}
          onSelectParent$={() => {
            iframeRef.value?.contentWindow?.postMessage(
              { channel: "bk-artifact-host", op: "selectParent" },
              "*",
            );
          }}
        />
      )}

      {rightTab.value === "caption" && isCarousel && (
        <ArtifactCaptionPanel
          caption={metadataObj.value.caption || ""}
          platform={metadataObj.value.platform || "linkedin"}
          slidesCount={slidesList.value.length}
          aspectRatio={ratioValue}
          firstSlideWords={firstSlideWords}
          hasPlaceholderSignature={hasPlaceholderSignature}
          signatureName={metadataObj.value.signatureName}
          onUpdateCaption$={handleUpdateCaption}
          onUpdatePlatform$={handleUpdatePlatform}
          onRequestAi$={(instruction) => {
            queuedChatPrompt.value = instruction;
            queuedChatNonce.value = queuedChatNonce.value + 1;
            rightTab.value = "chat";
          }}
          onJumpToSignature$={() => {
            designMode.value = "design";
            rightTab.value = "design";
          }}
        />
      )}

      {rightTab.value === "code" && (
        <div class="ed-code-wrap">
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:0.72rem;color:var(--text-secondary);">
            <span>Raw HTML (rev {art.rev})</span>
            <button type="button" class="ed-btn ed-btn-primary" onClick$={() => handleSaveNow()}>
              <LuSave style="width:12px;height:12px;" /> Apply HTML
            </button>
          </div>
          <textarea
            class="ed-code-area"
            value={codeDraft.value}
            onInput$={(e) => {
              codeDraft.value = (e.target as HTMLTextAreaElement).value;
            }}
          />
          {codeDraft.value.toLowerCase().includes(";base64,") && (
            <div style="display:flex;align-items:center;gap:0.35rem;font-size:0.72rem;color:#f59e0b;">
              <LuAlertTriangle style="width:13px;height:13px;" />
              Base64 media is rejected on save; use R2 URLs.
            </div>
          )}
        </div>
      )}
    </>
  );

  const leftRailBody = (
    <>
      {art.type === "video" ? (
        <>
          <div class="ed-rail-title" style="margin-bottom:0.15rem;">
            <div class="ed-rail-tabs" style="flex:1;">
              <button
                type="button"
                class={`ed-rail-tab ${leftRailTab.value === "layers" ? "is-active" : ""}`}
                onClick$={() => {
                  leftRailTab.value = "layers";
                }}
              >
                Layers
              </button>
              <button
                type="button"
                class={`ed-rail-tab ${leftRailTab.value === "assets" ? "is-active" : ""}`}
                onClick$={() => {
                  leftRailTab.value = "assets";
                }}
              >
                Assets
              </button>
            </div>
          </div>

          {leftRailTab.value === "layers" ? (
            <>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:0.35rem;margin-bottom:0.15rem;">
                <span style="font-size:0.68rem;color:var(--text-secondary);">
                  {timelineClips.value.length} clip{timelineClips.value.length === 1 ? "" : "s"}
                </span>
                <button
                  type="button"
                  class="ed-btn"
                  style="height:1.45rem;padding:0 0.45rem;font-size:0.68rem;"
                  onClick$={() => handleAddElement("text")}
                >
                  <LuPlus style="width:11px;height:11px;" /> Text
                </button>
              </div>
              {timelineClips.value.map((c) => (
                <div
                  key={c.hfId}
                  class={`ed-rail-card ${selectedEl.value?.hfId === c.hfId ? "is-active" : ""}`}
                >
                  <div class="ed-rail-row">
                    <button
                      type="button"
                      class="ed-rail-item"
                      onClick$={() => selectClipByHfId(c.hfId)}
                    >
                      T{c.trackIndex} · {c.label} ({c.start}s–{(c.start + c.duration).toFixed(1)}s)
                    </button>
                    <button
                      type="button"
                      class="ed-rail-note-btn"
                      title="Delete layer"
                      onClick$={async () => {
                        if (selectedEl.value?.hfId === c.hfId) selectedEl.value = null;
                        await dispatchSdkOp({ type: "removeElement", target: c.hfId });
                      }}
                    >
                      <LuTrash2 style="width:11px;height:11px;color:#ef4444;" />
                    </button>
                  </div>
                </div>
              ))}
            </>
          ) : (
            <>
              <div class="ed-asset-subtabs">
                <button
                  type="button"
                  class={`ed-rail-tab ${leftAssetTab.value === "image" ? "is-active" : ""}`}
                  style="border:1px solid var(--border);background:var(--surface-1);"
                  onClick$={() => {
                    leftAssetTab.value = "image";
                  }}
                >
                  <LuImage style="width:11px;height:11px;" /> Image
                </button>
                <button
                  type="button"
                  class={`ed-rail-tab ${leftAssetTab.value === "video" ? "is-active" : ""}`}
                  style="border:1px solid var(--border);background:var(--surface-1);"
                  onClick$={() => {
                    leftAssetTab.value = "video";
                  }}
                >
                  <LuVideo style="width:11px;height:11px;" /> Video
                </button>
                <button
                  type="button"
                  class={`ed-rail-tab ${leftAssetTab.value === "audio" ? "is-active" : ""}`}
                  style="border:1px solid var(--border);background:var(--surface-1);"
                  onClick$={() => {
                    leftAssetTab.value = "audio";
                  }}
                >
                  <LuMusic style="width:11px;height:11px;" /> Audio
                </button>
              </div>

              <div style="display:flex;align-items:center;justify-content:space-between;gap:0.35rem;margin-top:0.15rem;">
                <button
                  type="button"
                  class="ed-btn ed-btn-primary"
                  style="flex:1;height:1.65rem;justify-content:center;font-size:0.7rem;"
                  onClick$={() => {
                    showRailUpload.value = true;
                  }}
                >
                  <LuUpload style="width:11px;height:11px;" /> Upload Asset
                </button>
                <button
                  type="button"
                  class="ed-btn"
                  style="height:1.65rem;padding:0 0.45rem;"
                  title="Refresh assets"
                  onClick$={() => loadLeftAssets()}
                >
                  <LuRotateCcw style="width:11px;height:11px;" />
                </button>
              </div>

              <div class="ed-asset-grid">
                {leftAssetsLoading.value ? (
                  <div style="font-size:0.72rem;color:var(--text-secondary);padding:0.4rem;">
                    Loading {leftAssetTab.value} assets…
                  </div>
                ) : leftAssets.value.length === 0 ? (
                  <div style="font-size:0.72rem;color:var(--text-secondary);padding:0.4rem;line-height:1.4;">
                    No {leftAssetTab.value} assets yet. Click Upload Asset to add one.
                  </div>
                ) : (
                  leftAssets.value.map((m) => {
                    const url = m.url || m.local_url || "";
                    const label = m.name || m.filename || "Asset";
                    return (
                      <button
                        key={m.id}
                        type="button"
                        class="ed-asset-card"
                        title={`Add "${label}" at ${currentTime.value.toFixed(1)}s`}
                        onClick$={() => {
                          if (!url || url.startsWith("data:")) {
                            alert("Selected asset does not have a hosted/HTTP URL.");
                            return;
                          }
                          insertElementToArtifact(
                            leftAssetTab.value,
                            url,
                            m.alt_text || label,
                          );
                        }}
                      >
                        {leftAssetTab.value === "image" && url ? (
                          <img
                            src={url}
                            alt={label}
                            width={40}
                            height={40}
                            class="ed-asset-thumb"
                          />
                        ) : (
                          <div class="ed-asset-thumb">
                            {leftAssetTab.value === "video" ? (
                              <LuVideo style="width:16px;height:16px;" />
                            ) : (
                              <LuMusic style="width:16px;height:16px;" />
                            )}
                          </div>
                        )}
                        <div style="flex:1;min-width:0;">
                          <div style="font-size:0.73rem;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                            {label}
                          </div>
                          <div style="font-size:0.65rem;color:var(--text-secondary);">
                            + Add at {currentTime.value.toFixed(1)}s
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </>
          )}
        </>
      ) : (
        <>
          <div class="ed-rail-title">
            <span>
              {art.type === "carousel"
                ? "Cards"
                : art.type === "slides"
                  ? "Slides"
                  : "Sections"}
            </span>
            <div style="display:inline-flex;gap:0.25rem;align-items:center;">
              {commentsList.value.length > 0 && (
                <button
                  type="button"
                  class="ed-btn ed-btn-primary"
                  style="height:1.45rem;padding:0 0.4rem;font-size:0.66rem;"
                  onClick$={handleApplyComments}
                  title="Send all pinned notes to AI"
                >
                  <LuSparkles style="width:10px;height:10px;" /> Apply ({commentsList.value.length})
                </button>
              )}
              <button
                type="button"
                class="ed-btn"
                style="height:1.45rem;padding:0 0.4rem;font-size:0.68rem;"
                onClick$={handleAddSlideOrSection}
              >
                <LuPlus style="width:11px;height:11px;" />{" "}
                {art.type === "report" ? "Section" : "Slide"}
              </button>
            </div>
          </div>
          {slidesList.value.map((sl) => {
            const isExpanded = expandedNoteHfId.value === sl.hfId;
            const hasNote = sl.comment.length > 0 || sl.childCommentsCount > 0;
            return (
              <div
                key={sl.hfId}
                class={`ed-rail-card ${currentSlideIndex.value === sl.index ? "is-active" : ""}`}
              >
                <div class="ed-rail-row">
                  <button
                    type="button"
                    class="ed-rail-item"
                    onClick$={() => {
                      currentSlideIndex.value = sl.index;
                      iframeRef.value?.contentWindow?.postMessage(
                        { channel: "bk-artifact-host", op: "selectHfId", hfId: sl.hfId },
                        "*",
                      );
                    }}
                  >
                    {sl.index + 1}. {sl.title}
                  </button>
                  <button
                    type="button"
                    class={`ed-rail-note-btn ${hasNote ? "has-note" : ""}`}
                    title="Add AI improvement note for this slide/section"
                    onClick$={() => {
                      expandedNoteHfId.value = isExpanded ? null : sl.hfId;
                    }}
                  >
                    <LuMessageSquarePlus style="width:12px;height:12px;" />
                  </button>
                </div>

                {(isExpanded || sl.comment) && (
                  <div class="ed-rail-note-box">
                    {isExpanded && (
                      <textarea
                        rows={2}
                        value={sl.comment}
                        placeholder={`Note for ${art.type === "report" ? "section" : "slide"} ${sl.index + 1} (AI will use this)...`}
                        onChange$={async (e) => {
                          const val = (e.target as HTMLTextAreaElement).value.trim();
                          await dispatchSdkOp({
                            type: "setAttribute",
                            target: sl.hfId,
                            name: "data-comment",
                            value: val || null,
                          });
                        }}
                        style="width:100%;box-sizing:border-box;padding:0.35rem 0.45rem;border-radius:0.4rem;border:1px solid var(--border);background:var(--surface-1);color:var(--text-primary);font-size:0.72rem;font-family:inherit;resize:vertical;"
                      />
                    )}
                    {!isExpanded && sl.comment && (
                      <div style="font-size:0.7rem;color:#f59e0b;line-height:1.3;padding:0.15rem 0.2rem;">
                        "{sl.comment}"
                      </div>
                    )}
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:0.25rem;">
                      <button
                        type="button"
                        class="ed-btn ed-btn-primary"
                        style="flex:1;justify-content:center;height:1.55rem;font-size:0.68rem;"
                        onClick$={() => handleImproveSectionWithAi(sl)}
                      >
                        <LuSparkles style="width:11px;height:11px;" /> Improve with AI
                      </button>
                      {sl.comment && (
                        <button
                          type="button"
                          class="ed-btn"
                          style="height:1.55rem;padding:0 0.4rem;font-size:0.68rem;"
                          onClick$={() =>
                            dispatchSdkOp({
                              type: "setAttribute",
                              target: sl.hfId,
                              name: "data-comment",
                              value: null,
                            })
                          }
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {isDeck && activeSlide && (
            <div style="margin-top:0.5rem;padding-top:0.5rem;border-top:1px solid var(--border);display:flex;flex-direction:column;gap:0.3rem;">
              <span style="font-size:0.68rem;font-weight:700;color:var(--text-secondary);text-transform:uppercase;">
                Speaker Notes (Slide {activeSlide.index + 1})
              </span>
              <textarea
                rows={3}
                value={activeSlide.notes}
                placeholder="Add speaker notes..."
                onChange$={async (e) => {
                  const comp = compRef.value as Composition | undefined;
                  if (!comp) return;
                  const nextNotes = (e.target as HTMLTextAreaElement).value;
                  const notesId = findNotesHfIdForSlide(comp, activeSlide.hfId);
                  if (notesId) {
                    await dispatchSdkOp({ type: "setText", target: notesId, value: nextNotes });
                  } else {
                    await dispatchSdkOp({
                      type: "addElement",
                      parent: activeSlide.hfId,
                      index: 999,
                      html: `<aside class="notes">${nextNotes.replace(/</g, "&lt;")}</aside>`,
                    });
                  }
                }}
                style="width:100%;box-sizing:border-box;padding:0.4rem;border-radius:0.4rem;border:1px solid var(--border);background:var(--surface-1);color:var(--text-primary);font-size:0.72rem;resize:vertical;font-family:inherit;"
              />
            </div>
          )}
        </>
      )}

      <div style="margin-top:auto;padding-top:0.75rem;border-top:1px solid var(--border);display:flex;flex-direction:column;gap:0.35rem;">
        <button
          type="button"
          class="ed-btn"
          style="width:100%;justify-content:center;"
          onClick$={() => {
            probeNonce.value = generatePreviewNonce();
            isolationStatus.value = "Running isolation probe…";
            runProbe.value = true;
          }}
        >
          <LuShieldCheck style="width:13px;height:13px;color:#10b981;" /> Run Isolation Test
        </button>
        {isolationStatus.value && (
          <div style="font-size:0.66rem;line-height:1.35;color:var(--text-secondary);word-break:break-word;">
            {isolationStatus.value}
          </div>
        )}
      </div>
    </>
  );

  const videoTimelineEl =
    art.type === "video" ? (
      <ArtifactVideoTimeline
        clips={timelineClips.value}
        totalDuration={totalDuration.value}
        currentTime={currentTime.value}
        playing={isPlaying.value}
        selectedHfId={selectedEl.value?.hfId || null}
        zoom={timelineZoom.value}
        expanded={timelineExpanded.value}
        canExpand={!isCompactViewport.value}
        onZoomChange$={(z) => {
          timelineZoom.value = z;
        }}
        onToggleExpand$={() => {
          timelineExpanded.value = !timelineExpanded.value;
        }}
        onTogglePlay$={() => {
          isPlaying.value = !isPlaying.value;
        }}
        onSeek$={(t) => {
          currentTime.value = t;
          seekTime.value = t;
          seekNonce.value = seekNonce.value + 1;
        }}
        onSelectClip$={(hfId) => selectClipByHfId(hfId)}
        onSetTiming$={(hfId, start, duration, trackIndex) =>
          dispatchSdkOp({
            type: "setTiming",
            target: hfId,
            start,
            duration,
            trackIndex,
          })
        }
        onMoveTrack$={(fromTrack, toTrack) => handleMoveTrack(fromTrack, toTrack)}
        onToggleTrackHidden$={(trackIdx, hide) => handleToggleTrackHidden(trackIdx, hide)}
        onAddClip$={(kind) => handleAddElement(kind)}
      />
    ) : null;

  return (
    <div
      ref={shellRef}
      class={`page-full ed-shell ${isCompactViewport.value ? "is-compact" : ""} ${isCompactViewport.value && !isMobileDrawer.value ? "is-desktop-inline" : ""}`}
    >
      <div class="ed-main-col">
        <div class="ed-header">
          <div class="ed-header-top-row">
            <div class="ed-header-left">
              <button
                type="button"
                class="ed-btn"
                onClick$={() => nav("/dashboard/artifacts/")}
                title="Back to Artifacts"
              >
                <LuArrowLeft style="width:13px;height:13px;" />
              </button>
              <button
                type="button"
                class={`ed-btn ed-rail-toggle-btn ${showLeftRail.value ? "is-active" : ""}`}
                style="padding:0 0.5rem;"
                onClick$={() => {
                  showLeftRail.value = !showLeftRail.value;
                }}
                title={showLeftRail.value ? "Hide Outline & Notes" : "Show Outline & Notes"}
              >
                <LuPanelLeft style="width:13px;height:13px;" />
              </button>
              <input
                type="text"
                class="ed-name-input"
                value={editName.value}
                onInput$={(e) => {
                  editName.value = (e.target as HTMLInputElement).value;
                }}
                onChange$={() => handleSaveNow()}
              />
              {saveStatus.value && (
                <span class="ed-save-inline">
                  {saveStatus.value === "saving" ? (
                    <>
                      <LuLoader style="width:13px;height:13px;" class="ed-spin" /> Saving...
                    </>
                  ) : saveStatus.value === "saved" ? (
                    <>
                      <LuCheck style="width:13px;height:13px;color:#10b981;" /> Saved
                    </>
                  ) : (
                    <span style="color:#f59e0b;">{saveStatus.value}</span>
                  )}
                </span>
              )}
            </div>

            <div class="ed-header-center">
              {isCarousel && (
                <div class="ed-mode-switch">
                  <button
                    type="button"
                    class={`ed-mode-pill ${designMode.value === "design" ? "is-active" : ""}`}
                    onClick$={() => {
                      designMode.value = "design";
                      if (rightTab.value === "caption") rightTab.value = "design";
                    }}
                  >
                    Design
                  </button>
                  <button
                    type="button"
                    class={`ed-mode-pill ${designMode.value === "caption" ? "is-active" : ""}`}
                    onClick$={() => {
                      designMode.value = "caption";
                      rightTab.value = "caption";
                      showRightSide.value = true;
                    }}
                  >
                    Caption
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              class={`ed-btn ed-mobile-side-btn ${showRightSide.value ? "is-active" : ""}`}
              style="padding:0 0.5rem;"
              onClick$={() => {
                showRightSide.value = !showRightSide.value;
              }}
              title="Open Chat, Design & Caption sidebar"
            >
              <LuPanelRight style="width:13px;height:13px;" />
            </button>
          </div>

          <div class="ed-header-right">
            <button type="button" class="ed-btn" disabled={!canUndo.value} onClick$={handleUndo} title="Undo (⌘Z)">
              <LuUndo2 style="width:13px;height:13px;" />
            </button>
            <button
              type="button"
              class="ed-btn"
              disabled={!canRedo.value}
              onClick$={handleRedo}
              title="Redo (⇧⌘Z)"
            >
              <LuRedo2 style="width:13px;height:13px;" />
            </button>
            <div style="position:relative;">
              <button
                type="button"
                class={`ed-btn ${showHistoryMenu.value ? "is-active" : ""}`}
                style="padding:0 0.45rem;gap:0.25rem;"
                disabled={historyList.value.length === 0}
                onClick$={() => {
                  showHistoryMenu.value = !showHistoryMenu.value;
                }}
                title="In-memory edit history"
              >
                <LuHistory style="width:13px;height:13px;" />
                {historyList.value.length > 0 && (
                  <span style="font-size:0.68rem;font-variant-numeric:tabular-nums;">
                    {historyList.value.length}
                  </span>
                )}
              </button>
              {showHistoryMenu.value && historyList.value.length > 0 && (
                <div style="position:absolute;top:calc(100% + 6px);right:0;width:230px;max-height:280px;overflow-y:auto;background:var(--surface-2);border:1px solid var(--border);border-radius:0.6rem;padding:0.25rem;display:flex;flex-direction:column;gap:2px;box-shadow:0 10px 26px rgba(0,0,0,0.3);z-index:60;">
                  <div style="font-size:0.64rem;font-weight:700;text-transform:uppercase;color:var(--text-secondary);padding:0.25rem 0.45rem;">
                    Session Versions
                  </div>
                  {historyList.value.map((ver) => (
                    <button
                      key={ver.id}
                      type="button"
                      class="ed-scope-item"
                      onClick$={() => handleRestoreVersion(ver.id)}
                    >
                      <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                        {ver.label}
                      </span>
                      <span style="font-size:0.64rem;color:var(--text-secondary);flex-shrink:0;">
                        {new Date(ver.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {isCarousel && (() => {
              const activeRatioSpec =
                CAROUSEL_ASPECT_RATIOS.find((r) => r.id === ratioValue) || CAROUSEL_ASPECT_RATIOS[0];
              const topPlatform = metadataObj.value.platform || activeRatioSpec.platform || "linkedin";
              return (
                <div style="position:relative;">
                  <button
                    type="button"
                    class="ed-btn"
                    style="padding:0 0.55rem;"
                    onClick$={() => {
                      ratioMenuOpen.value = !ratioMenuOpen.value;
                    }}
                    title="Aspect ratio & social platform"
                  >
                    <span
                      dangerouslySetInnerHTML={getArtifactPlatformIconSvg(topPlatform)}
                      style="width:13px;height:13px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;"
                    />
                    <span>{activeRatioSpec.label}</span>
                    <LuChevronDown style="width:11px;height:11px;opacity:0.7;" />
                  </button>
                  {ratioMenuOpen.value && (
                    <div style="position:absolute;top:calc(100% + 6px);right:0;min-width:170px;background:var(--surface-2);border:1px solid var(--border);border-radius:0.6rem;padding:0.25rem;display:flex;flex-direction:column;gap:2px;box-shadow:0 10px 26px rgba(0,0,0,0.28);z-index:50;">
                      {CAROUSEL_ASPECT_RATIOS.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          class={`ed-scope-item ${r.id === ratioValue ? "is-active" : ""}`}
                          onClick$={() => {
                            ratioMenuOpen.value = false;
                            handleAspectRatioChange(r.id);
                          }}
                        >
                          <span style="display:inline-flex;align-items:center;gap:0.45rem;">
                            <span
                              dangerouslySetInnerHTML={getArtifactPlatformIconSvg(r.platform)}
                              style="width:13px;height:13px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;"
                            />
                            <span>{r.label}</span>
                          </span>
                          {r.id === ratioValue && <LuCheck style="width:12px;height:12px;" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
            {art.prev_html && (
              <button type="button" class="ed-btn" onClick$={handleRevertAgent} title="Undo last agent write">
                <LuRotateCcw style="width:13px;height:13px;" /> Undo AI
              </button>
            )}
            <button
              type="button"
              class={`ed-btn ${commentMode.value ? "is-active" : ""}`}
              onClick$={() => {
                commentMode.value = !commentMode.value;
              }}
              title="Pin comment anywhere on canvas"
            >
              <LuMessageSquarePlus style="width:13px;height:13px;" />
              Notes{commentsList.value.length > 0 ? ` (${commentsList.value.length})` : ""}
            </button>
            <button
              type="button"
              class="ed-btn"
              style="padding:0 0.5rem;"
              onClick$={() => handleSaveNow()}
              title="Save"
            >
              <LuSave style="width:13px;height:13px;" />
            </button>
            <button
              type="button"
              class="ed-btn"
              style="padding:0 0.5rem;"
              onClick$={() => {
                showPresent.value = true;
              }}
              title="Present"
            >
              <LuPlay style="width:13px;height:13px;" />
            </button>
            {isCarousel && (
              <button
                type="button"
                class="ed-btn"
                onClick$={() => {
                  showSocialPost.value = true;
                }}
              >
                <span
                  dangerouslySetInnerHTML={getArtifactPlatformIconSvg(metadataObj.value.platform || "linkedin")}
                  style="width:13px;height:13px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;"
                />
                Post
              </button>
            )}
            <button
              type="button"
              class="ed-btn ed-btn-primary"
              style="padding:0 0.5rem;"
              onClick$={() => {
                showShare.value = true;
              }}
              title={art.is_published === 1 ? "Published" : "Share"}
            >
              <LuShare2 style="width:13px;height:13px;" />
            </button>
            {art.type === "video" && (
              <>
                <button
                  type="button"
                  class="ed-btn"
                  onClick$={handleOpenInStudio}
                  disabled={studioOpening.value}
                  title="Open in HyperFrames Studio"
                >
                  <LuExternalLink style="width:13px;height:13px;" />
                  <span>{studioOpening.value ? "Opening..." : "Open in Studio"}</span>
                </button>
                {studioActive.value && (
                  <button
                    type="button"
                    class="ed-btn"
                    onClick$={handlePullFromStudio}
                    disabled={studioPulling.value}
                    title="Pull changes from HyperFrames Studio"
                  >
                    <LuRotateCcw style="width:13px;height:13px;" />
                    <span>{studioPulling.value ? "Pulling..." : "Pull"}</span>
                  </button>
                )}
              </>
            )}
            <button
              type="button"
              class="ed-btn"
              style="padding:0 0.5rem;"
              onClick$={() => {
                showExport.value = true;
              }}
              title="Export"
            >
              <LuDownload style="width:13px;height:13px;" />
            </button>
          </div>
        </div>

        <div class={`ed-body ${!isCompactViewport.value && showLeftRail.value ? "has-rail" : ""}`}>
          {!isCompactViewport.value && showLeftRail.value && (
            <aside class="ed-rail">{leftRailBody}</aside>
          )}

          <div class="ed-center-col">
            <div class="ed-canvas-wrap">
              <div class="ed-stage-area">
                {art.type === "video" ? (
                  <ArtifactVideoPlayer
                    html={renderedHtml.value || art.html}
                    css={art.css}
                    js={art.js}
                    title={art.name}
                    selectedHfId={selectedEl.value?.hfId || null}
                    commentMode={commentMode.value}
                    seekTime={seekTime.value}
                    seekNonce={seekNonce.value}
                    playing={isPlaying.value}
                    onTimeUpdate$={(t, dur) => {
                      currentTime.value = t;
                      if (dur > 0) totalDuration.value = dur;
                    }}
                    onPlayingChange$={(playing) => {
                      isPlaying.value = playing;
                    }}
                    onTogglePlay$={() => {
                      isPlaying.value = !isPlaying.value;
                    }}
                    onSelectElement$={(sel) => {
                      if (!sel) {
                        selectedEl.value = null;
                        return;
                      }
                      const comp = compRef.value as Composition | undefined;
                      const matched = comp?.getElement(sel.hfId);
                      selectedEl.value = matched
                        ? {
                          ...sel,
                          timing: {
                            start: matched.start ?? 0,
                            duration: resolveElementDuration(matched),
                            trackIndex: matched.trackIndex ?? 0,
                          },
                        }
                        : sel;
                    }}
                    onBridgeText$={(hfId, val) => dispatchSdkOp({ type: "setText", target: hfId, value: val })}
                    onBridgeStyle$={(hfId, styles) => dispatchSdkOp({ type: "setStyle", target: hfId, styles })}
                    onBridgeComment$={(hfId, comment) =>
                      dispatchSdkOp({ type: "setAttribute", target: hfId, name: "data-comment", value: comment })
                    }
                    onBridgeRemoveElement$={async (hfId) => {
                      if (selectedEl.value?.hfId === hfId) selectedEl.value = null;
                      await dispatchSdkOp({ type: "removeElement", target: hfId });
                    }}
                    onBridgeUndo$={handleUndo}
                    onBridgeRedo$={handleRedo}
                  />
                ) : showAllSlides.value ? (
                  <div class="ed-canvas-grid">
                    {slidesList.value.map((sl) => {
                      const { gridW, gridH, srcdocs } = gridPreviewData.value;
                      const gridDoc = srcdocs[sl.index] || "";
                      return (
                        <button
                          key={sl.hfId}
                          type="button"
                          class={`ed-thumb-card ${currentSlideIndex.value === sl.index ? "is-active" : ""}`}
                          style={`width:${gridW}px;height:${gridH}px;border-radius:0.5rem;`}
                          onClick$={() => {
                            currentSlideIndex.value = sl.index;
                            showAllSlides.value = false;
                          }}
                        >
                          <span class="ed-thumb-idx">{sl.index + 1}</span>
                          {(sl.comment || sl.childCommentsCount > 0) && (
                            <span style="position:absolute;right:5px;top:5px;z-index:3;width:8px;height:8px;border-radius:999px;background:#f59e0b;pointer-events:none;" />
                          )}
                          {gridDoc ? (
                            <iframe
                              sandbox=""
                              srcdoc={gridDoc}
                              title={`Slide ${sl.index + 1}`}
                              style="width:100%;height:100%;border:none;pointer-events:none;display:block;background:transparent;"
                            />
                          ) : (
                            <span style="font-size:0.75rem;color:var(--text-secondary);padding:0.5rem;">
                              {sl.index + 1}. {sl.title}
                            </span>
                          )}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      class="ed-thumb-card"
                      style={`width:${gridPreviewData.value.gridW}px;height:${gridPreviewData.value.gridH}px;border-radius:0.5rem;border-style:dashed;flex-direction:column;gap:0.35rem;`}
                      onClick$={async () => {
                        await handleAddSlideOrSection();
                        showAllSlides.value = false;
                      }}
                    >
                      <LuPlus style="width:18px;height:18px;color:var(--text-secondary);" />
                      <span style="font-size:0.75rem;color:var(--text-secondary);">
                        {art.type === "report" ? "Add section" : "Add slide"}
                      </span>
                    </button>
                  </div>
                ) : (
                  <iframe
                    ref={iframeRef}
                    class="ed-iframe"
                    sandbox="allow-scripts"
                    srcdoc={previewSrcdoc.value}
                    title={art.name}
                  />
                )}
              </div>

              {art.type !== "video" && (
                <div class="ed-canvas-controls">
                  <div class="ed-zoom-pill">
                    <button
                      type="button"
                      class="ed-zoom-btn"
                      onClick$={() => {
                        const minZ = isCarousel ? 0.24 : 0.4;
                        const step = isCarousel ? 0.06 : 0.1;
                        carouselZoom.value = Math.max(minZ, Math.round((carouselZoom.value - step) * 100) / 100);
                      }}
                      title="Zoom out"
                    >
                      <LuMinus style="width:13px;height:13px;" />
                    </button>
                    <button
                      type="button"
                      onClick$={() => {
                        carouselZoom.value = isCarousel ? 0.35 : 1;
                      }}
                      style="border:none;background:transparent;color:inherit;cursor:pointer;font-variant-numeric:tabular-nums;min-width:36px;text-align:center;font-weight:600;padding:0;font-size:inherit;"
                      title="Reset zoom"
                    >
                      {Math.round(carouselZoom.value * 100)}%
                    </button>
                    <button
                      type="button"
                      class="ed-zoom-btn"
                      onClick$={() => {
                        const maxZ = isCarousel ? 1.1 : 1.5;
                        const step = isCarousel ? 0.06 : 0.1;
                        carouselZoom.value = Math.min(maxZ, Math.round((carouselZoom.value + step) * 100) / 100);
                      }}
                      title="Zoom in"
                    >
                      <LuPlus style="width:13px;height:13px;" />
                    </button>
                  </div>

                  <div class="ed-floating-bar">
                    <div class="ed-scope-wrap">
                      <button
                        type="button"
                        class="ed-btn"
                        style="border-radius:0.75rem;height:2.1rem;padding:0 0.7rem;font-size:0.74rem;gap:0.3rem;"
                        onClick$={() => {
                          scopeMenuOpen.value = !scopeMenuOpen.value;
                        }}
                        title="Select target slide or all slides"
                      >
                        <LuSparkles style="width:12px;height:12px;" />
                        <span>
                          {floatingScope.value === "all"
                            ? art.type === "report"
                              ? "All sections"
                              : "All slides"
                            : `${art.type === "report" ? "Section" : "Slide"} ${currentSlideIndex.value + 1}`}
                        </span>
                        <LuChevronDown style="width:11px;height:11px;opacity:0.75;" />
                      </button>

                      {scopeMenuOpen.value && (
                        <div class="ed-scope-menu">
                          <button
                            type="button"
                            class={`ed-scope-item ${floatingScope.value === "all" ? "is-active" : ""}`}
                            onClick$={() => {
                              floatingScope.value = "all";
                              scopeMenuOpen.value = false;
                            }}
                          >
                            <span>{art.type === "report" ? "All sections" : "All slides"}</span>
                            {floatingScope.value === "all" && <LuCheck style="width:12px;height:12px;" />}
                          </button>
                          {slidesList.value.map((sl) => {
                            const isSel =
                              floatingScope.value === "current" && currentSlideIndex.value === sl.index;
                            return (
                              <button
                                key={sl.hfId}
                                type="button"
                                class={`ed-scope-item ${isSel ? "is-active" : ""}`}
                                onClick$={() => {
                                  floatingScope.value = "current";
                                  currentSlideIndex.value = sl.index;
                                  scopeMenuOpen.value = false;
                                }}
                              >
                                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                                  {art.type === "report" ? "Section" : "Slide"} {sl.index + 1}
                                </span>
                                {isSel && <LuCheck style="width:12px;height:12px;" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <input
                      type="text"
                      value={floatingPrompt.value}
                      placeholder="Ask AI to change anything..."
                      onInput$={(e) => {
                        floatingPrompt.value = (e.target as HTMLInputElement).value;
                      }}
                      onKeyDown$={(e) => {
                        if (e.key === "Enter") handleFloatingPromptSubmit();
                      }}
                      style="flex:1;min-width:0;border:none;background:transparent;color:var(--text-primary);font-size:0.8125rem;outline:none;"
                    />
                    <button
                      type="button"
                      class="ed-btn ed-btn-primary"
                      style="border-radius:0.75rem;height:2.1rem;width:2.1rem;padding:0;justify-content:center;"
                      disabled={!floatingPrompt.value.trim()}
                      onClick$={handleFloatingPromptSubmit}
                      title="Send prompt"
                    >
                      <LuSend style="width:13px;height:13px;" />
                    </button>
                  </div>

                  {slidesList.value.length > 0 && (
                    <button
                      type="button"
                      class={`ed-grid-btn ${showAllSlides.value ? "is-active" : ""}`}
                      onClick$={() => {
                        showAllSlides.value = !showAllSlides.value;
                      }}
                      title={showAllSlides.value ? "Back to canvas" : "View all slides on canvas"}
                    >
                      <LuLayoutGrid style="width:14px;height:14px;" />
                      <span>{slidesList.value.length}</span>
                    </button>
                  )}
                </div>
              )}

              {runProbe.value && (
                <iframe
                  ref={probeIframeRef}
                  sandbox="allow-scripts"
                  srcdoc={buildIsolationProbeSrcdoc(probeNonce.value)}
                  style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;"
                  title="Sandbox Isolation Probe"
                />
              )}
            </div>

            {!showAllSlides.value && isDeck && slidesList.value.length > 0 && (
              <div class="ed-thumbs">
                {slidesList.value.map((sl) => {
                  const { thumbW, thumbH, srcdocs } = thumbPreviewData.value;
                  const thumbDoc = srcdocs[sl.index] || "";
                  return (
                    <button
                      key={sl.hfId}
                      type="button"
                      title={`${sl.index + 1}. ${sl.title}`}
                      class={`ed-thumb-card ${currentSlideIndex.value === sl.index ? "is-active" : ""}`}
                      style={`width:${thumbW}px;height:${thumbH}px;`}
                      onClick$={() => {
                        currentSlideIndex.value = sl.index;
                      }}
                    >
                      <span class="ed-thumb-idx">{sl.index + 1}</span>
                      {(sl.comment || sl.childCommentsCount > 0) && (
                        <span style="position:absolute;right:3px;top:3px;z-index:3;width:7px;height:7px;border-radius:999px;background:#f59e0b;pointer-events:none;" />
                      )}
                      {thumbDoc ? (
                        <iframe
                          sandbox=""
                          srcdoc={thumbDoc}
                          title={`Slide ${sl.index + 1}`}
                          style="width:100%;height:100%;border:none;pointer-events:none;display:block;background:transparent;"
                        />
                      ) : (
                        <span style="font-size:0.65rem;color:var(--text-secondary);padding:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                          {sl.title}
                        </span>
                      )}
                    </button>
                  );
                })}
                <button
                  type="button"
                  class="ed-thumb-card"
                  style={`width:${thumbPreviewData.value.thumbW}px;height:${thumbPreviewData.value.thumbH}px;border-style:dashed;`}
                  onClick$={handleAddSlideOrSection}
                  title="Add slide"
                >
                  <LuPlus style="width:15px;height:15px;color:var(--text-secondary);" />
                </button>
              </div>
            )}

            {!isCompactViewport.value && !timelineExpanded.value && videoTimelineEl}
          </div>

          {!isCompactViewport.value && (
            <aside class="ed-side">
              {rightSidebarTabs}
              {rightSidebarBody}
            </aside>
          )}
        </div>

        {(isCompactViewport.value || timelineExpanded.value) && videoTimelineEl}
      </div>

      {isCompactViewport.value && !isMobileDrawer.value && showRightSide.value && (
        <aside class="ed-side is-top-to-bottom">
          {rightSidebarTabs}
          {rightSidebarBody}
        </aside>
      )}

      {isMobileDrawer.value && (
        <SlideOver
          open={showRightSide}
          title={art.name}
          noPadding
          placement="right"
          width="380px"
          zIndex={99999}
          onClose$={() => {
            showRightSide.value = false;
          }}
        >
          <div style="display:flex;flex-direction:column;height:100%;min-height:0;background:var(--surface-2);">
            {rightSidebarTabs}
            {rightSidebarBody}
          </div>
        </SlideOver>
      )}

      {isCompactViewport.value && (
        <SlideOver
          open={showLeftRail}
          title={
            art.type === "video"
              ? "Layers & Assets"
              : art.type === "carousel"
                ? "Cards"
                : art.type === "slides"
                  ? "Slides"
                  : "Sections"
          }
          noPadding
          placement="left"
          width="280px"
          zIndex={99998}
          onClose$={() => {
            showLeftRail.value = false;
          }}
        >
          <div class="ed-rail ed-rail-drawer">{leftRailBody}</div>
        </SlideOver>
      )}

      {showShare.value && (
        <ArtifactShareModal
          artifact={art}
          onUpdated$={(next) => {
            artifact.value = next;
          }}
          onClose$={() => {
            showShare.value = false;
          }}
        />
      )}

      {showPresent.value && (
        <ArtifactPresentModal
          artifact={art}
          initialSlideIndex={currentSlideIndex.value}
          notesList={slidesList.value.map((s) => s.notes)}
          onClose$={() => {
            showPresent.value = false;
          }}
        />
      )}

      {showExport.value && (
        <ArtifactExportModal
          artifact={art}
          onUpdated$={async (next) => {
            artifact.value = next;
            await initComposition(next.html, next.type);
          }}
          onOpenSocialPost$={() => {
            showSocialPost.value = true;
          }}
          onClose$={() => {
            showExport.value = false;
          }}
        />
      )}

      {showSocialPost.value && (
        <ArtifactSocialPostModal
          artifact={art}
          slideCount={slidesList.value.length || 1}
          onCaptionChanged$={handleUpdateCaption}
          onPosted$={async () => {
            try {
              artifact.value = await getArtifact(art.id);
            } catch {
              // non-fatal
            }
          }}
          onClose$={() => {
            showSocialPost.value = false;
          }}
        />
      )}

      {mediaPickerOpen.value && (
        <MediaPickerModal
          key={`${mediaPickerKind.value}-${mediaPickerTargetHfId.value || "add"}`}
          open={mediaPickerOpen}
          filterType={mediaPickerKind.value === "audio" ? "all" : mediaPickerKind.value}
          zIndex={100001}
          onSelected$={handleMediaPicked}
        />
      )}

      {showRailUpload.value && (
        <MediaModal
          open={showRailUpload}
          zIndex={100002}
          onUploaded$={async (item) => {
            showRailUpload.value = false;
            await loadLeftAssets();
            const url = item.url || item.local_url || "";
            if (url && !url.startsWith("data:")) {
              const kind: "image" | "video" | "audio" =
                item.file_type === "video"
                  ? "video"
                  : item.mime_type?.startsWith("audio/")
                    ? "audio"
                    : "image";
              await insertElementToArtifact(kind, url, item.alt_text || item.name || item.filename);
            }
          }}
        />
      )}
    </div>
  );
});

export const head: DocumentHead = {
  title: "Edit Artifact — BusinessKit",
};

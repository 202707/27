// src/routes/dashboard/artifacts/index.tsx
//
// Artifacts Dashboard — table view of all slides, reports, carousels, and video compositions.
// Features prompt-bar type dropdown, Insights-style icon filter bar + [+] template picker modal,
// Category-style table layout, and zero-latency module-level session caching.

import {
  component$,
  useSignal,
  useComputed$,
  useVisibleTask$,
  useStylesScoped$,
  $,
} from "@builder.io/qwik";
import { useNavigate, type DocumentHead } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import { type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import {
  LuSparkles,
  LuFileText,
  LuPresentation,
  LuVideo,
  LuLayers,
  LuLayoutGrid,
  LuPlus,
  LuTrash2,
  LuArchive,
  LuGlobe,
  LuLock,
  LuLoader,
  LuArrowRight,
  LuRotateCw,
  LuSearch,
  LuX,
  LuChevronDown,
  LuCheck,
  LuSettings,
  LuCopy,
  LuExternalLink,
  LuSend,
} from "@qwikest/icons/lucide";
import {
  listArtifacts,
  createArtifact,
  updateArtifact,
  publishArtifact,
  unpublishArtifact,
  getArtifactShareInfo,
  deleteArtifact,
  archiveArtifact,
  startChatSession,
  sendChatMessage,
} from "~/lib/ipc";
import { detectDefaultAiConnection } from "~/lib/agent-config";
import { DomainSelector } from "~/components/agents";
import { ARTIFACT_TEMPLATE_PRESETS, getStarterHtml } from "~/lib/artifacts/templates";
import type {
  ArtifactRecord,
  ArtifactShareInfo,
  ArtifactType,
  ChatToolCallPayload,
  ChatDonePayload,
  ChatErrorPayload,
} from "~/lib/types";

const artifactsSessionCache: { current: ArtifactRecord[] | null } = { current: null };

const ARTIFACT_TYPE_OPTIONS: Array<{ id: ArtifactType; label: string }> = [
  { id: "report", label: "Report" },
  { id: "carousel", label: "Carousel" },
  { id: "slides", label: "Slides" },
  { id: "video", label: "Video" },
];

const DOMAIN_FILTER_OPTIONS = [
  { id: "all", label: "All Domains" },
  { id: "social", label: "Social" },
  { id: "shop", label: "Shop" },
  { id: "crm", label: "CRM" },
  { id: "content", label: "Content" },
  { id: "inbox", label: "Inbox" },
  { id: "pages", label: "Pages" },
];

const STYLES = `
  .art-page {
    width: 100%;
  }
  .art-hero {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 1rem;
    padding: 1.15rem 1.25rem;
    margin-bottom: 1.25rem;
  }
  .art-prompt-row {
    display: flex;
    gap: 0.55rem;
    align-items: center;
    margin-top: 0.75rem;
  }
  .art-type-dd-wrap {
    position: relative;
    flex-shrink: 0;
  }
  .art-type-dd-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    height: 2.5rem;
    padding: 0 0.75rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-primary);
    font-size: 0.8125rem;
    font-weight: 500;
    cursor: pointer;
    min-width: 120px;
    justify-content: space-between;
    transition: border-color 0.15s ease;
  }
  .art-type-dd-btn:hover {
    border-color: var(--accent, #6366f1);
  }
  .art-dd-menu {
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    width: 175px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    padding: 0.25rem;
    display: flex;
    flex-direction: column;
    gap: 2px;
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.22);
    z-index: 100;
  }
  .art-dd-menu.align-right {
    left: auto;
    right: 0;
  }
  .art-dd-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    width: 100%;
    padding: 0.375rem 0.5rem;
    border: none;
    border-radius: 0.375rem;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.75rem;
    font-weight: 400;
    cursor: pointer;
    text-align: left;
    transition: background 0.15s;
  }
  .art-dd-item:hover {
    background: var(--surface-3);
    color: var(--text-primary);
  }
  .art-dd-item.is-active {
    background: var(--surface-3);
    font-weight: 600;
    color: var(--text-primary);
  }
  .art-input {
    flex: 1;
    min-width: 0;
    height: 2.5rem;
    padding: 0 0.85rem;
    border-radius: 0.6rem;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-primary);
    font-size: 0.875rem;
    outline: none;
  }
  .art-input:focus {
    border-color: var(--accent, #6366f1);
  }
  .art-primary-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    height: 2.5rem;
    padding: 0 1rem;
    border-radius: 0.6rem;
    border: none;
    background: var(--button-primary-bg, #6366f1);
    color: var(--button-primary-text, #fff);
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }
  @keyframes art-spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  .art-spin {
    animation: art-spin 0.75s linear infinite;
  }
  .art-primary-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  /* Insights-matched filter bar */
  .filter-bar-container {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    width: 100%;
    box-sizing: border-box;
    flex-wrap: wrap;
    margin-bottom: 1rem;
  }
  .category-toggle-container {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    background: var(--surface-2);
    padding: 2px;
    border-radius: 0.5rem;
    height: 34px;
    box-sizing: border-box;
    border: 1px solid var(--border);
    overflow-x: auto;
    overflow-y: hidden;
    scrollbar-width: none;
    max-width: 100%;
    min-width: 0;
  }
  .category-toggle-container::-webkit-scrollbar {
    display: none;
  }
  .toggle-tab-btn {
    padding: 0 0.8rem;
    border-radius: 0.375rem;
    font-size: 0.8125rem;
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    height: 100%;
    box-sizing: border-box;
    cursor: pointer;
    border: none;
    white-space: nowrap;
    background: transparent;
    color: var(--text-secondary);
    transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
  }
  .toggle-tab-btn:hover:not(.active) {
    color: var(--text-primary);
  }
  .toggle-tab-btn.active {
    background: var(--button-primary-bg, var(--text-primary));
    color: var(--button-primary-text, var(--surface-2)) !important;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
    font-weight: 600;
  }
  .filter-right-actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.45rem;
  }
  .filter-search-wrap {
    position: relative;
    display: flex;
    align-items: center;
    height: 34px;
  }
  .filter-search-input {
    height: 34px;
    width: 195px;
    padding-left: 2rem;
    padding-right: 1.75rem;
    font-size: 0.8125rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    color: var(--text-primary);
    outline: none;
    box-sizing: border-box;
  }
  .filter-search-input:focus {
    border-color: var(--text-secondary);
    background: var(--surface-1);
  }
  .filter-search-icon {
    position: absolute;
    left: 0.65rem;
    pointer-events: none;
    color: var(--text-secondary);
    width: 14px;
    height: 14px;
  }
  .filter-search-clear-btn {
    position: absolute;
    right: 0.45rem;
    background: transparent;
    border: none;
    cursor: pointer;
    color: var(--text-secondary);
    display: flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    padding: 0;
  }
  .art-filter-select {
    height: 34px;
    padding: 0 0.6rem;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.78rem;
    outline: none;
    cursor: pointer;
  }
  .chip-refresh-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-secondary);
    cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
  }
  .chip-refresh-btn:hover,
  .chip-refresh-btn.is-active {
    color: var(--text-primary);
    background: var(--surface-1);
    border-color: var(--accent, #6366f1);
  }
  .art-plus-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    cursor: pointer;
    transition: border-color 0.15s ease, background 0.15s ease;
  }
  .art-plus-btn:hover {
    border-color: var(--accent, #6366f1);
    background: var(--surface-1);
  }

  /* Category-matched table */
  .links-section {
    background: var(--surface-2);
    border-radius: 0.75rem;
    border: 1px solid var(--border);
    overflow: hidden;
  }
  .table-scroll {
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
  }
  .links-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.875rem;
  }
  .links-table th,
  .links-table td {
    padding: 0.72rem 0.65rem;
    text-align: left;
    white-space: nowrap;
    border-bottom: 1px solid var(--border);
  }
  .links-table th:first-child,
  .links-table td:first-child {
    padding-left: 1rem;
  }
  .links-table th:last-child,
  .links-table td:last-child {
    padding-right: 1rem;
  }
  .links-table th {
    font-weight: 600;
    font-size: 0.8rem;
    color: var(--text-primary);
    background: var(--surface-3);
  }
  .links-table tbody tr {
    cursor: pointer;
    transition: background-color 0.12s ease;
  }
  .links-table tbody tr:hover {
    background: var(--surface-3);
  }
  .links-table tbody tr:last-child td {
    border-bottom: none;
  }
  .link-title-cell {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    max-width: 380px;
  }
  .link-placeholder-sm {
    width: 2rem;
    height: 2rem;
    border-radius: 0.375rem;
    background: var(--button-primary-bg, #6366f1);
    color: var(--button-primary-text, #fff);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.75rem;
    font-weight: 600;
    flex-shrink: 0;
  }
  .link-actions-cell {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.4rem;
  }
  .icon-btn {
    padding: 0.375rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--text-secondary);
    transition: all 0.15s ease;
  }
  .icon-btn:hover {
    border-color: var(--accent);
    color: var(--accent);
  }
  .icon-btn.danger:hover {
    color: var(--error, #ef4444);
    border-color: var(--error, #ef4444);
    background: rgba(239, 68, 68, 0.08);
  }

  /* Insights card top-right chip (both icon & text shown by default, no hover effect) */
  .header-app-chip {
    background: transparent;
    border: none;
    color: var(--text-secondary);
    cursor: default;
    user-select: none;
    padding: 2px 0;
    border-radius: 0.5rem;
    display: inline-flex;
    align-items: center;
    justify-content: flex-start;
    gap: 5px;
    font-size: 0.76rem;
    font-weight: 500;
    box-sizing: border-box;
    flex-shrink: 0;
  }
  .header-app-chip svg {
    color: var(--text-secondary);
    flex-shrink: 0;
  }
  .header-app-chip .chip-app-name {
    display: inline-block;
    color: var(--text-secondary);
    font-size: 0.76rem;
    font-weight: 500;
    line-height: 1;
    white-space: nowrap;
  }

  /* Template Modal */
  .art-modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.55);
    z-index: 99990;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1rem;
  }
  .art-modal {
    width: 100%;
    max-width: 640px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.9rem;
    padding: 1.15rem 1.25rem;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  .art-tpl-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.75rem;
  }
  .art-tpl-card {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0.8rem;
    border-radius: 0.7rem;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-primary);
    cursor: pointer;
    text-align: left;
    transition: border-color 0.15s ease, transform 0.15s ease;
  }
  .art-tpl-card:hover {
    border-color: var(--accent, #6366f1);
    transform: translateY(-1px);
  }
  .art-tpl-swatch {
    height: 76px;
    border-radius: 0.45rem;
    border: 1px solid var(--border);
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: flex-end;
    justify-content: flex-start;
    padding: 0.45rem;
  }
  .art-tpl-tag {
    font-size: 0.65rem;
    font-weight: 700;
    padding: 2px 7px;
    border-radius: 999px;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
    backdrop-filter: blur(4px);
  }
  .art-slideover-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.5);
    z-index: 99992;
    display: flex;
    justify-content: flex-end;
  }
  .art-slideover-panel {
    width: min(440px, 100vw);
    height: 100%;
    background: var(--surface-2);
    border-left: 1px solid var(--border);
    box-shadow: -16px 0 48px rgba(0, 0, 0, 0.35);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .art-slideover-header {
    padding: 1rem 1.25rem;
    border-bottom: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }
  .art-slideover-body {
    flex: 1;
    overflow-y: auto;
    padding: 1.15rem 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 0.95rem;
  }
  .art-slideover-footer {
    padding: 0.9rem 1.25rem;
    border-top: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.5rem;
  }
  .art-field-label {
    display: block;
    font-size: 0.72rem;
    font-weight: 600;
    color: var(--text-secondary);
    margin-bottom: 0.3rem;
  }
  .art-field-input,
  .art-field-textarea,
  .art-field-select {
    width: 100%;
    box-sizing: border-box;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--surface-1);
    color: var(--text-primary);
    font-size: 0.8125rem;
    outline: none;
  }
  .art-field-input,
  .art-field-select {
    height: 2.25rem;
    padding: 0 0.7rem;
  }
  .art-field-textarea {
    min-height: 4.25rem;
    padding: 0.5rem 0.7rem;
    resize: vertical;
  }
  .art-share-box {
    padding: 0.55rem 0.65rem;
    border-radius: 0.5rem;
    background: var(--surface-1);
    border: 1px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    font-size: 0.75rem;
  }
  .art-switch-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.75rem 1rem;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: var(--surface-3);
  }
  .art-switch-title {
    font-size: 0.875rem;
    font-weight: 600;
    color: var(--text-primary);
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }
  .art-switch-sub {
    font-size: 0.75rem;
    color: var(--text-secondary);
    margin-top: 2px;
  }
  .art-switch {
    width: 2.75rem;
    height: 1.5rem;
    border-radius: 9999px;
    border: none;
    cursor: pointer;
    background: var(--border);
    position: relative;
    transition: background 200ms ease;
    flex-shrink: 0;
  }
  .art-switch[aria-checked="true"] {
    background: var(--accent, #6366f1);
  }
  .art-switch:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  .art-switch-thumb {
    position: absolute;
    top: 0.1875rem;
    left: 0.1875rem;
    width: 1.125rem;
    height: 1.125rem;
    background: #ffffff;
    border-radius: 9999px;
    transition: left 200ms ease;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
  }
  .art-switch[aria-checked="true"] .art-switch-thumb {
    left: 1.3125rem;
    background: var(--button-primary-text, #ffffff);
  }
  @media (max-width: 768px) {
    .art-prompt-row {
      flex-direction: column;
      align-items: stretch;
    }
    .art-prompt-row .art-type-dd-wrap,
    .art-prompt-row .art-type-dd-btn {
      width: 100%;
      box-sizing: border-box;
    }
    .art-input {
      flex: none;
      width: 100%;
      height: 2.5rem;
      box-sizing: border-box;
    }
    .filter-right-actions {
      width: 100%;
      flex-wrap: nowrap;
      justify-content: flex-end;
    }
    .filter-search-wrap {
      flex: 1;
      min-width: 0;
    }
    .filter-search-input {
      width: 100%;
      min-width: 0;
    }
    .art-tpl-grid {
      grid-template-columns: 1fr;
    }
  }
`;

export default component$(() => {
  useStylesScoped$(STYLES);
  const nav = useNavigate();

  const items = useSignal<ArtifactRecord[]>(artifactsSessionCache.current || []);
  const loading = useSignal(!artifactsSessionCache.current);
  const refreshing = useSignal(false);
  const typeFilter = useSignal<"all" | ArtifactType>("all");
  const domainFilter = useSignal<string>("all");
  const domainMenuOpen = useSignal(false);
  const searchOpen = useSignal(false);
  const searchQuery = useSignal<string>("");
  const showArchived = useSignal(false);

  const promptType = useSignal<ArtifactType>("report");
  const promptTypeMenuOpen = useSignal(false);
  const promptText = useSignal("");
  const generating = useSignal(false);
  const generateStatus = useSignal<string | null>(null);
  const activeGenSessionId = useSignal<string | null>(null);

  const plusMenuOpen = useSignal(false);
  const templateModalType = useSignal<ArtifactType | null>(null);
  const templateNameDraft = useSignal("");

  const settingsArtifact = useSignal<ArtifactRecord | null>(null);
  const settingsName = useSignal("");
  const settingsDescription = useSignal("");
  const settingsSlug = useSignal("");
  const settingsDomain = useSignal("");
  const settingsArchived = useSignal(false);
  const settingsSaving = useSignal(false);
  const settingsPublishing = useSignal(false);
  const settingsError = useSignal<string | null>(null);
  const settingsCopiedKey = useSignal<string | null>(null);
  const copiedRowId = useSignal<string | null>(null);
  const settingsShareInfo = useSignal<ArtifactShareInfo | null>(null);

  const settingsLinks = useComputed$(() => {
    const sArt = settingsArtifact.value;
    if (!sArt) {
      return { siteBase: "", idShareUrl: "", slugShareUrl: "" };
    }
    const siteBase =
      settingsShareInfo.value?.siteUrl?.replace(/\/+$/, "") ||
      (settingsShareInfo.value?.profileSlug
        ? `https://${settingsShareInfo.value.profileSlug}.businesskit.io`
        : "");
    const idShareUrl = siteBase ? `${siteBase}/a/${sArt.id}` : `/a/${sArt.id}`;
    const cleanAlias = settingsSlug.value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    const slugShareUrl = cleanAlias
      ? siteBase
        ? `${siteBase}/a/${cleanAlias}`
        : `/a/${cleanAlias}`
      : "";
    return { siteBase, idShareUrl, slugShareUrl };
  });

  const refreshList = $(async (silent = false) => {
    if (!silent) loading.value = true;
    refreshing.value = true;
    const minSpin = new Promise((r) => setTimeout(r, 450));
    try {
      const [list] = await Promise.all([
        listArtifacts({
          includeArchived: showArchived.value,
        }),
        minSpin,
      ]);
      items.value = list;
      artifactsSessionCache.current = list;
    } catch (e) {
      console.error("[artifacts] list failed:", e);
    } finally {
      loading.value = false;
      refreshing.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ cleanup }) => {
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-agent-popover]") || target?.closest("[data-agent-trigger]")) {
        return;
      }
      promptTypeMenuOpen.value = false;
      domainMenuOpen.value = false;
      plusMenuOpen.value = false;
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        promptTypeMenuOpen.value = false;
        domainMenuOpen.value = false;
        plusMenuOpen.value = false;
      }
    };
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    cleanup(() => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    });
    await refreshList();
    if (!settingsShareInfo.value) {
      getArtifactShareInfo()
        .then((info) => {
          settingsShareInfo.value = info;
        })
        .catch(() => {});
    }
  });

  // Listen for agent creation completion when generating from the prompt box
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    const unlisteners: UnlistenFn[] = [];
    let createdId: string | null = null;

    (async () => {
      unlisteners.push(
        await getCurrentWebviewWindow().listen<ChatToolCallPayload>("chat-tool-call", (ev) => {
          const p = ev.payload;
          if (!p || p.session_id !== activeGenSessionId.value) return;
          if (p.tool_name === "artifact_create" && p.status === "completed") {
            const id = p.result?.id;
            if (typeof id === "string" && id) createdId = id;
            generateStatus.value = "Artifact created! Opening editor…";
          } else if (p.status === "executing") {
            generateStatus.value = `Running ${p.tool_name}…`;
          }
        }),
      );

      unlisteners.push(
        await getCurrentWebviewWindow().listen<ChatDonePayload>("chat-done", async (ev) => {
          const p = ev.payload;
          if (!p || p.session_id !== activeGenSessionId.value) return;
          generating.value = false;
          activeGenSessionId.value = null;
          await refreshList();
          if (createdId) {
            const dest = createdId;
            createdId = null;
            nav(`/dashboard/artifacts/edit/?id=${encodeURIComponent(dest)}`);
          } else {
            generateStatus.value = null;
          }
        }),
      );

      unlisteners.push(
        await getCurrentWebviewWindow().listen<ChatErrorPayload>("chat-error", (ev) => {
          const p = ev.payload;
          if (!p || p.session_id !== activeGenSessionId.value) return;
          generating.value = false;
          activeGenSessionId.value = null;
          generateStatus.value = p.error || "Failed to generate artifact";
        }),
      );
    })();

    cleanup(() => {
      for (const u of unlisteners) u();
    });
  });

  const filteredItems = useComputed$(() => {
    const q = searchQuery.value.trim().toLowerCase();
    return items.value.filter((it) => {
      if (!showArchived.value && it.is_archived === 1) return false;
      if (typeFilter.value !== "all" && it.type !== typeFilter.value) return false;
      if (domainFilter.value !== "all" && (it.domain || "").toLowerCase() !== domainFilter.value) {
        return false;
      }
      if (
        q &&
        !it.name.toLowerCase().includes(q) &&
        !(it.description || "").toLowerCase().includes(q) &&
        !(it.cms_id || "").toLowerCase().includes(q) &&
        !(it.slug || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  });

  const handleGenerateWithAgent = $(async () => {
    const text = promptText.value.trim();
    if (!text || generating.value) return;

    generating.value = true;
    generateStatus.value = "Starting agent…";
    try {
      let provider = "gemini";
      let model = "gemini-3.5-flash-lite";
      try {
        const conns = await Promise.race([
          invoke<any[]>("list_connections"),
          new Promise<any[]>((res) => setTimeout(() => res([]), 1500)),
        ]);
        const def = detectDefaultAiConnection(conns);
        provider = def.provider;
        model = def.model;
      } catch {
        // fallback defaults
      }

      const slash =
        promptType.value === "slides"
          ? "/slides"
          : promptType.value === "carousel"
            ? "/carousel"
            : promptType.value === "video"
              ? "/video"
              : "/report";
      const session = await startChatSession(
        `${slash} ${text.slice(0, 48)}`,
        undefined,
        undefined,
        model,
        provider,
        "artifacts",
        "hosted",
      );
      activeGenSessionId.value = session.id;
      const domainHint = promptType.value === "carousel" ? ' and domain="social"' : "";
      const msg = `${slash} ${text}\n\n(Pass session_id="${session.id}"${domainHint} to artifact_create.)`;
      const reqId = `art_${Date.now()}`;
      promptText.value = "";
      await sendChatMessage(session.id, msg, reqId, provider, model, "artifacts");
    } catch (err: any) {
      generating.value = false;
      activeGenSessionId.value = null;
      generateStatus.value = err?.message || String(err);
    }
  });

  const handleCreateFromPreset = $(async (t: ArtifactType, templateId: string) => {
    const defaultLabel =
      t === "slides"
        ? "Untitled Deck"
        : t === "carousel"
          ? "Untitled Carousel"
          : t === "video"
            ? "Untitled Video"
            : "Untitled Report";
    const label = templateNameDraft.value.trim() || defaultLabel;
    const theme = templateId === "editorial-ivory" ? "editorial-ivory" : "gradient-corporate";
    try {
      const created = await createArtifact({
        name: label,
        type: t,
        domain: t === "carousel" ? "social" : null,
        metadata:
          t === "carousel"
            ? JSON.stringify({
                aspectRatio: "4:5",
                platform: "linkedin",
                theme,
                signatureName: "BusinessKit Studio",
                signatureHandle: "@businesskit",
              })
            : "{}",
        html: getStarterHtml(t, label, templateId),
        source: "manual",
      });
      templateModalType.value = null;
      templateNameDraft.value = "";
      await refreshList();
      nav(`/dashboard/artifacts/edit/?id=${encodeURIComponent(created.id)}`);
    } catch (e) {
      console.error("[artifacts] create from template failed:", e);
    }
  });

  const handleArchive = $(async (art: ArtifactRecord) => {
    const nextState = art.is_archived !== 1;
    const prevItems = items.value;
    items.value = items.value.map((it) =>
      it.id === art.id ? { ...it, is_archived: nextState ? 1 : 0 } : it,
    );
    artifactsSessionCache.current = items.value;
    try {
      await archiveArtifact(art.id, nextState);
      await refreshList(true);
    } catch (e) {
      console.error("[artifacts] archive failed:", e);
      items.value = prevItems;
      artifactsSessionCache.current = prevItems;
    }
  });

  const handleDelete = $(async (id: string, name: string) => {
    const ok = typeof window === "undefined" ? true : window.confirm(`Permanently delete "${name}"?`);
    if (!ok) return;
    await deleteArtifact(id);
    items.value = items.value.filter((i) => i.id !== id);
    artifactsSessionCache.current = items.value;
    if (settingsArtifact.value?.id === id) {
      settingsArtifact.value = null;
    }
  });

  const openSettings = $(async (art: ArtifactRecord) => {
    settingsArtifact.value = art;
    settingsName.value = art.name;
    settingsDescription.value = art.description || "";
    settingsSlug.value = art.slug || "";
    settingsDomain.value = art.domain || "";
    settingsArchived.value = art.is_archived === 1;
    settingsSaving.value = false;
    settingsPublishing.value = false;
    settingsError.value = null;
    if (!settingsShareInfo.value) {
      try {
        settingsShareInfo.value = await getArtifactShareInfo();
      } catch {
        settingsShareInfo.value = {
          cloudflareConnected: false,
          workerDeployed: false,
          siteUrl: null,
          profileSlug: "",
        };
      }
    }
  });

  const handleSaveSettings = $(async () => {
    const target = settingsArtifact.value;
    if (!target) return;
    if (!settingsName.value.trim()) {
      settingsError.value = "Title cannot be empty.";
      return;
    }
    settingsSaving.value = true;
    settingsError.value = null;
    try {
      const res = await updateArtifact(target.id, target.rev, {
        name: settingsName.value.trim(),
        description: settingsDescription.value.trim(),
        slug: settingsSlug.value.trim(),
        domain: settingsDomain.value.trim(),
        is_archived: settingsArchived.value ? 1 : 0,
      });
      const updated = res.artifact;
      settingsArtifact.value = updated;
      settingsName.value = updated.name;
      settingsDescription.value = updated.description || "";
      settingsSlug.value = updated.slug || "";
      settingsDomain.value = updated.domain || "";
      settingsArchived.value = updated.is_archived === 1;
      await refreshList(true);
    } catch (e: any) {
      settingsError.value = e?.message || String(e);
    } finally {
      settingsSaving.value = false;
    }
  });

  const handleCopyRowLink = $(async (artifactId: string) => {
    let info = settingsShareInfo.value;
    if (!info) {
      try {
        info = await getArtifactShareInfo();
      } catch {
        info = {
          cloudflareConnected: false,
          workerDeployed: false,
          siteUrl: null,
          profileSlug: "",
        };
      }
      settingsShareInfo.value = info;
    }
    const base =
      info.siteUrl?.replace(/\/+$/, "") ||
      (info.profileSlug ? `https://${info.profileSlug}.businesskit.io` : "");
    const url = base ? `${base}/a/${artifactId}` : `/a/${artifactId}`;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(url);
    }
    copiedRowId.value = artifactId;
    setTimeout(() => {
      if (copiedRowId.value === artifactId) {
        copiedRowId.value = null;
      }
    }, 1500);
  });

  const handleToggleSettingsPublish = $(async () => {
    const target = settingsArtifact.value;
    if (!target || settingsPublishing.value) return;
    settingsPublishing.value = true;
    settingsError.value = null;
    try {
      const updated =
        target.is_published === 1
          ? await unpublishArtifact(target.id)
          : await publishArtifact(target.id, settingsSlug.value.trim() || null);
      settingsArtifact.value = updated;
      settingsSlug.value = updated.slug || "";
      settingsPublishing.value = false;
      refreshList(true).catch(() => {});
    } catch (e: any) {
      settingsError.value = typeof e === "string" ? e : e?.message || String(e);
    } finally {
      settingsPublishing.value = false;
    }
  });

  const activePromptLabel =
    ARTIFACT_TYPE_OPTIONS.find((o) => o.id === promptType.value)?.label || "Report";

  return (
    <div class="art-page">
      <div class="art-hero">
        <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
          <LuSparkles style="width:18px;height:18px;color:var(--accent,#6366f1);" />
          <span style="font-size:1rem;font-weight:700;color:var(--text-primary);">
            Artifacts Studio
          </span>
          <span style="font-size:0.78rem;color:var(--text-secondary);">
            The agent creates, you refine section-by-section, one click shares or posts.
          </span>
        </div>

        <div class="art-prompt-row">
          <div class="art-type-dd-wrap">
            <button
              type="button"
              data-agent-trigger="true"
              class="art-type-dd-btn"
              onClick$={() => {
                promptTypeMenuOpen.value = !promptTypeMenuOpen.value;
                domainMenuOpen.value = false;
                plusMenuOpen.value = false;
              }}
              title="Select artifact type"
            >
              <span style="display:inline-flex;align-items:center;gap:0.4rem;">
                {promptType.value === "report" && <LuFileText style="width:14px;height:14px;color:var(--text-secondary);" />}
                {promptType.value === "carousel" && <LuLayoutGrid style="width:14px;height:14px;color:var(--text-secondary);" />}
                {promptType.value === "slides" && <LuPresentation style="width:14px;height:14px;color:var(--text-secondary);" />}
                {promptType.value === "video" && <LuVideo style="width:14px;height:14px;color:var(--text-secondary);" />}
                <span>{activePromptLabel}</span>
              </span>
              <LuChevronDown style="width:12px;height:12px;color:var(--text-secondary);opacity:0.65;" />
            </button>

            {promptTypeMenuOpen.value && (
              <div class="art-dd-menu" data-agent-popover="true">
                {ARTIFACT_TYPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    class={`art-dd-item ${promptType.value === opt.id ? "is-active" : ""}`}
                    onClick$={() => {
                      promptType.value = opt.id;
                      promptTypeMenuOpen.value = false;
                    }}
                  >
                    <span style="display:inline-flex;align-items:center;gap:0.45rem;">
                      {opt.id === "report" && <LuFileText style="width:13px;height:13px;color:var(--text-secondary);" />}
                      {opt.id === "carousel" && <LuLayoutGrid style="width:13px;height:13px;color:var(--text-secondary);" />}
                      {opt.id === "slides" && <LuPresentation style="width:13px;height:13px;color:var(--text-secondary);" />}
                      {opt.id === "video" && <LuVideo style="width:13px;height:13px;color:var(--text-secondary);" />}
                      <span>{opt.label}</span>
                    </span>
                    {promptType.value === opt.id && (
                      <LuCheck style="width:12px;height:12px;color:var(--accent,#6366f1);" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <input
            type="text"
            class="art-input"
            placeholder={
              promptType.value === "carousel"
                ? "Describe the LinkedIn/IG carousel (e.g. 6-slide breakdown on compound interest)..."
                : promptType.value === "slides"
                  ? "Describe the slide deck you want (e.g. Q4 investor update in 6 slides)..."
                  : promptType.value === "video"
                    ? "Describe the video clip you want (e.g. 5s product launch teaser)..."
                    : "Describe the report you want (e.g. weekly sales summary from shop & CRM)..."
            }
            value={promptText.value}
            onInput$={(e) => {
              promptText.value = (e.target as HTMLInputElement).value;
            }}
            onKeyDown$={(e) => {
              if (e.key === "Enter") handleGenerateWithAgent();
            }}
          />
          <button
            type="button"
            class="art-primary-btn"
            disabled={generating.value || !promptText.value.trim()}
            onClick$={handleGenerateWithAgent}
          >
            {generating.value ? (
              <>
                <LuLoader style="width:14px;height:14px;" class="art-spin" /> Creating…
              </>
            ) : (
              <>
                <LuSparkles style="width:14px;height:14px;" /> Create with Agent
              </>
            )}
          </button>
        </div>

        {generateStatus.value && (
          <div style="margin-top:0.55rem;font-size:0.78rem;color:var(--text-secondary);">
            {generateStatus.value}
          </div>
        )}
      </div>

      {/* Filter Bar modeled on /dashboard/insights/ */}
      <div class="filter-bar-container">
        <div
          class="category-toggle-container"
          role="tablist"
          aria-label="Artifact type filter"
          onWheel$={(e, target) => {
            if (e.deltaY !== 0 && target.scrollWidth > target.clientWidth) {
              target.scrollLeft += e.deltaY;
            }
          }}
        >
          <button
            type="button"
            class={`toggle-tab-btn ${typeFilter.value === "all" ? "active" : ""}`}
            onClick$={() => {
              typeFilter.value = "all";
            }}
          >
            <LuLayers style="width:13px;height:13px;" />
            All
          </button>
          <button
            type="button"
            class={`toggle-tab-btn ${typeFilter.value === "report" ? "active" : ""}`}
            onClick$={() => {
              typeFilter.value = "report";
            }}
          >
            <LuFileText style="width:13px;height:13px;" />
            Reports
          </button>
          <button
            type="button"
            class={`toggle-tab-btn ${typeFilter.value === "carousel" ? "active" : ""}`}
            onClick$={() => {
              typeFilter.value = "carousel";
            }}
          >
            <LuLayoutGrid style="width:13px;height:13px;" />
            Carousels
          </button>
          <button
            type="button"
            class={`toggle-tab-btn ${typeFilter.value === "slides" ? "active" : ""}`}
            onClick$={() => {
              typeFilter.value = "slides";
            }}
          >
            <LuPresentation style="width:13px;height:13px;" />
            Slides
          </button>
          <button
            type="button"
            class={`toggle-tab-btn ${typeFilter.value === "video" ? "active" : ""}`}
            onClick$={() => {
              typeFilter.value = "video";
            }}
          >
            <LuVideo style="width:13px;height:13px;" />
            Videos
          </button>
        </div>

        <div class="filter-right-actions">
          {(searchOpen.value || searchQuery.value) ? (
            <div class="filter-search-wrap">
              <LuSearch class="filter-search-icon" />
              <input
                type="text"
                class="filter-search-input"
                placeholder="Search artifacts..."
                value={searchQuery.value}
                onInput$={(e) => {
                  searchQuery.value = (e.target as HTMLInputElement).value;
                }}
              />
              <button
                type="button"
                class="filter-search-clear-btn"
                onClick$={() => {
                  searchQuery.value = "";
                  searchOpen.value = false;
                }}
                aria-label="Close search"
              >
                <LuX style="width:13px;height:13px;" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              class="chip-refresh-btn"
              onClick$={() => {
                searchOpen.value = true;
              }}
              title="Search artifacts"
            >
              <LuSearch style="width:14px;height:14px;" />
            </button>
          )}

          <DomainSelector
            selectedDomain={domainFilter}
            isOpen={domainMenuOpen}
            align="right"
            allowedDomains={DOMAIN_FILTER_OPTIONS.map((d) => d.id)}
            buttonStyle="height:34px;padding:0 0.65rem;border-radius:0.5rem;background:var(--surface-2);border:1px solid var(--border);color:var(--text-primary);display:inline-flex;align-items:center;gap:0.35rem;font-size:0.78rem;font-weight:500;cursor:pointer;transition:border-color 0.15s ease;"
            onSelect$={$((domainId: string) => {
              domainFilter.value = domainId;
              domainMenuOpen.value = false;
            })}
          />

          <button
            type="button"
            class={`chip-refresh-btn ${showArchived.value ? "is-active" : ""}`}
            onClick$={async () => {
              showArchived.value = !showArchived.value;
              await refreshList(true);
            }}
            title={showArchived.value ? "Hide archived" : "Show archived"}
          >
            <LuArchive style="width:14px;height:14px;" />
          </button>

          <button
            type="button"
            class="chip-refresh-btn"
            onClick$={() => refreshList(true)}
            disabled={refreshing.value}
            title="Refresh artifacts"
          >
            <LuRotateCw
              style="width:14px;height:14px;"
              class={refreshing.value || loading.value ? "art-spin" : ""}
            />
          </button>

          <div class="art-type-dd-wrap">
            <button
              type="button"
              data-agent-trigger="true"
              class="art-plus-btn"
              onClick$={() => {
                plusMenuOpen.value = !plusMenuOpen.value;
                domainMenuOpen.value = false;
                promptTypeMenuOpen.value = false;
              }}
              title="New artifact"
            >
              <LuPlus style="width:15px;height:15px;stroke-width:2;" />
            </button>

            {plusMenuOpen.value && (
              <div class="art-dd-menu align-right" data-agent-popover="true">
                {ARTIFACT_TYPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    class="art-dd-item"
                    onClick$={() => {
                      plusMenuOpen.value = false;
                      templateNameDraft.value = "";
                      templateModalType.value = opt.id;
                    }}
                  >
                    <span style="display:inline-flex;align-items:center;gap:0.45rem;">
                      {opt.id === "report" && <LuFileText style="width:13px;height:13px;color:var(--text-secondary);" />}
                      {opt.id === "carousel" && <LuLayoutGrid style="width:13px;height:13px;color:var(--text-secondary);" />}
                      {opt.id === "slides" && <LuPresentation style="width:13px;height:13px;color:var(--text-secondary);" />}
                      {opt.id === "video" && <LuVideo style="width:13px;height:13px;color:var(--text-secondary);" />}
                      <span>New {opt.label}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Category-matched Table Layout */}
      <div class="links-section">
        {loading.value && filteredItems.value.length === 0 ? (
          <div style="padding:2.5rem;text-align:center;color:var(--text-secondary);">
            Loading artifacts…
          </div>
        ) : filteredItems.value.length === 0 ? (
          <div style="padding:3rem 1.5rem;text-align:center;color:var(--text-secondary);">
            No artifacts match your filter. Describe what you want above or click + to pick a template.
          </div>
        ) : (
          <div class="table-scroll">
            <table class="links-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Domain</th>
                  <th>Status</th>
                  <th>Version</th>
                  <th style="text-align:right;">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.value.map((art) => {
                  const typeLabel = art.type.charAt(0).toUpperCase() + art.type.slice(1);
                  return (
                    <tr
                      key={art.id}
                      onClick$={(e) => {
                        if ((e.target as HTMLElement | null)?.closest("button, a, input, select")) return;
                        nav(`/dashboard/artifacts/edit/?id=${encodeURIComponent(art.id)}`);
                      }}
                    >
                      <td>
                        <div class="link-title-cell">
                          <div class="link-placeholder-sm">
                            {art.name.charAt(0).toUpperCase() || "A"}
                          </div>
                          <div style="min-width:0;display:flex;flex-direction:column;">
                            <span style="font-weight:600;color:var(--text-primary);overflow:hidden;text-overflow:ellipsis;">
                              {art.name}
                            </span>
                            {(art.description || art.slug) && (
                              <span style="font-size:0.72rem;color:var(--text-secondary);overflow:hidden;text-overflow:ellipsis;">
                                {art.description || `/a/${art.slug}`}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <div class="header-app-chip" aria-label={typeLabel}>
                          {art.type === "report" && <LuFileText style="width:14px;height:14px;" />}
                          {art.type === "carousel" && <LuLayoutGrid style="width:14px;height:14px;" />}
                          {art.type === "slides" && <LuPresentation style="width:14px;height:14px;" />}
                          {art.type === "video" && <LuVideo style="width:14px;height:14px;" />}
                          <span class="chip-app-name">{typeLabel}</span>
                        </div>
                      </td>
                      <td style="font-size:0.78rem;color:var(--text-secondary);">
                        {art.domain ? art.domain : "general"}
                      </td>
                      <td>
                        <span style="display:inline-flex;align-items:center;gap:0.35rem;font-size:0.76rem;color:var(--text-secondary);flex-wrap:wrap;">
                          {art.is_published === 1 ? (
                            <>
                              <LuGlobe style="width:12px;height:12px;color:#10b981;" /> Published
                            </>
                          ) : (
                            <>
                              <LuLock style="width:12px;height:12px;" /> Draft
                            </>
                          )}
                          {art.is_posted === 1 && (
                            <span style="display:inline-flex;align-items:center;gap:0.2rem;padding:1px 6px;border-radius:999px;background:rgba(16,185,129,0.14);color:#10b981;font-size:0.68rem;font-weight:600;">
                              <LuSend style="width:10px;height:10px;" /> Posted
                            </span>
                          )}
                          {art.is_archived === 1 && (
                            <span style="color:#f59e0b;margin-left:2px;">(archived)</span>
                          )}
                        </span>
                      </td>
                      <td style="font-size:0.76rem;color:var(--text-secondary);font-variant-numeric:tabular-nums;">
                        rev {art.rev} · {art.source}
                      </td>
                      <td>
                        <div class="link-actions-cell">
                          {art.is_published === 1 && (
                            <button
                              type="button"
                              class="icon-btn"
                              title="Copy public share link (/a/{id})"
                              onClick$={(e) => {
                                e.stopPropagation();
                                handleCopyRowLink(art.id);
                              }}
                            >
                              {copiedRowId.value === art.id ? (
                                <LuCheck style="width:14px;height:14px;color:#10b981;" />
                              ) : (
                                <LuCopy style="width:14px;height:14px;" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            class="icon-btn"
                            title="Artifact settings &amp; share link"
                            onClick$={(e) => {
                              e.stopPropagation();
                              openSettings(art);
                            }}
                          >
                            <LuSettings style="width:14px;height:14px;" />
                          </button>
                          <button
                            type="button"
                            class="icon-btn"
                            title={art.is_archived === 1 ? "Unarchive" : "Archive"}
                            onClick$={(e) => {
                              e.stopPropagation();
                              handleArchive(art);
                            }}
                          >
                            <LuArchive style="width:14px;height:14px;" />
                          </button>
                          <button
                            type="button"
                            class="icon-btn danger"
                            title="Delete permanently"
                            onClick$={(e) => {
                              e.stopPropagation();
                              handleDelete(art.id, art.name);
                            }}
                          >
                            <LuTrash2 style="width:14px;height:14px;" />
                          </button>
                          <button
                            type="button"
                            class="icon-btn"
                            title="Open in Editor"
                            onClick$={(e) => {
                              e.stopPropagation();
                              nav(`/dashboard/artifacts/edit/?id=${encodeURIComponent(art.id)}`);
                            }}
                          >
                            <LuArrowRight style="width:14px;height:14px;" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Template & Blank Creation Popup */}
      {templateModalType.value && (
        <div
          class="art-modal-backdrop"
          onClick$={(e) => {
            if (e.target === e.currentTarget) templateModalType.value = null;
          }}
        >
          <div class="art-modal">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;">
              <div style="display:flex;align-items:center;gap:0.45rem;">
                {templateModalType.value === "report" && <LuFileText style="width:16px;height:16px;color:var(--accent,#6366f1);" />}
                {templateModalType.value === "carousel" && <LuLayoutGrid style="width:16px;height:16px;color:var(--accent,#6366f1);" />}
                {templateModalType.value === "slides" && <LuPresentation style="width:16px;height:16px;color:var(--accent,#6366f1);" />}
                {templateModalType.value === "video" && <LuVideo style="width:16px;height:16px;color:var(--accent,#6366f1);" />}
                <span style="font-size:0.95rem;font-weight:700;color:var(--text-primary);">
                  Create {templateModalType.value.charAt(0).toUpperCase() + templateModalType.value.slice(1)}
                </span>
              </div>
              <button
                type="button"
                class="icon-btn"
                onClick$={() => {
                  templateModalType.value = null;
                }}
              >
                <LuX style="width:14px;height:14px;" />
              </button>
            </div>

            <div>
              <input
                type="text"
                class="art-input"
                style="width:100%;box-sizing:border-box;"
                placeholder="Optional title (leave blank for default)..."
                value={templateNameDraft.value}
                onInput$={(e) => {
                  templateNameDraft.value = (e.target as HTMLInputElement).value;
                }}
              />
            </div>

            <div class="art-tpl-grid">
              {ARTIFACT_TEMPLATE_PRESETS[templateModalType.value].map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  class="art-tpl-card"
                  onClick$={() => handleCreateFromPreset(templateModalType.value!, preset.id)}
                >
                  <div class="art-tpl-swatch" style={`background:${preset.swatch};`}>
                    <span class="art-tpl-tag">{preset.tag}</span>
                  </div>
                  <div style="font-size:0.84rem;font-weight:700;color:var(--text-primary);">
                    {preset.title}
                  </div>
                  <div style="font-size:0.74rem;color:var(--text-secondary);line-height:1.35;">
                    {preset.description}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Artifact Settings & Permanent Share SlideOver */}
      {settingsArtifact.value && (
          <div
            class="art-slideover-backdrop"
            onClick$={(e) => {
              if (e.target === e.currentTarget) settingsArtifact.value = null;
            }}
          >
            <div class="art-slideover-panel">
              <div class="art-slideover-header">
                <div style="display:flex;align-items:center;gap:0.45rem;font-size:0.95rem;font-weight:700;color:var(--text-primary);">
                  <LuSettings style="width:16px;height:16px;color:var(--accent,#6366f1);" />
                  Artifact Settings
                </div>
                <button
                  type="button"
                  class="icon-btn"
                  onClick$={() => {
                    settingsArtifact.value = null;
                  }}
                >
                  <LuX style="width:15px;height:15px;" />
                </button>
              </div>

              <div class="art-slideover-body">
                <div>
                  <label class="art-field-label">Title</label>
                  <input
                    type="text"
                    class="art-field-input"
                    value={settingsName.value}
                    onInput$={(e) => {
                      settingsName.value = (e.target as HTMLInputElement).value;
                    }}
                  />
                </div>

                <div>
                  <label class="art-field-label">Description</label>
                  <textarea
                    class="art-field-textarea"
                    placeholder="Short subtitle or notes..."
                    value={settingsDescription.value}
                    onInput$={(e) => {
                      settingsDescription.value = (e.target as HTMLTextAreaElement).value;
                    }}
                  />
                </div>

                <div>
                  <label class="art-field-label">Custom Slug (/a/&#123;slug&#125;)</label>
                  <div style="display:flex;align-items:center;border:1px solid var(--border);border-radius:0.5rem;background:var(--surface-1);overflow:hidden;">
                    <span style="padding:0 0.55rem;font-size:0.75rem;color:var(--text-secondary);background:var(--surface-3);height:2.25rem;display:inline-flex;align-items:center;border-right:1px solid var(--border);">
                      /a/
                    </span>
                    <input
                      type="text"
                      value={settingsSlug.value}
                      placeholder="custom-slug"
                      onInput$={(e) => {
                        settingsSlug.value = (e.target as HTMLInputElement).value;
                      }}
                      style="flex:1;height:2.25rem;padding:0 0.65rem;border:none;background:transparent;color:var(--text-primary);font-size:0.8125rem;outline:none;"
                    />
                  </div>
                </div>

                <div>
                  <label class="art-field-label">Domain</label>
                  <select
                    class="art-field-select"
                    value={settingsDomain.value}
                    onChange$={(e) => {
                      settingsDomain.value = (e.target as HTMLSelectElement).value;
                    }}
                  >
                    <option value="">General</option>
                    <option value="social">Social</option>
                    <option value="shop">Shop</option>
                    <option value="crm">CRM</option>
                    <option value="content">Content</option>
                    <option value="inbox">Inbox</option>
                    <option value="pages">Pages</option>
                  </select>
                </div>

                <div class="art-switch-card">
                  <div>
                    <div class="art-switch-title">
                      {settingsArtifact.value.is_published === 1 ? (
                        <>
                          <LuGlobe style="width:14px;height:14px;color:#10b981;" />
                          Publish Publicly
                        </>
                      ) : (
                        <>
                          <LuLock style="width:14px;height:14px;" />
                          Publish Publicly
                        </>
                      )}
                      {settingsArtifact.value.is_posted === 1 && (
                        <span style="padding:1px 6px;border-radius:999px;background:rgba(16,185,129,0.14);color:#10b981;font-size:0.68rem;">
                          Posted
                        </span>
                      )}
                    </div>
                    <div class="art-switch-sub">
                      {settingsPublishing.value
                        ? "Updating publish status..."
                        : settingsArtifact.value.is_published === 1
                          ? "Live publicly via /a/{id} and /a/{slug} on your Worker"
                          : "Draft only — turn on to publish a public web view"}
                    </div>
                  </div>
                  <button
                    type="button"
                    class="art-switch"
                    role="switch"
                    aria-checked={settingsArtifact.value.is_published === 1}
                    disabled={settingsPublishing.value}
                    onClick$={handleToggleSettingsPublish}
                  >
                    <span class="art-switch-thumb" />
                  </button>
                </div>

                <div style="padding:0.75rem;border-radius:0.65rem;background:var(--surface-1);border:1px solid var(--border);display:flex;flex-direction:column;gap:0.6rem;">

                  <div>
                    <div style="font-size:0.68rem;font-weight:600;color:var(--text-secondary);margin-bottom:0.2rem;">
                      Shareable Link (ID — never breaks)
                    </div>
                    <div class="art-share-box">
                      <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text-primary);">
                        {settingsLinks.value.idShareUrl}
                      </span>
                      <div style="display:inline-flex;gap:0.25rem;flex-shrink:0;">
                        <button
                          type="button"
                          class="icon-btn"
                          title="Copy permanent ID link"
                          onClick$={async () => {
                            await navigator.clipboard.writeText(settingsLinks.value.idShareUrl);
                            settingsCopiedKey.value = "id";
                            setTimeout(() => {
                              settingsCopiedKey.value = null;
                            }, 1500);
                          }}
                        >
                          {settingsCopiedKey.value === "id" ? (
                            <LuCheck style="width:13px;height:13px;color:#10b981;" />
                          ) : (
                            <LuCopy style="width:13px;height:13px;" />
                          )}
                        </button>
                        {settingsLinks.value.siteBase && settingsArtifact.value.is_published === 1 && (
                          <a
                            href={settingsLinks.value.idShareUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            class="icon-btn"
                            title="Open permanent URL"
                          >
                            <LuExternalLink style="width:13px;height:13px;" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  {settingsLinks.value.slugShareUrl && (
                    <div>
                      <div style="font-size:0.68rem;font-weight:600;color:var(--text-secondary);margin-bottom:0.2rem;">
                        Slug URL (also supported)
                      </div>
                      <div class="art-share-box">
                        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text-secondary);">
                          {settingsLinks.value.slugShareUrl}
                        </span>
                        <div style="display:inline-flex;gap:0.25rem;flex-shrink:0;">
                          <button
                            type="button"
                            class="icon-btn"
                            title="Copy slug URL"
                            onClick$={async () => {
                              await navigator.clipboard.writeText(settingsLinks.value.slugShareUrl);
                              settingsCopiedKey.value = "slug";
                              setTimeout(() => {
                                settingsCopiedKey.value = null;
                              }, 1500);
                            }}
                          >
                            {settingsCopiedKey.value === "slug" ? (
                              <LuCheck style="width:13px;height:13px;color:#10b981;" />
                            ) : (
                              <LuCopy style="width:13px;height:13px;" />
                            )}
                          </button>
                          {settingsLinks.value.siteBase && settingsArtifact.value.is_published === 1 && (
                            <a
                              href={settingsLinks.value.slugShareUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              class="icon-btn"
                              title="Open slug URL"
                            >
                              <LuExternalLink style="width:13px;height:13px;" />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <label style="display:inline-flex;align-items:center;gap:0.5rem;font-size:0.8rem;color:var(--text-primary);cursor:pointer;">
                  <input
                    type="checkbox"
                    checked={settingsArchived.value}
                    onChange$={(e) => {
                      settingsArchived.value = (e.target as HTMLInputElement).checked;
                    }}
                  />
                  Archive this artifact
                </label>

                {settingsError.value && (
                  <div style="font-size:0.76rem;color:#ef4444;">{settingsError.value}</div>
                )}
              </div>

              <div class="art-slideover-footer">
                <button
                  type="button"
                  style="height:2.1rem;padding:0 0.85rem;border-radius:0.5rem;border:1px solid var(--border);background:var(--surface-1);color:var(--text-primary);font-size:0.78rem;font-weight:600;cursor:pointer;"
                  onClick$={() => {
                    settingsArtifact.value = null;
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  class="art-primary-btn"
                  style="height:2.1rem;padding:0 0.95rem;"
                  disabled={settingsSaving.value}
                  onClick$={handleSaveSettings}
                >
                  {settingsSaving.value ? "Saving..." : "Save Settings"}
                </button>
              </div>
            </div>
          </div>
      )}
    </div>
  );
});

export const head: DocumentHead = {
  title: "Artifacts — BusinessKit",
};

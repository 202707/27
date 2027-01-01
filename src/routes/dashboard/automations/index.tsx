// src/routes/dashboard/automations/index.tsx
//
// WHAT: Cloud Automations hub (/dashboard/automations/).
// HOW:  Cloudflare Connect Gate + standalone Worker deploy, opt-in AI secret sync,
//       "Describe it" AI flow builder, Starter Templates 1-8 & Vertical Packs (Restaurant, Retail),
//       automations list with Paused/Active review gate, SlideOver step editor, and Run History.
// RULES: Pure Qwik SSG. Uses global .app-content padding only. Module-level cache.

import { component$, $, useSignal, useStyles$, useVisibleTask$, useContext, type QRL } from "@builder.io/qwik";
import { useNavigate, type DocumentHead } from "@builder.io/qwik-city";
import {
  LuZap,
  LuPlus,
  LuPlay,
  LuHistory,
  LuPencil,
  LuTrash2,
  LuCloud,
  LuShieldAlert,
  LuRefreshCw,
  LuRotateCw,
  LuKeyRound,
  LuCheckCircle2,
  LuPause,
  LuPower,
  LuSparkles,
  LuPackage,
  LuSettings,
  LuArrowRight,
  LuLayers,
  LuLaptop,
  LuShoppingBag,
  LuUsers,
  LuMail,
  LuGlobe,
  LuBookOpen,
  LuShare2,
  LuBot,
  LuLandmark,
  LuReceipt,
  LuMessageSquare,
  LuSearch,
  LuX,
} from "@qwikest/icons/lucide";
import { AppContext } from "~/lib/app-context";
import { ConnectionsModal } from "~/components/ConnectionsModal";
import {
  activateAutomation,
  checkAutomationCfStatus,
  createAutomation,
  deleteAutomation,
  describeAutomationFlow,
  listAutomationRuns,
  listAutomations,
  rotateAutomationSigningSecret,
  triggerAutomationRun,
  updateAutomation,
} from "~/lib/ipc";
import type {
  AutomationAgentRow,
  AutomationCfStatus,
  AutomationRunRow,
} from "~/lib/types";
import { ActivateReviewModal } from "~/components/automations/ActivateReviewModal";
import {
  AutomationEditorSlideOver,
  type AutomationEditorSavePayload,
} from "~/components/automations/AutomationEditorSlideOver";
import { RunHistorySlideOver } from "~/components/automations/RunHistorySlideOver";
import {
  formatUnixTs,
  hasLocalOnlyFlowSteps,
  parseFlowSteps,
  parseTriggerConfig,
  STARTER_TEMPLATES,
  usesAiFlowSteps,
  VERTICAL_PACKS,
  type AutomationTemplate,
  type VerticalPack,
} from "~/components/automations/templates";

export const head: DocumentHead = {
  title: "Automations — BusinessKit",
};

interface AutomationsSessionCache {
  profileId: string;
  cfStatus: AutomationCfStatus | null;
  items: AutomationAgentRow[];
}

let automationsSessionCache: AutomationsSessionCache | null = null;

const STYLES = `
  .auto-page {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
    container-type: inline-size;
    container-name: auto-page;
  }
  .auto-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
  }
  .auto-title-wrap {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .auto-title {
    margin: 0;
    font-size: 1.35rem;
    font-weight: 700;
    color: var(--text-primary);
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .auto-subtitle {
    margin: 0;
    font-size: 0.85rem;
    color: var(--text-secondary);
  }
  .auto-header-actions {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    flex-wrap: wrap;
  }
  .auto-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    height: 34px;
    box-sizing: border-box;
    padding: 0 0.8rem;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.8125rem;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
  }
  .auto-btn-icon {
    width: 34px;
    padding: 0;
  }
  .auto-btn:hover:not(:disabled) {
    border-color: var(--accent);
  }
  .auto-btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
  .auto-btn-primary {
    background: var(--button-primary-bg);
    border-color: var(--button-primary-bg);
    color: var(--button-primary-text);
  }
  .auto-btn-primary:hover:not(:disabled) {
    opacity: 0.9;
  }
  .auto-btn-active {
    border-color: var(--accent);
    background: var(--surface-3);
  }
  @keyframes auto-spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  .auto-spin {
    animation: auto-spin 0.75s linear infinite;
  }
  @keyframes auto-pulse {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.45; transform: scale(1.12); }
  }
  .auto-pulse {
    animation: auto-pulse 1s ease-in-out infinite;
  }
  .auto-gate {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
    padding: 0.95rem 1.15rem;
    border-radius: 10px;
    border: 1px solid var(--border);
    background: var(--surface-2);
  }
  .auto-gate-warn {
    border-color: rgba(245, 158, 11, 0.45);
    background: rgba(245, 158, 11, 0.08);
  }
  .auto-gate-ok {
    border-color: rgba(16, 185, 129, 0.35);
    background: rgba(16, 185, 129, 0.06);
  }
  .auto-gate-left {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }
  .auto-gate-title {
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--text-primary);
  }
  .auto-gate-desc {
    font-size: 0.8rem;
    color: var(--text-secondary);
    margin-top: 0.12rem;
  }
  .auto-describe {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    flex-wrap: wrap;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 0.75rem 0.95rem;
  }
  .auto-describe-input {
    flex: 1;
    min-width: 240px;
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 0.5rem 0.75rem;
    color: var(--text-primary);
    font-size: 0.85rem;
    font-family: inherit;
  }
  .auto-toast {
    padding: 0.65rem 0.9rem;
    border-radius: 8px;
    font-size: 0.82rem;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
  }
  .auto-toast-err {
    border-color: rgba(239, 68, 68, 0.45);
    background: rgba(239, 68, 68, 0.09);
    color: #EF4444;
  }
  /* Top Bar: Category Filter + Search + Refresh / Settings / + New Automation */
  .auto-filter-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    width: 100%;
    box-sizing: border-box;
    flex-wrap: nowrap;
  }
  .auto-filter-right {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-shrink: 0;
    flex-wrap: nowrap;
  }
  .auto-category-tabs {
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
    -ms-overflow-style: none;
    -webkit-overflow-scrolling: touch;
    flex: 0 1 auto;
    width: max-content;
    max-width: 100%;
    min-width: 0;
  }
  .auto-category-tabs::-webkit-scrollbar {
    display: none;
  }
  .auto-cat-btn {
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
  .auto-cat-btn:hover:not(.active) {
    color: var(--text-primary);
  }
  .auto-cat-btn.active {
    background: var(--button-primary-bg, var(--text-primary));
    color: var(--button-primary-text, var(--surface-2)) !important;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
    font-weight: 600;
  }
  .auto-search-wrap {
    position: relative;
    display: flex;
    align-items: center;
    height: 34px;
    flex-shrink: 0;
  }
  .auto-search-input {
    height: 34px;
    width: 220px;
    padding-left: 2rem;
    padding-right: 1.75rem;
    font-size: 0.8125rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    color: var(--text-primary);
    outline: none;
    box-sizing: border-box;
    transition: border-color 0.15s ease, background 0.15s ease;
  }
  .auto-search-input:focus {
    border-color: var(--text-secondary);
    background: var(--surface-1);
  }
  .auto-search-icon {
    position: absolute;
    left: 0.65rem;
    pointer-events: none;
    color: var(--text-secondary);
    width: 14px;
    height: 14px;
  }
  .auto-search-clear {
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
    border-radius: 50%;
    padding: 0;
  }
  .auto-search-clear:hover {
    color: var(--text-primary);
  }
  .auto-section-title {
    margin: 0 0 0.65rem 0;
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--text-secondary);
    text-transform: capitalize;
  }
  /* Industry Packs unified single box with horizontal + vertical dividers */
  .auto-pack-box {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 10px;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    overflow: hidden;
  }
  .auto-pack-card {
    padding: 0.95rem 1.1rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
    min-width: 0;
    box-sizing: border-box;
    border-right: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
  }
  .auto-pack-box > .auto-pack-card:nth-child(2n) {
    border-right: none;
  }
  .auto-pack-box > .auto-pack-card:last-child {
    border-bottom: none;
  }
  .auto-pack-box.is-even > .auto-pack-card:nth-last-child(2) {
    border-bottom: none;
  }
  .auto-tpl-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.85rem;
  }
  .auto-tpl-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 0.95rem;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 0.75rem;
    min-width: 0;
    box-sizing: border-box;
  }
  .auto-tpl-card:hover {
    border-color: var(--accent);
  }
  .auto-tpl-head {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 0.4rem;
    margin-bottom: 0.3rem;
  }
  .auto-tpl-name {
    font-size: 0.92rem;
    font-weight: 600;
    color: var(--text-primary);
    margin: 0;
    min-width: 0;
  }
  /* Insights-matched inline app icon chip */
  .auto-app-chip {
    background: transparent;
    border: 1px solid transparent;
    color: var(--text-secondary);
    cursor: default;
    user-select: none;
    padding: 2px 4px;
    border-radius: 0.5rem;
    display: inline-flex;
    align-items: center;
    justify-content: flex-start;
    gap: 4px;
    transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
    font-size: 0.72rem;
    font-weight: 500;
    box-sizing: border-box;
    flex-shrink: 0;
  }
  .auto-app-chip .chip-app-name {
    display: none;
    color: var(--text-secondary);
    font-size: 0.72rem;
    font-weight: 500;
    line-height: 1;
    white-space: nowrap;
  }
  .auto-app-chip:hover {
    background: var(--surface-1);
    border-color: var(--border);
  }
  .auto-app-chip:hover .chip-app-name {
    display: inline-block;
  }
  .auto-tpl-desc {
    font-size: 0.79rem;
    color: var(--text-secondary);
    line-height: 1.4;
  }
  .auto-tpl-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }
  .auto-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    font-size: 0.72rem;
    font-weight: 600;
    padding: 0.16rem 0.55rem;
    border-radius: 999px;
    background: var(--surface-3);
    color: var(--text-secondary);
  }
  .auto-pill-cron {
    border-radius: 0.5rem;
    background: transparent;
    border: 1px solid var(--border);
  }
  .auto-pill-active {
    background: rgba(16, 185, 129, 0.16);
    color: #10B981;
  }
  .auto-pill-paused {
    background: rgba(148, 163, 184, 0.16);
    color: var(--text-secondary);
  }
  .auto-pill-err {
    background: rgba(239, 68, 68, 0.15);
    color: #EF4444;
  }
  .auto-pill-ai {
    background: transparent;
    color: #A78BFA;
    padding: 0.12rem;
  }
  .auto-pill-local {
    background: transparent;
    color: var(--text-secondary);
    padding: 0.12rem;
  }
  .auto-pill-waiting {
    background: rgba(245, 158, 11, 0.16);
    color: #F59E0B;
    border: none;
    cursor: pointer;
    font-family: inherit;
    transition: background 0.15s ease;
  }
  .auto-pill-waiting:hover {
    background: rgba(245, 158, 11, 0.26);
  }
  .auto-list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
  .auto-row {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 1rem 1.15rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
  }
  .auto-row-main {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    min-width: 0;
    flex: 1 1 220px;
  }
  .auto-row-top {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    flex-wrap: wrap;
  }
  .auto-row-name {
    font-size: 0.96rem;
    font-weight: 600;
    color: var(--text-primary);
  }
  .auto-row-meta {
    font-size: 0.79rem;
    color: var(--text-secondary);
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
  }
  .auto-row-actions {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    flex-wrap: wrap;
  }
  .auto-sm-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.38rem 0.68rem;
    border-radius: 7px;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-primary);
    font-size: 0.78rem;
    font-weight: 500;
    cursor: pointer;
  }
  .auto-sm-btn:hover:not(:disabled) {
    border-color: var(--accent);
  }
  .auto-sm-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  .auto-sm-danger {
    color: #EF4444;
    border-color: rgba(239, 68, 68, 0.35);
  }
  .auto-empty {
    background: var(--surface-2);
    border: 1px dashed var(--border);
    border-radius: 10px;
    padding: 2.25rem 1.25rem;
    text-align: center;
    color: var(--text-secondary);
    font-size: 0.88rem;
  }
  .app-layout.agent-open .auto-tpl-grid,
  .app-main.agent-open .auto-tpl-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .app-layout.agent-open .auto-pack-box,
  .app-main.agent-open .auto-pack-box {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  @container auto-page (max-width: 1024px) {
    .auto-tpl-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @container auto-page (max-width: 760px) {
    .auto-tpl-grid,
    .auto-pack-box {
      grid-template-columns: 1fr !important;
    }
    .auto-pack-box > .auto-pack-card {
      border-right: none !important;
      border-bottom: 1px solid var(--border) !important;
    }
    .auto-pack-box > .auto-pack-card:last-child {
      border-bottom: none !important;
    }
    .auto-row {
      padding: 0.85rem;
      flex-direction: column;
      align-items: stretch;
      gap: 0.65rem;
    }
    .auto-row-main {
      min-width: 0;
      flex: 0 0 auto;
    }
    .auto-row-actions {
      width: 100%;
      flex-wrap: nowrap;
      overflow-x: auto;
      scrollbar-width: none;
      -ms-overflow-style: none;
      -webkit-overflow-scrolling: touch;
    }
    .auto-row-actions::-webkit-scrollbar {
      display: none;
    }
    .auto-sm-btn {
      flex-shrink: 0;
      white-space: nowrap;
    }
    .auto-describe-input {
      min-width: 0;
      width: 100%;
    }
    .auto-gate {
      padding: 0.85rem;
    }
    .auto-gate-left {
      min-width: 0;
    }
  }
  @media (max-width: 1024px) {
    .auto-tpl-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .app-layout.agent-open .auto-tpl-grid,
    .app-main.agent-open .auto-tpl-grid,
    .app-layout.agent-open .auto-pack-box,
    .app-main.agent-open .auto-pack-box {
      grid-template-columns: 1fr !important;
    }
    .app-layout.agent-open .auto-pack-box > .auto-pack-card,
    .app-main.agent-open .auto-pack-box > .auto-pack-card {
      border-right: none !important;
      border-bottom: 1px solid var(--border) !important;
    }
    .app-layout.agent-open .auto-pack-box > .auto-pack-card:last-child,
    .app-main.agent-open .auto-pack-box > .auto-pack-card:last-child {
      border-bottom: none !important;
    }
  }
  @container auto-page (max-width: 960px) {
    .auto-filter-bar {
      flex-direction: column;
      align-items: stretch;
      gap: 0.5rem;
    }
    .auto-category-tabs {
      width: max-content;
      max-width: 100%;
    }
    .auto-filter-right {
      width: 100%;
    }
    .auto-search-wrap {
      flex: 1;
      min-width: 0;
    }
    .auto-search-input {
      width: 100%;
      min-width: 0;
    }
  }
  @media (max-width: 768px) {
    .auto-filter-bar {
      flex-direction: column;
      align-items: stretch;
      gap: 0.5rem;
    }
    .auto-category-tabs {
      width: max-content;
      max-width: 100%;
    }
    .auto-filter-right {
      width: 100%;
    }
    .auto-search-wrap {
      flex: 1;
      min-width: 0;
    }
    .auto-search-input {
      width: 100%;
      min-width: 0;
    }
    .auto-tpl-grid,
    .auto-pack-box {
      grid-template-columns: 1fr;
    }
    .auto-pack-box > .auto-pack-card {
      border-right: none !important;
      border-bottom: 1px solid var(--border) !important;
    }
    .auto-pack-box > .auto-pack-card:last-child {
      border-bottom: none !important;
    }
    .auto-row {
      padding: 0.85rem;
      flex-direction: column;
      align-items: stretch;
      gap: 0.65rem;
    }
    .auto-row-main {
      min-width: 0;
      flex: 0 0 auto;
    }
    .auto-row-actions {
      width: 100%;
      flex-wrap: nowrap;
      overflow-x: auto;
      scrollbar-width: none;
      -ms-overflow-style: none;
      -webkit-overflow-scrolling: touch;
    }
    .auto-row-actions::-webkit-scrollbar {
      display: none;
    }
    .auto-sm-btn {
      flex-shrink: 0;
      white-space: nowrap;
    }
    .auto-describe-input {
      min-width: 0;
      width: 100%;
    }
  }
  .auto-modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.55);
    z-index: 125;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1rem;
  }
  .auto-modal-card {
    width: 100%;
    max-width: 440px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 12px;
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35);
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  .auto-modal-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.9rem 1.15rem;
    border-bottom: 1px solid var(--border);
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--text-primary);
  }
  .auto-modal-body {
    padding: 1rem 1.15rem;
    display: flex;
    flex-direction: column;
    gap: 0.65rem;
  }
  .auto-target-choice {
    width: 100%;
    text-align: left;
    padding: 0.8rem 0.95rem;
    border-radius: 9px;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-primary);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    transition: border-color 0.15s ease, background 0.15s ease;
  }
  .auto-target-choice:hover:not(:disabled) {
    border-color: var(--accent);
    background: var(--surface-3);
  }
  .auto-target-choice:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .auto-target-title {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.88rem;
    font-weight: 600;
    color: var(--text-primary);
  }
  .auto-target-sub {
    font-size: 0.76rem;
    color: var(--text-secondary);
    margin-top: 0.2rem;
    line-height: 1.35;
  }
`;

interface AutomationsListSectionProps {
  itemsCount: number;
  filteredItems: AutomationAgentRow[];
  loading: boolean;
  profileTz: string;
  workerDeployed: boolean;
  confirmDeleteId: string | null;
  testingId: string | null;
  onResetFilters$: QRL<() => void>;
  onToggleActive$: QRL<(row: AutomationAgentRow) => void>;
  onTestRun$: QRL<(row: AutomationAgentRow) => void>;
  onOpenRuns$: QRL<(row: AutomationAgentRow) => void>;
  onOpenEdit$: QRL<(row: AutomationAgentRow) => void>;
  onDelete$: QRL<(id: string) => void>;
}

function normalizeAutomationDomain(raw?: string | null): string {
  const d = (raw || "general").toLowerCase().trim();
  if (d === "website" || d === "pages") return "domains";
  if (d === "subscribers" || d === "email") return "inbox";
  return d;
}

function getDomainLabel(domain?: string | null): string {
  switch (normalizeAutomationDomain(domain)) {
    case "shop":
      return "Shop";
    case "crm":
      return "CRM";
    case "inbox":
      return "Inbox";
    case "domains":
      return "Domains";
    case "content":
      return "Content";
    case "social":
      return "Social";
    case "agents":
      return "Agents";
    case "accounts":
      return "Accounts";
    case "tax":
      return "Tax";
    case "community":
      return "Community";
    default:
      return "Automations";
  }
}

const AUTOMATION_FILTER_TABS: ReadonlyArray<{ id: string; label: string }> = [
  { id: "all", label: "All" },
  { id: "shop", label: "Shop" },
  { id: "crm", label: "CRM" },
  { id: "inbox", label: "Inbox" },
  { id: "domains", label: "Domains" },
  { id: "content", label: "Content" },
  { id: "social", label: "Social" },
  { id: "agents", label: "Agents" },
];

const DomainIcon = component$<{ domain?: string | null; size?: number }>(({ domain, size = 14 }) => {
  const style = `width:${size}px;height:${size}px`;
  switch (normalizeAutomationDomain(domain)) {
    case "all":
      return <LuLayers style={style} />;
    case "shop":
      return <LuShoppingBag style={style} />;
    case "crm":
      return <LuUsers style={style} />;
    case "inbox":
      return <LuMail style={style} />;
    case "domains":
      return <LuGlobe style={style} />;
    case "content":
      return <LuBookOpen style={style} />;
    case "social":
      return <LuShare2 style={style} />;
    case "agents":
      return <LuBot style={style} />;
    case "accounts":
      return <LuLandmark style={style} />;
    case "tax":
      return <LuReceipt style={style} />;
    case "community":
      return <LuMessageSquare style={style} />;
    default:
      return <LuZap style={style} />;
  }
});

export const AutomationsListSection = component$<AutomationsListSectionProps>((props) => {
  return (
    <div>
      <h2 class="auto-section-title">
        Your Automations ({props.filteredItems.length}
        {props.filteredItems.length !== props.itemsCount ? ` of ${props.itemsCount}` : ""})
      </h2>
      {props.loading && props.itemsCount === 0 ? (
        <div class="auto-empty">Loading automations...</div>
      ) : props.itemsCount === 0 ? (
        <div class="auto-empty">
          No automations yet. Describe what you want above, pick a Starter Template, or click{" "}
          <strong>New Automation</strong>.
        </div>
      ) : props.filteredItems.length === 0 ? (
        <div class="auto-empty">
          No automations match the current filter.{" "}
          <button
            type="button"
            class="auto-sm-btn"
            style="margin-left:0.5rem;"
            onClick$={() => props.onResetFilters$()}
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div class="auto-list">
          {props.filteredItems.map((row) => {
            const steps = parseFlowSteps(row.flow_steps);
            const cfg = parseTriggerConfig(row.trigger_config);
            const isRowActive = Number(row.is_active) === 1;
            const isRowPublished = Number(row.is_published) === 1;
            const isRowLocalOnly = row.mode === "cli" || hasLocalOnlyFlowSteps(steps);
            const isAutonomous = steps.length === 0;
            const hasAiStep = isAutonomous || usesAiFlowSteps(steps);
            const isAutoPaused = Boolean(cfg.auto_paused);
            const appLabel = getDomainLabel(row.domain);
            const triggerDesc =
              row.trigger_type === "cron" || row.trigger_type === "schedule"
                ? `Schedule (${row.schedule_cron || "* * * * *"}) · ${row.schedule_tz || props.profileTz}`
                : row.trigger_type === "event"
                  ? `Event: ${cfg.event || "unset"}`
                  : row.trigger_type === "webhook"
                    ? `Webhook (${cfg.webhook_token_hash ? "token active" : "no token"})`
                    : "Manual";

            return (
              <div class="auto-row" key={row.id}>
                <div class="auto-row-main">
                  <div class="auto-row-top">
                    <span class="auto-app-chip" aria-label={appLabel} title={appLabel}>
                      <DomainIcon domain={row.domain} size={14} />
                      <span class="chip-app-name">{appLabel}</span>
                    </span>
                    <span class="auto-row-name">{row.name}</span>
                    <span class={`auto-pill ${isRowActive ? "auto-pill-active" : "auto-pill-paused"}`}>
                      {isRowActive ? (
                        isRowPublished ? (
                          <>
                            <LuCloud style="width:0.74rem;height:0.74rem;" /> App + Cloud
                          </>
                        ) : (
                          <>
                            <LuLaptop style="width:0.74rem;height:0.74rem;" /> App only
                          </>
                        )
                      ) : (
                        "Paused"
                      )}
                    </span>
                    {!isRowActive && !cfg.activated_at && !isAutoPaused && row.mode !== "cli" && (
                      <button
                        type="button"
                        class="auto-pill auto-pill-waiting"
                        title="Click to review & activate"
                        onClick$={() => props.onToggleActive$(row)}
                      >
                        Waiting review
                      </button>
                    )}
                    {hasAiStep && (
                      <span
                        class="auto-pill auto-pill-ai"
                        title={isAutonomous ? "Autonomous AI" : "Uses AI"}
                        aria-label={isAutonomous ? "Autonomous AI" : "Uses AI"}
                      >
                        <LuSparkles style="width:12px;height:12px;" />
                      </span>
                    )}
                    {isRowLocalOnly && row.mode !== "cli" && (
                      <span class="auto-pill auto-pill-local" title="App only (Local)" aria-label="App only (Local)">
                        <LuLaptop style="width:12px;height:12px;" />
                      </span>
                    )}
                    {isAutoPaused && (
                      <span class="auto-pill auto-pill-err">
                        <LuShieldAlert style="width:0.72rem;height:0.72rem;" /> Auto-paused
                      </span>
                    )}
                    {row.mode === "cli" && <span class="auto-pill">CLI (local only)</span>}
                  </div>
                  <div class="auto-row-meta">
                    <span>{triggerDesc}</span>
                    <span>
                      {isAutonomous
                        ? "· AI Loop"
                        : `· ${steps.length} step${steps.length === 1 ? "" : "s"}`}
                    </span>
                    <span>· {row.total_runs} run{row.total_runs === 1 ? "" : "s"}</span>
                    <span>· Cost ${(row.total_cost || 0).toFixed(4)}</span>
                    <span>· Last run: {formatUnixTs(row.last_run_at)}</span>
                  </div>
                </div>

                <div class="auto-row-actions">
                  <button
                    class="auto-sm-btn"
                    type="button"
                    onClick$={() => props.onToggleActive$(row)}
                    title={isRowActive ? "Pause automation" : "Review & Activate"}
                  >
                    {isRowActive ? (
                      <>
                        <LuPause style="width:0.78rem;height:0.78rem;" /> Pause
                      </>
                    ) : props.workerDeployed && !isRowLocalOnly ? (
                      <>
                        <LuCloud style="width:0.78rem;height:0.78rem;" /> Activate
                      </>
                    ) : (
                      <>
                        <LuPower style="width:0.78rem;height:0.78rem;" /> Activate
                      </>
                    )}
                  </button>
                  <button
                    class="auto-sm-btn"
                    type="button"
                    disabled={row.mode === "cli" || props.testingId === row.id}
                    onClick$={() => props.onTestRun$(row)}
                  >
                    {props.testingId === row.id ? (
                      <LuRefreshCw class="auto-spin" style="width:0.78rem;height:0.78rem;" />
                    ) : (
                      <LuPlay style="width:0.78rem;height:0.78rem;" />
                    )}
                    {props.testingId === row.id ? "Running..." : "Test Run"}
                  </button>
                  <button class="auto-sm-btn" type="button" onClick$={() => props.onOpenRuns$(row)}>
                    <LuHistory style="width:0.78rem;height:0.78rem;" /> Runs
                  </button>
                  <button class="auto-sm-btn" type="button" onClick$={() => props.onOpenEdit$(row)}>
                    <LuPencil style="width:0.78rem;height:0.78rem;" /> Edit
                  </button>
                  <button
                    class={`auto-sm-btn ${props.confirmDeleteId === row.id ? "auto-sm-danger" : ""}`}
                    type="button"
                    onClick$={() => props.onDelete$(row.id)}
                  >
                    <LuTrash2 style="width:0.78rem;height:0.78rem;" />
                    {props.confirmDeleteId === row.id ? "Confirm?" : "Delete"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

export default component$(() => {
  useStyles$(STYLES);
  const appCtx = useContext(AppContext);
  const nav = useNavigate();
  const profileId = appCtx.activeProfileId.value || "default";

  const cfStatus = useSignal<AutomationCfStatus | null>(
    automationsSessionCache?.profileId === profileId ? automationsSessionCache.cfStatus : null,
  );
  const items = useSignal<AutomationAgentRow[]>(
    automationsSessionCache?.profileId === profileId ? automationsSessionCache.items : [],
  );
  const loading = useSignal(!automationsSessionCache || automationsSessionCache.profileId !== profileId);
  const refreshing = useSignal(false);
  const workerSettingsOpen = useSignal(false);
  const rotating = useSignal(false);
  const installingPackId = useSignal<string | null>(null);
  const describePrompt = useSignal("");
  const describing = useSignal(false);
  const bannerMsg = useSignal<{ text: string; isError?: boolean } | null>(null);

  // Modals & SlideOvers
  const cfModalOpen = useSignal(false);
  const cfModalInitial = useSignal<any | null>(null);

  const editorOpen = useSignal(false);
  const editingRow = useSignal<AutomationAgentRow | null>(null);
  const presetDraft = useSignal<any | null>(null);
  const savingEditor = useSignal(false);

  const activateModalOpen = useSignal(false);
  const activatingRow = useSignal<AutomationAgentRow | null>(null);
  const activatingBusy = useSignal(false);

  const runsOpen = useSignal(false);
  const runsTarget = useSignal<AutomationAgentRow | null>(null);
  const runsList = useSignal<AutomationRunRow[]>([]);
  const runsLoading = useSignal(false);

  const confirmDeleteId = useSignal<string | null>(null);
  const testingId = useSignal<string | null>(null);
  const testRunRow = useSignal<AutomationAgentRow | null>(null);
  const activeCategory = useSignal<string>("all");
  const searchQuery = useSignal<string>("");

  const loadAll$ = $(async () => {
    refreshing.value = true;
    try {
      const [status, list] = await Promise.all([checkAutomationCfStatus(), listAutomations()]);
      cfStatus.value = status;
      items.value = list;
      const pid = appCtx.activeProfileId.value || "default";
      automationsSessionCache = { profileId: pid, cfStatus: status, items: list };
    } catch (err: any) {
      bannerMsg.value = { text: err?.message || String(err), isError: true };
    } finally {
      loading.value = false;
      refreshing.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const pid = track(() => appCtx.activeProfileId.value);
    if (!pid) return;
    void loadAll$();
  });

  const openCloudflareConnect$ = $(() => {
    cfModalInitial.value = {
      name: "Cloudflare",
      service: "cloudflare",
      label: "Cloudflare Workers",
    };
    cfModalOpen.value = true;
  });

  const openDeployPage$ = $(() => {
    void nav("/dashboard/deploy/");
  });

  const openConnectionsPage$ = $(() => {
    void nav("/dashboard/settings/connections/");
  });

  const handleRotateSecret$ = $(async () => {
    rotating.value = true;
    bannerMsg.value = null;
    try {
      const res = await rotateAutomationSigningSecret(cfStatus.value?.cfAccountId ?? null, null);
      bannerMsg.value = { text: `Rotated signing secret on ${res.worker_name}.` };
    } catch (err: any) {
      bannerMsg.value = { text: err?.message || String(err), isError: true };
    } finally {
      rotating.value = false;
    }
  });

  const handleDescribeIt$ = $(async () => {
    if (!describePrompt.value.trim()) return;
    describing.value = true;
    bannerMsg.value = null;
    try {
      const draft = await describeAutomationFlow(describePrompt.value.trim());
      editingRow.value = null;
      presetDraft.value = {
        name: draft.name || "AI Drafted Automation",
        description: draft.description || "",
        domain: draft.domain || "general",
        triggerType: draft.triggerType || "manual",
        scheduleCron: draft.scheduleCron || undefined,
        eventName: draft.eventName || undefined,
        approvalMode: draft.approvalMode || "ask",
        steps: Array.isArray(draft.steps) ? draft.steps : [],
      };
      editorOpen.value = true;
      describePrompt.value = "";
    } catch (err: any) {
      bannerMsg.value = { text: err?.message || String(err), isError: true };
    } finally {
      describing.value = false;
    }
  });

  const openNew$ = $(() => {
    editingRow.value = null;
    presetDraft.value = null;
    editorOpen.value = true;
  });

  const openTemplate$ = $((tpl: AutomationTemplate) => {
    editingRow.value = null;
    presetDraft.value = {
      name: tpl.name,
      description: tpl.description,
      domain: tpl.domain,
      triggerType: tpl.triggerType,
      scheduleCron: tpl.scheduleCron,
      eventName: tpl.eventName,
      approvalMode: tpl.approvalMode,
      steps: tpl.steps,
    };
    editorOpen.value = true;
  });

  const handleInstallPack$ = $(async (pack: VerticalPack) => {
    installingPackId.value = pack.id;
    bannerMsg.value = null;
    try {
      const tz = cfStatus.value?.profileTimezone || "UTC";
      let count = 0;
      for (const tid of pack.templateIds) {
        const tpl = STARTER_TEMPLATES.find((t) => t.id === tid);
        if (!tpl) continue;
        const trigCfg = tpl.triggerType === "event" && tpl.eventName ? JSON.stringify({ event: tpl.eventName }) : "{}";
        await createAutomation({
          name: `${tpl.name} (${pack.name})`,
          description: tpl.description,
          domain: tpl.domain,
          approvalMode: tpl.approvalMode,
          flowSteps: JSON.stringify(tpl.steps),
          triggerType: tpl.triggerType,
          scheduleCron: tpl.scheduleCron || null,
          scheduleTz: tz,
          triggerConfig: trigCfg,
        });
        count++;
      }
      await loadAll$();
      bannerMsg.value = {
        text: `Installed ${count} paused automations from ${pack.name}. Review and Activate each one when ready.`,
      };
    } catch (err: any) {
      bannerMsg.value = { text: err?.message || String(err), isError: true };
    } finally {
      installingPackId.value = null;
    }
  });

  const openEdit$ = $((row: AutomationAgentRow) => {
    presetDraft.value = null;
    editingRow.value = row;
    editorOpen.value = true;
  });

  const openRuns$ = $(async (row: AutomationAgentRow) => {
    runsTarget.value = row;
    runsOpen.value = true;
    runsLoading.value = true;
    try {
      runsList.value = await listAutomationRuns(row.id, 30);
    } finally {
      runsLoading.value = false;
    }
  });

  const refreshRuns$ = $(async () => {
    if (!runsTarget.value) return;
    runsLoading.value = true;
    try {
      runsList.value = await listAutomationRuns(runsTarget.value.id, 30);
      await loadAll$();
    } finally {
      runsLoading.value = false;
    }
  });

  const executeTestRun$ = $(async (row: AutomationAgentRow, target: "local" | "cloud") => {
    testRunRow.value = null;
    testingId.value = row.id;
    bannerMsg.value = null;
    try {
      const res = await triggerAutomationRun(row.id, { kind: "manual", source: "ui_test" }, target);
      bannerMsg.value = {
        text: `Test run started in ${target === "cloud" ? "Cloud" : "App"} (${res.instanceId || res.taskId || "queued"}).`,
      };
      await openRuns$(row);
      await loadAll$();
    } catch (err: any) {
      bannerMsg.value = { text: err?.message || String(err), isError: true };
    } finally {
      testingId.value = null;
    }
  });

  const handleTestRun$ = $((row: AutomationAgentRow) => {
    testRunRow.value = row;
  });

  const handleSaveEditor$ = $(async (payload: AutomationEditorSavePayload) => {
    savingEditor.value = true;
    bannerMsg.value = null;
    try {
      let saved: AutomationAgentRow;
      if (payload.id) {
        saved = await updateAutomation({
          id: payload.id,
          name: payload.name,
          description: payload.description || null,
          domain: payload.domain,
          approvalMode: payload.approvalMode,
          flowSteps: payload.flowSteps,
          clearFlowSteps: payload.clearFlowSteps,
          triggerType: payload.triggerType,
          scheduleCron: payload.scheduleCron,
          scheduleTz: payload.scheduleTz,
          triggerConfig: payload.triggerConfig,
          allowedTools: payload.allowedTools,
          systemPrompt: payload.systemPrompt,
          userPrompt: payload.userPrompt,
        });
      } else {
        saved = await createAutomation({
          name: payload.name,
          description: payload.description || null,
          domain: payload.domain,
          approvalMode: payload.approvalMode,
          flowSteps: payload.flowSteps,
          triggerType: payload.triggerType,
          scheduleCron: payload.scheduleCron,
          scheduleTz: payload.scheduleTz,
          triggerConfig: payload.triggerConfig,
          allowedTools: payload.allowedTools,
          systemPrompt: payload.systemPrompt,
          userPrompt: payload.userPrompt,
        });
      }
      if (payload.isActive) {
        saved = await activateAutomation(saved.id, true, payload.isPublished);
      }
      editorOpen.value = false;
      await loadAll$();
      if (payload.runAfterSave) {
        testRunRow.value = saved;
      }
    } catch (err: any) {
      bannerMsg.value = { text: err?.message || String(err), isError: true };
    } finally {
      savingEditor.value = false;
    }
  });

  const handleToggleActive$ = $(async (row: AutomationAgentRow) => {
    if (Number(row.is_active) === 1) {
      try {
        await activateAutomation(row.id, false);
        await loadAll$();
      } catch (err: any) {
        bannerMsg.value = { text: err?.message || String(err), isError: true };
      }
    } else {
      activatingRow.value = row;
      activateModalOpen.value = true;
    }
  });

  const confirmActivate$ = $(async (publishCloud: boolean) => {
    if (!activatingRow.value) return;
    activatingBusy.value = true;
    bannerMsg.value = null;
    try {
      await activateAutomation(activatingRow.value.id, true, publishCloud);
      activateModalOpen.value = false;
      await loadAll$();
    } catch (err: any) {
      bannerMsg.value = { text: err?.message || String(err), isError: true };
    } finally {
      activatingBusy.value = false;
    }
  });

  const handleDelete$ = $(async (id: string) => {
    if (confirmDeleteId.value !== id) {
      confirmDeleteId.value = id;
      return;
    }
    confirmDeleteId.value = null;
    try {
      await deleteAutomation(id);
      await loadAll$();
    } catch (err: any) {
      bannerMsg.value = { text: err?.message || String(err), isError: true };
    }
  });

  const status = cfStatus.value;
  const workerDeployed = Boolean(status?.workerDeployed);
  const profileTz = status?.profileTimezone || "UTC";
  const draftReviewItems = items.value.filter((row) => {
    const c = parseTriggerConfig(row.trigger_config);
    return Number(row.is_active) !== 1 && !c.activated_at && !c.auto_paused && row.mode !== "cli";
  });

  const cat = activeCategory.value;
  const q = searchQuery.value.toLowerCase().trim();
  const matchesCatAndSearch = (domain: string | null | undefined, haystack: string) => {
    const nd = normalizeAutomationDomain(domain);
    if (cat !== "all" && nd !== cat) return false;
    if (!q) return true;
    return haystack.toLowerCase().includes(q) || nd.includes(q);
  };
  const filteredItems = items.value.filter((row) =>
    matchesCatAndSearch(
      row.domain,
      `${row.name} ${row.description || ""} ${row.trigger_type} ${row.schedule_cron || ""}`,
    ),
  );
  const filteredTemplates = STARTER_TEMPLATES.filter((tpl) =>
    matchesCatAndSearch(
      tpl.domain,
      `${tpl.name} ${tpl.description} ${tpl.triggerType} ${tpl.scheduleCron || ""} ${tpl.eventName || ""}`,
    ),
  );
  const filteredPacks = VERTICAL_PACKS.filter((pack) => {
    const matchesPackText = !q || `${pack.name} ${pack.tagline}`.toLowerCase().includes(q);
    if (cat === "all") return matchesPackText;
    const packTemplates = pack.templateIds
      .map((tid) => STARTER_TEMPLATES.find((t) => t.id === tid))
      .filter(Boolean) as AutomationTemplate[];
    const matchesCat = packTemplates.some((t) => normalizeAutomationDomain(t.domain) === cat);
    return matchesCat && matchesPackText;
  });
  const hasAutomations = items.value.length > 0;
  const resetFilters$ = $(() => {
    activeCategory.value = "all";
    searchQuery.value = "";
  });

  return (
    <div class="auto-page">
      {/* Unified Top Bar: Category Filter + Search + Actions */}
      <div class="auto-filter-bar">
        <div
          class="auto-category-tabs"
          role="tablist"
          aria-label="Automations category filter"
          onWheel$={(e, target) => {
            if (e.deltaY !== 0 && target.scrollWidth > target.clientWidth) {
              target.scrollLeft += e.deltaY;
            }
          }}
        >
          {AUTOMATION_FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              class={`auto-cat-btn ${activeCategory.value === tab.id ? "active" : ""}`}
              onClick$={(_, target) => {
                activeCategory.value = tab.id;
                target.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
              }}
            >
              <DomainIcon domain={tab.id} size={13} />
              {tab.label}
            </button>
          ))}
        </div>

        <div class="auto-filter-right">
          <div class="auto-search-wrap">
            <LuSearch class="auto-search-icon" />
            <input
              type="text"
              class="auto-search-input"
              placeholder="Search automations..."
              value={searchQuery.value}
              onInput$={(_, el) => {
                searchQuery.value = el.value;
              }}
              aria-label="Search automations and templates"
            />
            {searchQuery.value && (
              <button
                type="button"
                class="auto-search-clear"
                onClick$={() => {
                  searchQuery.value = "";
                }}
                aria-label="Clear search"
              >
                <LuX style="width:13px;height:13px;" />
              </button>
            )}
          </div>

          <button
            class="auto-btn auto-btn-icon"
            type="button"
            onClick$={loadAll$}
            disabled={loading.value || refreshing.value}
            aria-label="Refresh Automations & Worker Status"
            title="Refresh Automations & Worker Status"
          >
            <LuRotateCw
              class={loading.value || refreshing.value ? "auto-spin" : undefined}
              style="width:0.88rem;height:0.88rem;"
            />
          </button>
          <button
            class={`auto-btn auto-btn-icon ${workerSettingsOpen.value ? "auto-btn-active" : ""}`}
            type="button"
            title="Cloud Worker Settings (Signing Secret, AI Connections & Full Deploy)"
            onClick$={() => {
              workerSettingsOpen.value = !workerSettingsOpen.value;
            }}
          >
            <LuSettings style="width:0.88rem;height:0.88rem;" />
          </button>
          <button class="auto-btn" type="button" onClick$={openNew$}>
            <LuPlus style="width:0.9rem;height:0.9rem;" /> New Automation
          </button>
        </div>
      </div>

      {/* Cloudflare Connect & Worker Deploy Gate */}
      {loading.value && !status ? (
        <div class="auto-gate">
          <div class="auto-gate-left">
            <LuRefreshCw class="auto-spin" style="width:1.15rem;height:1.15rem;color:var(--text-secondary);flex-shrink:0;" />
            <div>
              <div class="auto-gate-title">Checking Cloudflare & Worker status…</div>
              <div class="auto-gate-desc">Reading connected account and active deployment for this profile.</div>
            </div>
          </div>
        </div>
      ) : !status?.cloudflareConnected ? (
        <div class="auto-gate auto-gate-warn">
          <div class="auto-gate-left">
            <LuCloud style="width:1.25rem;height:1.25rem;color:#F59E0B;flex-shrink:0;" />
            <div>
              <div class="auto-gate-title">Connect Cloudflare to run Cloud Automations</div>
              <div class="auto-gate-desc">
                Add your Cloudflare API token and Account ID in Connections before deploying your unified Worker.
              </div>
            </div>
          </div>
          <button class="auto-btn auto-btn-primary" type="button" onClick$={openCloudflareConnect$}>
            Connect Cloudflare
          </button>
        </div>
      ) : !workerDeployed ? (
        <div class="auto-gate auto-gate-warn">
          <div class="auto-gate-left">
            <LuCloud style="width:1.25rem;height:1.25rem;color:#F59E0B;flex-shrink:0;" />
            <div>
              <div class="auto-gate-title">Deploy Your Site & Automation Worker</div>
              <div class="auto-gate-desc">
                Cloudflare connected ({status.cfAccountId}). Run one full Deploy to publish your unified Worker (site, email, cron dispatcher & Workflows).
              </div>
            </div>
          </div>
          <button class="auto-btn auto-btn-primary" type="button" onClick$={openDeployPage$}>
            <LuZap style="width:0.85rem;height:0.85rem;" />
            Go to Deploy <LuArrowRight style="width:0.85rem;height:0.85rem;" />
          </button>
        </div>
      ) : workerSettingsOpen.value ? (
        <div class="auto-gate auto-gate-ok">
          <div class="auto-gate-left">
            <LuCheckCircle2 style="width:1.15rem;height:1.15rem;color:#10B981;flex-shrink:0;" />
            <div>
              <div class="auto-gate-title">Worker Active · {status.workerName}</div>
              <div class="auto-gate-desc">
                {status.workerUrl || "HMAC-signed unified Worker deployed"} · AI keys load live from Settings → Connections
                {status.connectedAiProviders?.length > 0
                  ? ` (${status.connectedAiProviders.join(", ")})`
                  : " (no AI provider key added yet)"}
              </div>
            </div>
          </div>
          <div class="auto-header-actions">
            <button class="auto-btn" type="button" onClick$={openConnectionsPage$}>
              <LuSparkles style="width:0.82rem;height:0.82rem;" />
              AI Connections ({status.connectedAiProviders?.length || 0})
            </button>
            <button
              class="auto-btn"
              type="button"
              disabled={rotating.value}
              title="Generate a new 64-char HMAC secret in UserDB and push it to your Worker"
              onClick$={handleRotateSecret$}
            >
              {rotating.value ? (
                <LuRefreshCw class="auto-spin" style="width:0.82rem;height:0.82rem;" />
              ) : (
                <LuKeyRound style="width:0.82rem;height:0.82rem;" />
              )}
              {rotating.value ? "Rotating..." : "Rotate Secret"}
            </button>
            <button class="auto-btn auto-btn-primary" type="button" onClick$={openDeployPage$}>
              <LuCloud style="width:0.82rem;height:0.82rem;" />
              Full Deploy <LuArrowRight style="width:0.82rem;height:0.82rem;" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Describe It (P2) */}
      <div class="auto-describe">
        <LuSparkles
          class={describing.value ? "auto-pulse" : undefined}
          style="width:1rem;height:1rem;color:#A78BFA;flex-shrink:0;"
        />
        <input
          class="auto-describe-input"
          value={describePrompt.value}
          disabled={describing.value}
          onInput$={(_, el) => {
            describePrompt.value = el.value;
          }}
          onKeyDown$={(e) => {
            if (e.key === "Enter" && describePrompt.value.trim() && !describing.value) {
              e.preventDefault();
              void handleDescribeIt$();
            }
          }}
          placeholder='Describe it: e.g. "Every morning at 9am check domains expiring in 30 days and create a CRM task"'
        />
        <button
          class="auto-btn auto-btn-primary"
          type="button"
          disabled={describing.value || !describePrompt.value.trim()}
          onClick$={handleDescribeIt$}
        >
          {describing.value ? (
            <LuRefreshCw class="auto-spin" style="width:0.85rem;height:0.85rem;" />
          ) : (
            <LuSparkles style="width:0.85rem;height:0.85rem;" />
          )}
          {describing.value ? "Drafting..." : "Draft with AI"}
        </button>
      </div>

      {bannerMsg.value && (
        <div class={`auto-toast ${bannerMsg.value.isError ? "auto-toast-err" : ""}`}>
          {bannerMsg.value.text}
        </div>
      )}

      {/* §7b: Pending review banner for agent-drafted / unactivated automations */}
      {draftReviewItems.length > 0 && (
        <div class="auto-gate auto-gate-warn">
          <div class="auto-gate-left">
            <LuZap style="width:1.15rem;height:1.15rem;color:#F59E0B;flex-shrink:0;" />
            <div>
              <div class="auto-gate-title">
                {`${draftReviewItems.length} automation${draftReviewItems.length === 1 ? "" : "s"} waiting for review`}
              </div>
              <div class="auto-gate-desc">
                New drafts stay Paused until you review steps and tap Activate. Next up: <strong>{draftReviewItems[0].name}</strong>
              </div>
            </div>
          </div>
          <button
            class="auto-btn auto-btn-primary"
            type="button"
            onClick$={() => {
              activatingRow.value = draftReviewItems[0];
              activateModalOpen.value = true;
            }}
          >
            Review &amp; Activate
          </button>
        </div>
      )}

      {hasAutomations && (
        <AutomationsListSection
          itemsCount={items.value.length}
          filteredItems={filteredItems}
          loading={loading.value}
          profileTz={profileTz}
          workerDeployed={workerDeployed}
          confirmDeleteId={confirmDeleteId.value}
          testingId={testingId.value}
          onResetFilters$={resetFilters$}
          onToggleActive$={handleToggleActive$}
          onTestRun$={handleTestRun$}
          onOpenRuns$={openRuns$}
          onOpenEdit$={openEdit$}
          onDelete$={handleDelete$}
        />
      )}

      {filteredPacks.length > 0 && (
        <div>
          <h2 class="auto-section-title">Industry Packs</h2>
          <div class={`auto-pack-box ${filteredPacks.length % 2 === 0 ? "is-even" : ""}`}>
            {filteredPacks.map((pack) => (
              <div class="auto-pack-card" key={pack.id}>
                <div style="min-width:0;flex:1;">
                  <div class="auto-tpl-name" style="display:flex;align-items:center;gap:0.4rem;margin-bottom:0.25rem;">
                    <LuPackage style="width:0.9rem;height:0.9rem;color:#F59E0B;flex-shrink:0;" />
                    {pack.name}
                  </div>
                  <div class="auto-tpl-desc">{pack.tagline}</div>
                </div>
                <button
                  class="auto-btn"
                  type="button"
                  disabled={installingPackId.value === pack.id}
                  onClick$={() => handleInstallPack$(pack)}
                >
                  {installingPackId.value === pack.id && (
                    <LuRefreshCw class="auto-spin" style="width:0.82rem;height:0.82rem;" />
                  )}
                  {installingPackId.value === pack.id ? "Adding..." : `Add ${pack.templateIds.length} Templates`}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <h2 class="auto-section-title">Starter Templates ({filteredTemplates.length})</h2>
        {filteredTemplates.length === 0 ? (
          <div class="auto-empty">No starter templates match the current filter.</div>
        ) : (
          <div class="auto-tpl-grid">
            {filteredTemplates.map((tpl) => {
              const appLabel = getDomainLabel(tpl.domain);
              return (
                <div class="auto-tpl-card" key={tpl.id}>
                  <div>
                    <div class="auto-tpl-head">
                      <div class="auto-app-chip" aria-label={appLabel} title={appLabel}>
                        <DomainIcon domain={tpl.domain} size={14} />
                        <span class="chip-app-name">{appLabel}</span>
                      </div>
                      <div class="auto-tpl-name">{tpl.name}</div>
                    </div>
                    <div class="auto-tpl-desc">{tpl.description}</div>
                    {tpl.unavailableReason && (
                      <div style="margin-top:0.35rem;font-size:0.72rem;color:#f59e0b;line-height:1.35;">
                        {tpl.unavailableReason}
                      </div>
                    )}
                  </div>
                  <div class="auto-tpl-foot">
                    <div style="display:flex;gap:0.3rem;flex-wrap:wrap;align-items:center;">
                      <span class="auto-pill auto-pill-cron">
                        {tpl.triggerType === "cron" || tpl.triggerType === "schedule"
                          ? `Cron · ${tpl.scheduleCron}`
                          : tpl.triggerType === "event"
                            ? tpl.eventName
                            : "Manual"}
                      </span>
                      {tpl.usesAi && (
                        <span class="auto-pill auto-pill-ai" title="Uses AI" aria-label="Uses AI">
                          <LuSparkles style="width:12px;height:12px;" />
                        </span>
                      )}
                      {tpl.localOnly && (
                        <span class="auto-pill auto-pill-local" title="App only (Local)" aria-label="App only (Local)">
                          <LuLaptop style="width:12px;height:12px;" />
                        </span>
                      )}
                    </div>
                    <button
                      class="auto-sm-btn"
                      type="button"
                      disabled={Boolean(tpl.unavailableReason)}
                      title={tpl.unavailableReason || undefined}
                      onClick$={() => { if (!tpl.unavailableReason) openTemplate$(tpl); }}
                    >
                      {tpl.unavailableReason ? "Unavailable" : "Use"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {!hasAutomations && (
        <AutomationsListSection
          itemsCount={items.value.length}
          filteredItems={filteredItems}
          loading={loading.value}
          profileTz={profileTz}
          workerDeployed={workerDeployed}
          confirmDeleteId={confirmDeleteId.value}
          testingId={testingId.value}
          onResetFilters$={resetFilters$}
          onToggleActive$={handleToggleActive$}
          onTestRun$={handleTestRun$}
          onOpenRuns$={openRuns$}
          onOpenEdit$={openEdit$}
          onDelete$={handleDelete$}
        />
      )}

      {testRunRow.value && (
        <div
          class="auto-modal-backdrop"
          onClick$={(e) => {
            if (e.target === e.currentTarget && !testingId.value) testRunRow.value = null;
          }}
        >
          <div class="auto-modal-card">
            <div class="auto-modal-head">
              <span style="display:inline-flex;align-items:center;gap:0.45rem;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                <LuPlay style="width:0.95rem;height:0.95rem;flex-shrink:0;" />
                Test Run · {testRunRow.value.name}
              </span>
              <button
                type="button"
                class="auto-search-clear"
                style="position:static;"
                onClick$={() => {
                  testRunRow.value = null;
                }}
                aria-label="Close"
              >
                <LuX style="width:15px;height:15px;" />
              </button>
            </div>
            <div class="auto-modal-body">
              <button
                type="button"
                class="auto-target-choice"
                disabled={Boolean(testingId.value)}
                onClick$={() => {
                  if (testRunRow.value) void executeTestRun$(testRunRow.value, "local");
                }}
              >
                <div>
                  <div class="auto-target-title">
                    <LuLaptop style="width:0.95rem;height:0.95rem;color:var(--accent);" />
                    App only (Local)
                  </div>
                  <div class="auto-target-sub">
                    Runs immediately inside BusinessKit Desktop using your local database &amp; AI connections.
                  </div>
                </div>
                <LuArrowRight style="width:0.9rem;height:0.9rem;color:var(--text-secondary);flex-shrink:0;" />
              </button>

              {(() => {
                const testLocalOnly =
                  testRunRow.value.mode === "cli" || hasLocalOnlyFlowSteps(testRunRow.value.flow_steps);
                return (
                  <button
                    type="button"
                    class="auto-target-choice"
                    disabled={!workerDeployed || testLocalOnly || Boolean(testingId.value)}
                    onClick$={() => {
                      if (testRunRow.value) void executeTestRun$(testRunRow.value, "cloud");
                    }}
                  >
                    <div>
                      <div class="auto-target-title">
                        <LuCloud style="width:0.95rem;height:0.95rem;color:#10B981;" />
                        Cloud Worker
                      </div>
                      <div class="auto-target-sub">
                        {testLocalOnly
                          ? "App-only workflow — uses local BusinessKit routines and cannot run on Cloud Workers."
                          : workerDeployed
                            ? `Triggers your deployed Worker (${status?.workerUrl || status?.workerName || "Cloudflare"}).`
                            : "Deploy your Cloudflare Worker first to run cloud tests."}
                      </div>
                    </div>
                    <LuArrowRight style="width:0.9rem;height:0.9rem;color:var(--text-secondary);flex-shrink:0;" />
                  </button>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      <ConnectionsModal open={cfModalOpen} editingConnection={cfModalInitial} onSaved$={loadAll$} />

      <AutomationEditorSlideOver
        open={editorOpen}
        editing={editingRow}
        presetDraft={presetDraft}
        profileTimezone={profileTz}
        workerDeployed={workerDeployed}
        workerUrl={status?.workerUrl || null}
        saving={savingEditor}
        onSave$={handleSaveEditor$}
      />

      <ActivateReviewModal
        open={activateModalOpen}
        automation={activatingRow}
        profileTimezone={profileTz}
        workerDeployed={workerDeployed}
        activating={activatingBusy}
        onConfirm$={confirmActivate$}
      />

      <RunHistorySlideOver
        open={runsOpen}
        automation={runsTarget}
        runs={runsList}
        loading={runsLoading}
        onRefresh$={refreshRuns$}
        onTestRun$={$(() => {
          if (runsTarget.value) testRunRow.value = runsTarget.value;
        })}
      />
    </div>
  );
});

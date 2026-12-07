// src/routes/dashboard/agents/bots/index.tsx
//
// WHAT: App-only Bots workspace (/dashboard/agents/bots/).
// HOW:  Two-column roster + chat workspace matching BOTS-spec (§4-§6):
//       Left rail has search, recent bot avatar tiles, domain/App filters, roster list, and user footer.
//       Right panel resumes newest `agent_id` session, renders date dividers, inline `Updated memory`
//       markers, inline `agent_tasks` approval cards, ephemeral streaming activity line, and scoped `/commands`.
// FLOW: listBots -> selectBot -> openBotSession -> getChatHistory -> sendChatMessage (Tauri stream).
// RULES: Pure Qwik SSG. `useVisibleTask$` tracks `activeProfileId`. `safeInvoke` 1500ms. Module-level cache.

import {
  $,
  component$,
  useComputed$,
  useContext,
  useOnDocument,
  useSignal,
  useStylesScoped$,
  useVisibleTask$,
} from "@builder.io/qwik";
import { type DocumentHead } from "@builder.io/qwik-city";
import {
  LuAlertCircle,
  LuBot,
  LuBrain,
  LuCheck,
  LuChevronDown,
  LuHistory,
  LuLayers,
  LuPlus,
  LuRefreshCw,
  LuSearch,
  LuSettings,
  LuSparkles,
  LuTrash2,
  LuX,
} from "@qwikest/icons/lucide";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { AppContext } from "~/lib/app-context";
import {
  createBot,
  deleteChatSession,
  getChatHistory,
  listAgentCommands,
  listAgentTools,
  listBotSessions,
  listBots,
  listCms,
  openBotSession,
  resolveAgentApproval,
  seedStarterBots,
  sendChatMessage,
  setCliActiveModel,
  startChatSession,
  stopChatSession,
  stopTerminalSession,
  updateBot,
  writeTerminalInput,
} from "~/lib/ipc";
import {
  DEFAULT_CATALOG_TOOLS,
  normalizeCatalogTools,
  type ToolCatalogItem,
} from "~/components/agents/AgentToolsPicker";
import { AgentComposerPopovers } from "~/components/agents/AgentComposerPopovers";
import { AgentTerminalPanel } from "~/components/agents/AgentTerminalPanel";
import { BotAvatar } from "~/components/agents/BotAvatar";
import {
  BotEditorSlideOver,
  type BotEditorSavePayload,
} from "~/components/agents/BotEditorSlideOver";
import { ChatCompose } from "~/components/agents/ChatCompose";
import { CliCompose } from "~/components/agents/CliCompose";
import { MarkdownRenderer } from "~/components/agents/MarkdownRenderer";
import { NewChat, type NewChatMode } from "~/components/agents/NewChat";
import { PtyTabBar, type PtyTab } from "~/components/agents/PtyTabBar";
import { SessionIcon } from "~/components/agents/AgentSessionsSidebar";
import {
  deleteCachedSession,
  detectDefaultAiConnection,
  getCachedActiveBotId,
  getCachedBotActiveSession,
  getCachedBotPtyState,
  getCachedBotSessions,
  getCachedBotsList,
  getCachedCliStatus,
  getCachedCmsList,
  getCachedCommandsList,
  getCachedSessionMessages,
  getCliProviderForSession,
  getDefaultModelForProvider,
  getModelDisplayName,
  getModelReasoningConfig,
  mapBotHistoryMessages,
  setCachedActiveBotId,
  setCachedBotActiveSession,
  setCachedBotPtyState,
  setCachedBotSessions,
  setCachedBotsList,
  setCachedCliStatus,
  setCachedCmsList,
  setCachedSessionMessages,
} from "~/lib/agent-config";
import {
  SLASH_CATEGORIES,
  detectDomainFromCommand,
  DOMAIN_OPTIONS,
  getDomainIcon,
  isDomainAvailable,
} from "~/components/agents/agent-commands";
import type {
  AgentCommand,
  AttachmentPayload,
  BotRow,
  ChatDonePayload,
  ChatErrorPayload,
  ChatSession,
  ChatTokenPayload,
  ChatToolCallPayload,
  CmsRow,
} from "~/lib/types";

interface UiToolCall {
  id: string;
  tool: string;
  args?: any;
  result?: any;
  status: string;
}

interface UiBotMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  toolActions?: UiToolCall[];
  created_at: number;
}

interface BotSessionModeResolution {
  isPtySess: boolean;
  isCliSess: boolean;
  cli: "antigravity" | "codex" | "claude";
  label: string;
  mode: NewChatMode;
  provider: string;
  model: string;
}

function resolveBotSessionMode(
  sess: Partial<ChatSession> | null | undefined,
  botObj?: BotRow | null,
): BotSessionModeResolution {
  const sessId = sess?.id || "";
  const isPtySess =
    Boolean(sessId.startsWith("pty-")) ||
    (sess?.mode === "pty" && Boolean(sessId.startsWith("pty-"))) ||
    Boolean(sess?.provider?.includes("terminal"));
  if (isPtySess) {
    let cli: "antigravity" | "codex" | "claude" = "claude";
    if (sessId.startsWith("pty-codex") || sess?.model?.includes("codex")) cli = "codex";
    else if (sessId.startsWith("pty-agy") || sess?.model?.includes("antigravity")) cli = "antigravity";
    const prov = cli === "antigravity" ? "cli_antigravity" : cli === "codex" ? "cli_codex" : "cli_claude";
    const label = cli === "antigravity" ? "Antigravity" : cli === "codex" ? "Codex" : "Claude Code";
    const mode = `cli_terminal_${cli}` as NewChatMode;
    return {
      isPtySess: true,
      isCliSess: false,
      cli,
      label,
      mode,
      provider: prov,
      model: sess?.model || getDefaultModelForProvider(prov),
    };
  }

  const rawProv = sess?.provider || botObj?.provider || "";
  const rawModel = sess?.model || botObj?.model || "";
  const isCliSess =
    sess?.mode === "cli" ||
    Boolean(rawProv.startsWith("cli")) ||
    Boolean(rawModel.startsWith("cli:"));
  if (isCliSess) {
    let cliProv: "cli_claude" | "cli_antigravity" | "cli_codex" = "cli_claude";
    if (rawProv === "cli_antigravity" || rawModel.includes("antigravity")) {
      cliProv = "cli_antigravity";
    } else if (rawProv === "cli_codex" || rawModel.includes("codex")) {
      cliProv = "cli_codex";
    }
    return {
      isPtySess: false,
      isCliSess: true,
      cli: cliProv === "cli_antigravity" ? "antigravity" : cliProv === "cli_codex" ? "codex" : "claude",
      label: cliProv,
      mode: cliProv,
      provider: cliProv,
      model: (rawModel.startsWith("cli:") ? rawModel : "") || getDefaultModelForProvider(cliProv),
    };
  }

  const fallbackProv =
    (sess?.provider && !sess.provider.startsWith("cli") ? sess.provider : null) ||
    (botObj?.provider && !botObj.provider.startsWith("cli") ? botObj.provider : null) ||
    "openrouter";
  const fallbackModel =
    (sess?.model && !sess.model.startsWith("cli:") ? sess.model : null) ||
    (botObj?.model && !botObj.model.startsWith("cli:") ? botObj.model : null) ||
    getDefaultModelForProvider(fallbackProv);
  return {
    isPtySess: false,
    isCliSess: false,
    cli: "claude",
    label: fallbackProv,
    mode: "chat",
    provider: fallbackProv,
    model: fallbackModel,
  };
}

function prewarmBotsInBackground(list: BotRow[]): void {
  for (const b of (list || []).slice(0, 8)) {
    if (!getCachedBotSessions(b.id)) {
      listBotSessions(b.id)
        .then((sessList) => {
          const rows = sessList || [];
          setCachedBotSessions(b.id, rows);
          if (rows.length > 0 && !getCachedBotActiveSession(b.id)) {
            setCachedBotActiveSession(b.id, rows[0]);
          }
        })
        .catch(() => {});
    }
    const sid = b.last_session_id;
    if (sid && !getCachedSessionMessages(sid)) {
      getChatHistory(sid)
        .then((hist) => {
          setCachedSessionMessages(sid, mapBotHistoryMessages(hist));
        })
        .catch(() => {});
    }
  }
}

const BOT_DOMAIN_IDS = ["all", "inbox", "crm", "shop", "content", "pages", "social", "domains", "system"];

const STYLES = `
  .bots-page-wrap {
    display: flex;
    flex-direction: column;
    flex: 1;
    height: 100%;
    min-height: 0;
    overflow: hidden;
    background: var(--background);
    padding: 0.75rem;
    box-sizing: border-box;
    container-type: inline-size;
    container-name: bots-workspace;
  }
  .bots-shell {
    display: flex;
    flex: 1;
    height: 100%;
    min-height: 0;
    overflow: hidden;
    gap: 0;
    border: 1px solid var(--border);
    border-radius: 0.75rem;
    background: var(--surface-2);
    box-sizing: border-box;
  }
  .bots-rail {
    width: 310px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    overflow: hidden;
    border: none;
    border-right: 1px solid var(--border);
    border-radius: 0;
    background: var(--surface-2);
    box-sizing: border-box;
  }
  .bots-rail-top {
    padding: 0.75rem 0.75rem 0.45rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    background: var(--surface-2);
  }
  .bots-search-row {
    display: flex;
    align-items: center;
    gap: 0.45rem;
  }
  .bots-search-wrap {
    flex: 1;
    min-width: 0;
    position: relative;
    display: flex;
    align-items: center;
  }
  .bots-search-icon {
    position: absolute;
    left: 0.625rem;
    width: 0.8125rem;
    height: 0.8125rem;
    color: var(--text-secondary);
    opacity: 0.6;
    pointer-events: none;
    z-index: 1;
  }
  .bots-search-input {
    width: 100%;
    height: 2rem;
    padding-left: 1.875rem;
    padding-right: 7.5rem;
    font-size: 0.8125rem;
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    color: var(--text-primary);
    outline: none;
    box-sizing: border-box;
    font-family: inherit;
    transition: border-color 0.15s ease;
  }
  .bots-search-input:focus {
    border-color: var(--text-secondary);
  }
  .bots-filter-wrap {
    position: absolute;
    right: 0.25rem;
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    align-items: center;
    gap: 0.15rem;
    z-index: 2;
  }
  .bots-filter-btn {
    height: 1.5rem;
    font-size: 0.6875rem;
    font-weight: 600;
    padding: 0 0.35rem;
    background: transparent;
    color: var(--text-secondary);
    border: none;
    outline: none;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    border-radius: 0.25rem;
    transition: all 0.15s ease;
    white-space: nowrap;
  }
  .bots-filter-btn:hover,
  .bots-filter-btn:focus,
  .bots-filter-btn.is-open {
    color: var(--text-primary);
    background: var(--surface-3);
  }
  .bots-filter-popover {
    position: absolute;
    right: 0;
    top: calc(100% + 4px);
    width: 168px;
    max-height: 260px;
    overflow-y: auto;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.28);
    z-index: 210;
    padding: 0.25rem;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .bots-menu-item {
    width: 100%;
    text-align: left;
    padding: 0.35rem 0.5rem;
    border-radius: 0.375rem;
    font-size: 0.75rem;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.4rem;
    transition: background 0.12s;
    background: transparent;
    color: var(--text-primary);
    font-weight: 500;
  }
  .bots-menu-item:hover {
    background: var(--surface-3);
  }
  .bots-add-btn {
    width: 2rem;
    height: 2rem;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    color: var(--text-primary);
    cursor: pointer;
    box-sizing: border-box;
    transition: border-color 0.15s ease, background 0.15s ease;
  }
  .bots-add-btn:hover {
    border-color: var(--text-secondary);
    background: var(--surface-3);
  }
  .bots-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    height: 2rem;
    box-sizing: border-box;
    padding: 0 0.72rem;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-primary);
    font-size: 0.81rem;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
  }
  .bots-btn-icon {
    width: 2rem;
    padding: 0;
  }
  .bots-btn-primary {
    background: var(--button-primary-bg);
    border-color: var(--button-primary-bg);
    color: var(--button-primary-text);
  }
  .bots-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  .bots-dot {
    position: absolute;
    top: 4px;
    right: 8px;
    width: 8px;
    height: 8px;
    border-radius: 999px;
    background: #F59E0B;
    border: 1.5px solid var(--surface-2);
  }
  .bots-list {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0.45rem;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    background: transparent;
  }
  .bots-item {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    width: 100%;
    text-align: left;
    padding: 0.52rem 0.6rem;
    border-radius: 0.5rem;
    border: 1px solid transparent;
    background: transparent;
    color: var(--text-primary);
    cursor: pointer;
    box-sizing: border-box;
    position: relative;
    transition: background 0.12s ease;
  }
  .bots-item:hover {
    background: transparent;
    border-color: var(--border);
  }
  .bots-item-active {
    background: transparent;
    border-color: var(--text-secondary);
  }
  .bots-item-body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.14rem;
  }
  .bots-item-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.35rem;
  }
  .bots-item-name {
    font-size: 0.85rem;
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .bots-item-time {
    font-size: 0.69rem;
    color: var(--text-secondary);
    flex-shrink: 0;
  }
  .bots-item-preview {
    font-size: 0.75rem;
    color: var(--text-secondary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .bots-user-foot {
    padding: 0.6rem 0.85rem;
    border-top: 1px solid var(--border);
    background: var(--surface-2);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    font-size: 0.72rem;
    color: var(--text-secondary);
    flex-shrink: 0;
  }
  .bots-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
    height: 100%;
    min-height: 0;
    overflow: hidden;
    border: none;
    border-radius: 0;
    background: var(--surface-2);
    box-sizing: border-box;
  }
  .bots-top-zone {
    position: relative;
    flex-shrink: 0;
  }
  .bots-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.65rem 1rem;
    border-bottom: 1px solid var(--border);
    background: var(--surface-2);
    flex-wrap: nowrap;
  }
  .bots-pty-hover-bar {
    position: absolute;
    left: 0;
    right: 0;
    top: 100%;
    height: 30px;
    display: flex;
    align-items: center;
    border-bottom: 1px solid var(--border);
    background: var(--surface-2);
    z-index: 35;
    opacity: 0;
    pointer-events: none;
    transform: translateY(-4px);
    transition: opacity 0.14s ease, transform 0.14s ease;
  }
  .bots-top-zone:hover .bots-pty-hover-bar,
  .bots-top-zone:focus-within .bots-pty-hover-bar {
    opacity: 1;
    pointer-events: auto;
    transform: translateY(0);
  }
  .bots-head-id {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    min-width: 0;
    flex: 1;
  }
  .bots-back-top-btn {
    display: none;
    flex-shrink: 0;
  }
  .bots-head-avatar-btn {
    padding: 0;
    border: none;
    background: transparent;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 11px;
    flex-shrink: 0;
    transition: opacity 0.12s ease, transform 0.12s ease;
  }
  .bots-head-avatar-btn:hover {
    opacity: 0.9;
  }
  .bots-head-avatar-btn:active {
    transform: scale(0.96);
  }
  .bots-head-title {
    font-size: 0.94rem;
    font-weight: 600;
    color: var(--text-primary);
    display: flex;
    align-items: center;
    gap: 0.45rem;
    flex-wrap: wrap;
  }
  .bots-pill {
    font-size: 0.7rem;
    padding: 0.1rem 0.45rem;
    border-radius: 999px;
    border: 1px solid var(--border);
    color: var(--text-secondary);
    background: var(--surface-2);
    font-weight: 500;
  }
  .bots-head-actions {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    position: relative;
    flex-shrink: 0;
  }
  .bots-thread {
    flex: 1;
    overflow-y: auto;
    padding: 1rem 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
    min-height: 0;
  }
  .bots-divider {
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0.35rem 0;
  }
  .bots-divider-label {
    font-size: 0.71rem;
    color: var(--text-secondary);
    background: var(--surface-1);
    border: 1px solid var(--border);
    padding: 0.14rem 0.6rem;
    border-radius: 999px;
  }
  .bots-msg-user {
    align-self: flex-end;
    max-width: 78%;
    padding: 0.65rem 0.9rem;
    border-radius: 14px 14px 4px 14px;
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    font-size: 0.88rem;
    line-height: 1.48;
    white-space: pre-wrap;
    word-break: break-word;
  }
  .bots-msg-asst {
    align-self: flex-start;
    max-width: 86%;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }
  .bots-msg-card {
    padding: 0.75rem 0.95rem;
    border-radius: 14px 14px 14px 4px;
    border: 1px solid var(--border);
    background: var(--surface-1);
    color: var(--text-primary);
    font-size: 0.88rem;
    line-height: 1.52;
  }
  .bots-mem-line {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    align-self: flex-start;
    font-size: 0.74rem;
    color: #A78BFA;
    background: rgba(167, 139, 250, 0.12);
    border: 1px solid rgba(167, 139, 250, 0.32);
    padding: 0.18rem 0.55rem;
    border-radius: 999px;
  }
  .bots-approval-card {
    padding: 0.7rem 0.85rem;
    border-radius: 10px;
    border: 1px solid rgba(245, 158, 11, 0.45);
    background: rgba(245, 158, 11, 0.08);
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .bots-approval-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--text-primary);
  }
  .bots-approval-args {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.73rem;
    color: var(--text-secondary);
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 0.4rem 0.55rem;
    max-height: 110px;
    overflow: auto;
    white-space: pre-wrap;
    word-break: break-all;
  }
  .bots-activity {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.78rem;
    color: var(--text-secondary);
    padding: 0.25rem 0.55rem;
  }
  .bots-composer {
    padding: 0.5rem 0.875rem 0.875rem 0.875rem;
    background: transparent;
    border: none;
    flex-shrink: 0;
    box-sizing: border-box;
    position: relative;
  }
  .bots-input-container {
    position: relative;
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    padding: 0.5rem 0.75rem;
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    transition: border-color 150ms ease, box-shadow 150ms ease;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  }
  .bots-input-container:focus-within {
    border-color: var(--accent);
    box-shadow: 0 0 0 1px var(--accent-subtle, rgba(59, 130, 246, 0.2));
  }
  .bots-empty {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 2rem;
    gap: 0.85rem;
    color: var(--text-secondary);
  }
  .bots-sess-pop {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    width: 280px;
    max-height: 320px;
    overflow-y: auto;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.22);
    padding: 0.25rem;
    z-index: 100;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .bots-sess-row {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.38rem 0.45rem;
    border-radius: 0.375rem;
    cursor: pointer;
    transition: background 0.12s;
    box-sizing: border-box;
  }
  .bots-sess-row:hover {
    background: var(--surface-3);
  }
  .bots-sess-row-active {
    background: var(--surface-3);
    font-weight: 600;
  }
  .bots-sess-del {
    opacity: 0;
    width: 1.45rem;
    height: 1.45rem;
    flex-shrink: 0;
    border-radius: 0.25rem;
    border: none;
    background: transparent;
    color: var(--text-secondary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    padding: 0;
    transition: opacity 0.12s, color 0.12s, background 0.12s;
  }
  .bots-sess-row:hover .bots-sess-del,
  .bots-sess-row:focus-within .bots-sess-del {
    opacity: 1;
  }
  .bots-sess-del:hover {
    color: #ef4444;
    background: rgba(239, 68, 68, 0.12);
  }
  @keyframes bots-spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  .bots-spin {
    animation: bots-spin 0.75s linear infinite;
  }
  @container bots-workspace (max-width: 980px) {
    .bots-rail {
      width: 245px;
    }
    .bots-pill-desktop-only {
      display: none;
    }
  }
  @container bots-workspace (max-width: 760px) {
    .bots-page-wrap {
      padding: 0.5rem;
    }
    .bots-rail {
      width: 100%;
      border-right: none;
    }
    .bots-rail-hidden-mobile {
      display: none;
    }
    .bots-main-hidden-mobile {
      display: none;
    }
    .bots-head {
      padding: 0.55rem 0.75rem;
      gap: 0.5rem;
    }
    .bots-back-top-btn {
      display: inline-flex;
    }
    .bots-head-settings-desktop {
      display: none;
    }
    .bots-pill {
      display: none;
    }
  }
  @media (max-width: 860px) {
    .bots-page-wrap {
      padding: 0.5rem 0.5rem calc(0.75rem + env(safe-area-inset-bottom, 0px)) 0.5rem;
    }
    .bots-rail {
      width: 100%;
      border-right: none;
    }
    .bots-rail-hidden-mobile {
      display: none;
    }
    .bots-main-hidden-mobile {
      display: none;
    }
    .bots-head {
      padding: 0.55rem 0.75rem;
      gap: 0.5rem;
    }
    .bots-back-top-btn {
      display: inline-flex;
    }
    .bots-head-settings-desktop {
      display: none;
    }
    .bots-pill {
      display: none;
    }
  }
`;

function formatDayLabel(unixSec: number): string {
  const d = new Date((unixSec || 0) * 1000);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) return "Today";
  const y = new Date(now.getTime() - 86400000);
  const isYesterday =
    d.getFullYear() === y.getFullYear() &&
    d.getMonth() === y.getMonth() &&
    d.getDate() === y.getDate();
  if (isYesterday) return "Yesterday";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function dayKey(unixSec: number): string {
  const d = new Date((unixSec || 0) * 1000);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatShortTime(unixSec?: number | null): string {
  if (!unixSec) return "";
  const d = new Date(unixSec * 1000);
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function describeToolActivity(toolName: string): string {
  if (toolName === "bot_memory_update") return "Updating memory…";
  if (toolName.includes("inventory")) return "Checking stock…";
  if (toolName.includes("invoice")) return "Preparing invoice…";
  if (toolName.includes("inbox")) return "Reading inbox…";
  if (toolName.includes("crm")) return "Checking CRM…";
  if (toolName.includes("content") || toolName.includes("blog")) return "Working on content…";
  if (toolName.includes("page")) return "Inspecting pages…";
  if (toolName.includes("social")) return "Checking social…";
  return `Running ${toolName}…`;
}

export const BotsPage = component$(() => {
  useStylesScoped$(STYLES);
  const ctx = useContext(AppContext);

  const initialPid = ctx.activeProfileId.value || "default";
  const initBotsList = (getCachedBotsList(initialPid) || []) as BotRow[];
  const cachedBotId = getCachedActiveBotId(initialPid);
  const initSelectedBotId =
    cachedBotId && initBotsList.some((b) => b.id === cachedBotId)
      ? cachedBotId
      : initBotsList[0]?.id || "";
  const initBotObj = initBotsList.find((b) => b.id === initSelectedBotId) || null;
  const initPastSessions = initSelectedBotId
    ? ((getCachedBotSessions(initSelectedBotId) || []) as ChatSession[])
    : [];
  const initActiveSess = initSelectedBotId
    ? ((getCachedBotActiveSession(initSelectedBotId) as ChatSession | null) ||
        initPastSessions[0] ||
        null)
    : null;
  const initMode = resolveBotSessionMode(initActiveSess, initBotObj);
  const initPty = getCachedBotPtyState(initialPid);
  let initTabs = (initPty?.tabs || []) as (PtyTab & { botId?: string })[];
  let initActiveTabId = initPty?.activeTabId || "";
  let initPtySessId = initPty?.sessionId || "";
  if (initMode.isPtySess && initActiveSess?.id) {
    if (!initTabs.some((t) => t.id === initActiveSess.id)) {
      initTabs = [
        ...initTabs,
        {
          id: initActiveSess.id,
          cli: initMode.cli,
          provider: initMode.provider,
          label: initActiveSess.title || initMode.label,
          isExited: false,
          model: initMode.model,
          botId: initBotObj?.id,
        },
      ];
    }
    initActiveTabId = initActiveSess.id;
    initPtySessId = initActiveSess.id;
  }
  const initMsgs =
    !initMode.isPtySess && initActiveSess?.id
      ? ((getCachedSessionMessages(initActiveSess.id) as UiBotMessage[] | undefined) || [])
      : [];

  const bots = useSignal<BotRow[]>(initBotsList);
  const loading = useSignal(initBotsList.length === 0);
  const seeding = useSignal(false);
  const showPaused = useSignal(false);
  const search = useSignal("");
  const domainFilter = useSignal("all");
  const appFilter = useSignal("all");
  const domainDropdownOpen = useSignal(false);
  const appsDropdownOpen = useSignal(false);
  const cmsHubs = useSignal<CmsRow[]>(getCachedCmsList() || []);

  useOnDocument(
    "pointerdown",
    $((ev) => {
      const target = ev.target as Element | null;
      if (
        target?.closest('[data-bot-trigger="true"]') ||
        target?.closest('[data-bot-popover="true"]') ||
        target?.closest('[data-agent-trigger="true"]') ||
        target?.closest('[data-agent-popover="true"]')
      ) {
        return;
      }
      domainDropdownOpen.value = false;
      appsDropdownOpen.value = false;
      sessionsMenuOpen.value = false;
      newChatMenuOpen.value = false;
      modelSwitcherOpen.value = false;
      autoMenuOpen.value = false;
      effortMenuOpen.value = false;
      slashMenuOpen.value = false;
    }),
  );
  useOnDocument(
    "keydown",
    $((ev) => {
      if ((ev as KeyboardEvent).key === "Escape") {
        domainDropdownOpen.value = false;
        appsDropdownOpen.value = false;
        sessionsMenuOpen.value = false;
        newChatMenuOpen.value = false;
        modelSwitcherOpen.value = false;
        autoMenuOpen.value = false;
        effortMenuOpen.value = false;
        slashMenuOpen.value = false;
      }
    }),
  );
  const toolsCatalog = useSignal<ToolCatalogItem[]>(DEFAULT_CATALOG_TOOLS);
  const allCommands = useSignal<AgentCommand[]>(getCachedCommandsList() || []);

  const selectedBotId = useSignal<string>(initSelectedBotId);
  const activeSession = useSignal<ChatSession | null>(initActiveSess);
  const pastSessions = useSignal<ChatSession[]>(initPastSessions);
  const sessionsMenuOpen = useSignal(false);
  const newChatMenuOpen = useSignal(false);
  const isDesktop = useSignal(true);
  const botNewChatMode = useSignal<NewChatMode>(initMode.mode);
  const selectedProvider = useSignal<string>(initMode.provider);
  const selectedModel = useSignal<string>(initMode.model);
  const providerTab = useSignal<string>(initMode.provider);
  const thinkingEnabled = useSignal<boolean>(true);
  const reasoningEffort = useSignal<"low" | "medium" | "high" | "extra" | "max">("medium");
  const autoMode = useSignal<"auto" | "ask" | "off">(
    initBotObj?.approval_mode === "auto" ? "auto" : "ask",
  );
  const modelSwitcherOpen = useSignal(false);
  const autoMenuOpen = useSignal(false);
  const effortMenuOpen = useSignal(false);
  const slashMenuOpen = useSignal(false);
  const slashTab = useSignal<string>(
    initBotObj?.domain && initBotObj.domain !== "all" ? initBotObj.domain.toLowerCase() : "crm",
  );
  const sourceCommandId = useSignal<string | null>(null);
  const attachedFile = useSignal<{ name: string; type: string; previewUrl?: string; dataBase64?: string } | null>(null);
  const textareaRef = useSignal<HTMLTextAreaElement>();
  const ptyTabs = useSignal<(PtyTab & { botId?: string })[]>(initTabs);
  const activePtyTabId = useSignal<string>(initActiveTabId);
  const ptySessionId = useSignal<string>(initPtySessId);
  const messages = useSignal<UiBotMessage[]>(initMsgs);
  const composerText = useSignal("");
  const isStreaming = useSignal(false);
  const streamingText = useSignal("");
  const activeToolActions = useSignal<UiToolCall[]>([]);
  const currentRequestId = useSignal<string | null>(null);
  const errorBanner = useSignal<string | null>(null);
  const resolvedApprovals = useSignal<Record<string, "approved" | "rejected">>({});
  const approvalBusyId = useSignal<string | null>(null);
  const mobileShowChat = useSignal(false);

  const editorOpen = useSignal(false);
  const editingBot = useSignal<BotRow | null>(null);
  const savingEditor = useSignal(false);
  const editorSaveError = useSignal<string | null>(null);

  const selectedBot = useComputed$(
    () => bots.value.find((b) => b.id === selectedBotId.value) || null,
  );

  const loadSessionMessages$ = $(async (sessionId: string) => {
    const cached = getCachedSessionMessages(sessionId) as UiBotMessage[] | undefined;
    if (cached && activeSession.value?.id === sessionId) {
      messages.value = cached;
    }
    try {
      const hist = await getChatHistory(sessionId);
      const mapped = mapBotHistoryMessages(hist) as UiBotMessage[];
      setCachedSessionMessages(sessionId, mapped);
      if (activeSession.value?.id === sessionId) {
        messages.value = mapped;
      }
    } catch {
      /* ignore */
    }
  });

  const activateSession$ = $(async (sess: ChatSession, botObj?: BotRow | null) => {
    const pid = ctx.activeProfileId.value || "default";
    activeSession.value = sess;
    if (botObj?.id) {
      setCachedBotActiveSession(botObj.id, sess);
    }

    if (botObj) {
      const botDom = (botObj.domain || "all").toLowerCase();
      if (botDom !== "all") {
        slashTab.value = botDom;
      }
      autoMode.value = botObj.approval_mode === "auto" ? "auto" : "ask";
    }

    const resolved = resolveBotSessionMode(sess, botObj);
    botNewChatMode.value = resolved.mode;
    selectedProvider.value = resolved.provider;
    providerTab.value = resolved.provider;

    if (resolved.isPtySess) {
      let existingTab = ptyTabs.value.find((t) => t.id === sess.id);
      if (!existingTab) {
        existingTab = {
          id: sess.id,
          cli: resolved.cli,
          provider: resolved.provider,
          label: sess.title || resolved.label,
          isExited: false,
          model: resolved.model,
          botId: botObj?.id,
        };
        ptyTabs.value = [...ptyTabs.value, existingTab];
      }
      activePtyTabId.value = sess.id;
      ptySessionId.value = sess.id;
      selectedModel.value = existingTab.model || resolved.model;
      setCachedBotPtyState(pid, {
        tabs: ptyTabs.value,
        activeTabId: activePtyTabId.value,
        sessionId: ptySessionId.value,
      });
      return;
    }

    selectedModel.value = resolved.model;
    await loadSessionMessages$(sess.id);
  });

  const selectBot$ = $(async (botId: string) => {
    const pid = ctx.activeProfileId.value || "default";
    selectedBotId.value = botId;
    setCachedActiveBotId(pid, botId);
    sessionsMenuOpen.value = false;
    newChatMenuOpen.value = false;
    modelSwitcherOpen.value = false;
    autoMenuOpen.value = false;
    effortMenuOpen.value = false;
    slashMenuOpen.value = false;
    errorBanner.value = null;
    mobileShowChat.value = true;
    streamingText.value = "";
    activeToolActions.value = [];
    isStreaming.value = false;
    currentRequestId.value = null;

    // 0ms optimistic switch BEFORE awaiting any IPC (Telegram-instant swap)
    const botObj = bots.value.find((b) => b.id === botId) || null;
    const cachedSessList = (getCachedBotSessions(botId) || []) as ChatSession[];
    pastSessions.value = cachedSessList;

    let optSess =
      (getCachedBotActiveSession(botId) as ChatSession | null) ||
      cachedSessList[0] ||
      null;
    if (!optSess && botObj?.last_session_id) {
      const optMode = resolveBotSessionMode(null, botObj);
      optSess = {
        id: botObj.last_session_id,
        profile_id: pid,
        agent_id: botId,
        title: `${botObj.name} Chat`,
        provider: optMode.provider,
        model: optMode.model,
        mode: optMode.isCliSess ? "cli" : "hosted",
        total_tokens: 0,
        prompt_tokens: 0,
        completion_tokens: 0,
        reasoning_tokens: 0,
        prompt_cost: 0,
        completion_cost: 0,
        reasoning_cost: 0,
        total_cost: 0,
        message_count: 0,
        tool_call_count: 0,
        is_pinned: false,
        is_saved: false,
        created_at: 0,
        updated_at: 0,
      } as ChatSession;
    }

    if (botObj) {
      const botDom = (botObj.domain || "all").toLowerCase();
      if (botDom !== "all") slashTab.value = botDom;
      autoMode.value = botObj.approval_mode === "auto" ? "auto" : "ask";
    }
    const optResolved = resolveBotSessionMode(optSess, botObj);
    botNewChatMode.value = optResolved.mode;
    selectedProvider.value = optResolved.provider;
    providerTab.value = optResolved.provider;
    selectedModel.value = optResolved.model;

    if (optSess) {
      activeSession.value = optSess;
      if (optResolved.isPtySess) {
        let existingTab = ptyTabs.value.find((t) => t.id === optSess!.id);
        if (!existingTab) {
          existingTab = {
            id: optSess.id,
            cli: optResolved.cli,
            provider: optResolved.provider,
            label: optSess.title || optResolved.label,
            isExited: false,
            model: optResolved.model,
            botId,
          };
          ptyTabs.value = [...ptyTabs.value, existingTab];
        }
        activePtyTabId.value = optSess.id;
        ptySessionId.value = optSess.id;
        messages.value = [];
      } else {
        const cachedMsgs = getCachedSessionMessages(optSess.id) as UiBotMessage[] | undefined;
        messages.value = cachedMsgs ? [...cachedMsgs] : [];
      }
    } else {
      activeSession.value = null;
      messages.value = [];
    }

    try {
      const [sess, sessList] = await Promise.all([
        openBotSession(botId),
        listBotSessions(botId),
      ]);
      const rows = sessList || [];
      setCachedBotSessions(botId, rows);
      setCachedBotActiveSession(botId, sess);
      // Stale-switch guard if user clicked another bot before IPC resolved
      if (selectedBotId.value !== botId) return;
      pastSessions.value = rows;
      await activateSession$(sess, botObj);
    } catch (err: any) {
      if (selectedBotId.value === botId) {
        errorBanner.value = err?.message || String(err);
      }
    }
  });

  const refreshBots$ = $(async () => {
    const pid = ctx.activeProfileId.value || "default";
    if (bots.value.length === 0) {
      loading.value = true;
    }
    try {
      const list = await listBots(showPaused.value);
      bots.value = list || [];
      setCachedBotsList(pid, bots.value);
      prewarmBotsInBackground(bots.value);
      if (bots.value.length > 0) {
        const stillExists = bots.value.some((b) => b.id === selectedBotId.value);
        if (!stillExists) {
          await selectBot$(bots.value[0].id);
        } else if (!activeSession.value && selectedBotId.value) {
          await selectBot$(selectedBotId.value);
        } else if (activeSession.value && selectedBotId.value) {
          const curBot = bots.value.find((b) => b.id === selectedBotId.value) || null;
          setCachedActiveBotId(pid, selectedBotId.value);
          setCachedBotActiveSession(selectedBotId.value, activeSession.value);
          if (!resolveBotSessionMode(activeSession.value, curBot).isPtySess) {
            void loadSessionMessages$(activeSession.value.id);
          }
          if (!getCachedBotSessions(selectedBotId.value)) {
            listBotSessions(selectedBotId.value)
              .then((sessList) => {
                const rows = sessList || [];
                setCachedBotSessions(selectedBotId.value, rows);
                if (selectedBotId.value === curBot?.id) {
                  pastSessions.value = rows;
                }
              })
              .catch(() => {});
          }
        }
      } else {
        selectedBotId.value = "";
        setCachedActiveBotId(pid, null);
        activeSession.value = null;
        messages.value = [];
      }
    } catch (err: any) {
      errorBanner.value = err?.message || String(err) || "Failed to load bots";
    } finally {
      loading.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track, cleanup }) => {
    const pid = track(() => ctx.activeProfileId.value) || "default";
    const cachedList = getCachedBotsList(pid) as BotRow[] | null;
    if (cachedList) {
      bots.value = cachedList;
      loading.value = false;
      const targetId =
        selectedBotId.value && cachedList.some((b) => b.id === selectedBotId.value)
          ? selectedBotId.value
          : cachedList[0]?.id || "";
      if (targetId && targetId !== selectedBotId.value) {
        selectedBotId.value = targetId;
        setCachedActiveBotId(pid, targetId);
      }
      if (targetId && !activeSession.value) {
        const bObj = cachedList.find((b) => b.id === targetId) || null;
        const csList = (getCachedBotSessions(targetId) || []) as ChatSession[];
        const cs =
          (getCachedBotActiveSession(targetId) as ChatSession | null) ||
          csList[0] ||
          null;
        if (csList.length) pastSessions.value = csList;
        if (cs) {
          activeSession.value = cs;
          const r = resolveBotSessionMode(cs, bObj);
          botNewChatMode.value = r.mode;
          selectedProvider.value = r.provider;
          providerTab.value = r.provider;
          selectedModel.value = r.model;
          if (!r.isPtySess) {
            const cm = getCachedSessionMessages(cs.id) as UiBotMessage[] | undefined;
            if (cm) messages.value = cm;
          }
        }
      }
    }

    const checkDesktop = () => {
      if (typeof window !== "undefined") {
        isDesktop.value = window.innerWidth > 860;
      }
    };
    checkDesktop();
    if (typeof window !== "undefined") {
      window.addEventListener("resize", checkDesktop);
      const savedThinking = localStorage.getItem("bk-agent-thinking-enabled");
      if (savedThinking !== null) thinkingEnabled.value = savedThinking !== "false";
      const savedEffort = localStorage.getItem("bk-agent-reasoning-effort") as any;
      if (savedEffort && ["low", "medium", "high", "extra", "max"].includes(savedEffort)) {
        reasoningEffort.value = savedEffort;
      }
    }

    await refreshBots$();

    try {
      const [toolsRes, cmdsRes, cmsRes] = await Promise.all([
        listAgentTools().catch(() => null),
        listAgentCommands().catch(() => []),
        listCms().catch(() => []),
      ]);
      if (toolsRes?.length) {
        toolsCatalog.value = normalizeCatalogTools(toolsRes);
      }
      if (cmdsRes?.length) {
        allCommands.value = cmdsRes;
      }
      if (cmsRes?.length) {
        cmsHubs.value = cmsRes;
        setCachedCmsList(cmsRes);
      }
    } catch {
      /* ignore */
    }

    let unToken: UnlistenFn | null = null;
    let unTool: UnlistenFn | null = null;
    let unDone: UnlistenFn | null = null;
    let unErr: UnlistenFn | null = null;

    unToken = await listen<ChatTokenPayload>("chat-token", (ev) => {
      if (ev.payload.session_id === activeSession.value?.id) {
        streamingText.value += ev.payload.token;
      }
    });

    unTool = await listen<ChatToolCallPayload>("chat-tool-call", (ev) => {
      if (ev.payload.session_id !== activeSession.value?.id) return;
      const p = ev.payload;
      const idx = activeToolActions.value.findIndex((t) => t.id === p.tool_id);
      const nextItem: UiToolCall = {
        id: p.tool_id,
        tool: p.tool_name,
        args: p.args,
        result: p.result,
        status: p.status,
      };
      if (idx >= 0) {
        const copy = [...activeToolActions.value];
        copy[idx] = nextItem;
        activeToolActions.value = copy;
      } else {
        activeToolActions.value = [...activeToolActions.value, nextItem];
      }
    });

    unDone = await listen<ChatDonePayload>("chat-done", (ev) => {
      if (ev.payload.session_id !== activeSession.value?.id) return;
      const sid = ev.payload.session_id;
      const finished: UiBotMessage = {
        id: `msg_${Math.random().toString(36).slice(2, 10)}`,
        role: "assistant",
        content: ev.payload.content || streamingText.value,
        toolActions: activeToolActions.value.length ? [...activeToolActions.value] : undefined,
        created_at: Date.now() / 1000,
      };
      const nextMsgs = [...messages.value, finished];
      messages.value = nextMsgs;
      setCachedSessionMessages(sid, nextMsgs);
      streamingText.value = "";
      activeToolActions.value = [];
      isStreaming.value = false;
      currentRequestId.value = null;
      void refreshBots$();
    });

    unErr = await listen<ChatErrorPayload>("chat-error", (ev) => {
      if (ev.payload.session_id !== activeSession.value?.id) return;
      errorBanner.value = ev.payload.error || "Bot response failed";
      isStreaming.value = false;
      streamingText.value = "";
      activeToolActions.value = [];
      currentRequestId.value = null;
    });

    cleanup(() => {
      if (typeof window !== "undefined") {
        window.removeEventListener("resize", checkDesktop);
      }
      unToken?.();
      unTool?.();
      unDone?.();
      unErr?.();
    });
  });

  const handleSeedStarters$ = $(async () => {
    seeding.value = true;
    errorBanner.value = null;
    try {
      const list = await seedStarterBots();
      const pid = ctx.activeProfileId.value || "default";
      bots.value = list || [];
      setCachedBotsList(pid, bots.value);
      prewarmBotsInBackground(bots.value);
      if (bots.value.length > 0) {
        await selectBot$(bots.value[0].id);
      }
    } catch (err: any) {
      errorBanner.value = err?.message || String(err);
    } finally {
      seeding.value = false;
    }
  });

  const handleNewChatAction$ = $(async (mode: NewChatMode) => {
    const bot = selectedBot.value;
    if (!bot) return;
    newChatMenuOpen.value = false;
    sessionsMenuOpen.value = false;
    modelSwitcherOpen.value = false;
    autoMenuOpen.value = false;
    effortMenuOpen.value = false;
    slashMenuOpen.value = false;
    errorBanner.value = null;
    attachedFile.value = null;

    if (mode.startsWith("cli_terminal")) {
      const cli: "antigravity" | "codex" | "claude" =
        mode === "cli_terminal_antigravity"
          ? "antigravity"
          : mode === "cli_terminal_codex"
          ? "codex"
          : "claude";
      const prov =
        cli === "antigravity"
          ? "cli_antigravity"
          : cli === "codex"
          ? "cli_codex"
          : "cli_claude";
      const lbl =
        cli === "antigravity"
          ? "Antigravity"
          : cli === "codex"
          ? "Codex"
          : "Claude Code";
      const newId = `pty-${cli}-${Date.now()}`;
      const defaultModel = getDefaultModelForProvider(prov);
      const newTab = {
        id: newId,
        cli,
        provider: prov,
        label: `${bot.name} · ${lbl}`,
        isExited: false,
        model: defaultModel,
        botId: bot.id,
      };
      ptyTabs.value = [...ptyTabs.value, newTab];
      activePtyTabId.value = newId;
      ptySessionId.value = newId;
      botNewChatMode.value = mode;
      selectedProvider.value = prov;
      selectedModel.value = defaultModel;
      providerTab.value = prov;

      const now = Math.floor(Date.now() / 1000);
      const ptySess: ChatSession = {
        id: newId,
        profile_id: ctx.activeProfileId.value || "",
        agent_id: bot.id,
        title: `${bot.name} · ${lbl}`,
        model: defaultModel,
        provider: prov,
        mode: "pty",
        total_tokens: 0,
        prompt_tokens: 0,
        completion_tokens: 0,
        reasoning_tokens: 0,
        prompt_cost: 0,
        completion_cost: 0,
        reasoning_cost: 0,
        total_cost: 0,
        message_count: 0,
        tool_call_count: 0,
        is_pinned: false,
        is_saved: false,
        created_at: now,
        updated_at: now,
      };
      activeSession.value = ptySess;
      pastSessions.value = [ptySess, ...pastSessions.value.filter((s) => s.id !== newId)];
      const pid = ctx.activeProfileId.value || "default";
      setCachedBotActiveSession(bot.id, ptySess);
      setCachedBotSessions(bot.id, pastSessions.value);
      setCachedBotPtyState(pid, {
        tabs: ptyTabs.value,
        activeTabId: activePtyTabId.value,
        sessionId: ptySessionId.value,
      });
      return;
    }

    try {
      const isCliMode = mode.startsWith("cli_");
      let effProv = isCliMode
        ? mode
        : (bot.provider && !bot.provider.startsWith("cli") ? bot.provider : selectedProvider.value);
      let effModel = isCliMode
        ? getCachedCliStatus()?.[mode]?.model_id || `cli:${mode.replace("cli_", "")}`
        : (bot.model && !bot.model.startsWith("cli:") ? bot.model : selectedModel.value);

      if (!isCliMode && (effProv.startsWith("cli") || effModel.startsWith("cli:"))) {
        try {
          const conns: any = await invoke("list_connections");
          if (Array.isArray(conns) && conns.length > 0) {
            const def = detectDefaultAiConnection(conns);
            effProv = def.provider;
            effModel = def.model;
          } else {
            effProv = "openrouter";
            effModel = getDefaultModelForProvider("openrouter");
          }
        } catch {
          effProv = "openrouter";
          effModel = getDefaultModelForProvider("openrouter");
        }
      }

      botNewChatMode.value = isCliMode ? mode : "chat";
      selectedProvider.value = effProv;
      selectedModel.value = effModel;
      providerTab.value = effProv;

      const sess = await startChatSession(
        `${bot.name} Chat`,
        undefined,
        undefined,
        effModel,
        effProv,
        bot.domain && bot.domain !== "all" ? bot.domain : undefined,
        isCliMode ? "cli" : "hosted",
        bot.id,
      );
      activeSession.value = sess;
      messages.value = [];
      setCachedSessionMessages(sess.id, []);
      pastSessions.value = [sess, ...pastSessions.value.filter((s) => s.id !== sess.id)];
      setCachedBotActiveSession(bot.id, sess);
      setCachedBotSessions(bot.id, pastSessions.value);
      setTimeout(() => textareaRef.value?.focus(), 50);
    } catch (err: any) {
      errorBanner.value = err?.message || String(err);
    }
  });

  const handleDeleteSession$ = $(async (sessionId: string) => {
    const bot = selectedBot.value;
    if (!bot) return;
    errorBanner.value = null;
    try {
      if (sessionId.startsWith("pty-")) {
        stopTerminalSession(sessionId).catch(() => {});
        ptyTabs.value = ptyTabs.value.filter((t) => t.id !== sessionId);
        if (activePtyTabId.value === sessionId) {
          activePtyTabId.value = "";
          ptySessionId.value = "";
        }
      }
      await deleteChatSession(sessionId);
      deleteCachedSession(sessionId);
      const remaining = pastSessions.value.filter((s) => s.id !== sessionId);
      pastSessions.value = remaining;
      setCachedBotSessions(bot.id, remaining);
      setCachedBotPtyState(ctx.activeProfileId.value || "default", {
        tabs: ptyTabs.value,
        activeTabId: activePtyTabId.value,
        sessionId: ptySessionId.value,
      });
      if (activeSession.value?.id === sessionId) {
        if (remaining.length > 0) {
          await activateSession$(remaining[0], bot);
        } else {
          const fresh = await openBotSession(bot.id);
          pastSessions.value = [fresh];
          await activateSession$(fresh, bot);
        }
      }
      void refreshBots$();
    } catch (err: any) {
      errorBanner.value = err?.message || String(err) || "Failed to delete session";
    }
  });

  const handleSelectModel$ = $((providerId: string, modelId: string) => {
    let finalProvider = providerId;
    const isPtyMode = botNewChatMode.value.startsWith("cli_terminal");
    const activeTab =
      isPtyMode && activePtyTabId.value
        ? ptyTabs.value.find((t) => t.id === activePtyTabId.value)
        : null;
    const curCli = getCliProviderForSession({
      selectedProvider: selectedProvider.value,
      selectedModel: selectedModel.value,
      newChatMode: botNewChatMode.value,
      activePtyTabProvider: activeTab?.provider,
    });
    if (curCli) {
      finalProvider = curCli;
    }
    selectedProvider.value = finalProvider;
    selectedModel.value = modelId;
    providerTab.value = finalProvider;
    if (isPtyMode && activePtyTabId.value) {
      ptyTabs.value = ptyTabs.value.map((t) =>
        t.id === activePtyTabId.value ? { ...t, model: modelId } : t,
      );
    } else if (finalProvider.startsWith("cli")) {
      botNewChatMode.value = finalProvider as NewChatMode;
    } else {
      botNewChatMode.value = "chat";
    }
    modelSwitcherOpen.value = false;
    if (finalProvider.startsWith("cli") || modelId.startsWith("cli:")) {
      const curCache = getCachedCliStatus() || {};
      curCache[finalProvider] = {
        ...(curCache[finalProvider] || {
          active_effort: reasoningEffort.value,
          thinking_enabled: thinkingEnabled.value,
          source_path: "",
        }),
        provider: finalProvider,
        model_id: modelId,
        active_model: getModelDisplayName(modelId),
      };
      setCachedCliStatus(curCache);
      setCliActiveModel(
        finalProvider,
        modelId,
        thinkingEnabled.value ? reasoningEffort.value : "off",
      ).catch(() => {});
    }
    const rc = getModelReasoningConfig(modelId, finalProvider);
    if (rc.supportsReasoning && !rc.supportedTiers.includes(reasoningEffort.value)) {
      reasoningEffort.value = rc.defaultTier;
    }
  });

  const handleSelectAutoMode$ = $((mode: "auto" | "ask" | "off") => {
    autoMode.value = mode;
    autoMenuOpen.value = false;
  });

  const handleSelectEffort$ = $((effort: "low" | "medium" | "high" | "extra" | "max") => {
    reasoningEffort.value = effort;
    localStorage.setItem("bk-agent-reasoning-effort", effort);
    if (selectedProvider.value.startsWith("cli") || selectedModel.value.startsWith("cli:")) {
      setCliActiveModel(selectedProvider.value, selectedModel.value, effort).catch(() => {});
    }
    effortMenuOpen.value = false;
  });

  const handleFileChange$ = $((e: Event) => {
    const input = e.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      const previewUrl = file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined;
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = typeof reader.result === "string" ? reader.result : "";
        attachedFile.value = {
          name: file.name,
          type: file.type || "image/png",
          previewUrl,
          dataBase64: base64,
        };
      };
      reader.readAsDataURL(file);
    }
    input.value = "";
  });

  const handleSaveBot$ = $(async (payload: BotEditorSavePayload) => {
    savingEditor.value = true;
    editorSaveError.value = null;
    errorBanner.value = null;
    try {
      let saved: BotRow;
      if (payload.id) {
        saved = await updateBot({
          id: payload.id,
          name: payload.name,
          slug: payload.slug,
          description: payload.description || null,
          role: payload.role || null,
          domain: payload.domain,
          provider: payload.provider,
          model: payload.model,
          systemPrompt: payload.systemPrompt,
          allowedTools: JSON.stringify(payload.allowedTools),
          approvalMode: payload.approvalMode,
          cmsId: payload.cmsId,
          cmsSlug: payload.cmsSlug,
          clearCms: !payload.cmsSlug && !payload.cmsId,
          imageUrl: payload.imageUrl,
          clearImage: !payload.imageUrl,
          memory: payload.memory,
          clearMemory: !payload.memory.trim(),
          isActive: payload.isActive,
          triggerType: payload.triggerType,
          scheduleCron: payload.scheduleCron,
          scheduleTz: payload.scheduleTz,
          userPrompt: payload.userPrompt,
          isPublished: payload.isPublished,
        });
      } else {
        saved = await createBot({
          name: payload.name,
          slug: payload.slug,
          description: payload.description || null,
          role: payload.role || null,
          domain: payload.domain,
          provider: payload.provider,
          model: payload.model,
          systemPrompt: payload.systemPrompt,
          allowedTools: JSON.stringify(payload.allowedTools),
          approvalMode: payload.approvalMode,
          cmsId: payload.cmsId,
          cmsSlug: payload.cmsSlug,
          imageUrl: payload.imageUrl,
          memory: payload.memory || null,
          isActive: payload.isActive,
          triggerType: payload.triggerType,
          scheduleCron: payload.scheduleCron,
          scheduleTz: payload.scheduleTz,
          userPrompt: payload.userPrompt,
          isPublished: payload.isPublished,
        });
      }
      const pid = ctx.activeProfileId.value || "default";
      const without = bots.value.filter((b) => b.id !== saved.id);
      const nextList = [saved, ...without];
      bots.value = nextList;
      setCachedBotsList(pid, nextList);
      editorOpen.value = false;
      if (saved?.id) {
        await selectBot$(saved.id);
      }
      void refreshBots$();
    } catch (err: any) {
      const msg =
        typeof err === "string"
          ? err
          : err?.message || err?.toString?.() || "Failed to save bot";
      editorSaveError.value = msg;
      errorBanner.value = msg;
    } finally {
      savingEditor.value = false;
    }
  });

  const handleSend$ = $(async () => {
    const bot = selectedBot.value;
    let text = composerText.value.trim();
    if (!bot || (!text && !attachedFile.value) || isStreaming.value) return;

    if (botNewChatMode.value.startsWith("cli_terminal") && ptySessionId.value) {
      const sendText = text ? text + "\n" : "";
      if (sendText) {
        writeTerminalInput(ptySessionId.value, sendText).catch(() => {});
      }
      composerText.value = "";
      if (textareaRef.value) {
        textareaRef.value.value = "";
        textareaRef.value.style.height = "auto";
        textareaRef.value.blur();
      }
      slashMenuOpen.value = false;
      attachedFile.value = null;
      setTimeout(() => {
        const activePane = document.querySelector(".pty-tab-content-active");
        const termInput = (activePane?.querySelector(".xterm-helper-textarea") ||
          document.querySelector(".xterm-helper-textarea")) as HTMLTextAreaElement | null;
        termInput?.focus();
      }, 30);
      return;
    }

    if (attachedFile.value) {
      text = text
        ? `[Attached: ${attachedFile.value.name}]\n${text}`
        : `[Attached: ${attachedFile.value.name}] Process and extract data from this attached file.`;
    }

    errorBanner.value = null;
    let sess = activeSession.value;
    if (!sess) {
      const isCliMode =
        botNewChatMode.value.startsWith("cli_") && !botNewChatMode.value.startsWith("cli_terminal");
      sess = isCliMode
        ? await startChatSession(
            `${bot.name} Chat`,
            undefined,
            undefined,
            selectedModel.value,
            selectedProvider.value,
            bot.domain && bot.domain !== "all" ? bot.domain : undefined,
            "cli",
            bot.id,
          )
        : await openBotSession(bot.id);
      activeSession.value = sess;
      if (!pastSessions.value.some((s) => s.id === sess!.id)) {
        pastSessions.value = [sess, ...pastSessions.value];
      }
    }

    let attachmentPayload: AttachmentPayload | undefined;
    if (attachedFile.value?.dataBase64) {
      attachmentPayload = {
        name: attachedFile.value.name,
        mimeType: attachedFile.value.type,
        dataBase64: attachedFile.value.dataBase64,
      };
    }

    const userMsg: UiBotMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      content: text,
      created_at: Date.now() / 1000,
    };
    const nextMsgs = [...messages.value, userMsg];
    messages.value = nextMsgs;
    setCachedSessionMessages(sess.id, nextMsgs);
    composerText.value = "";
    if (textareaRef.value) textareaRef.value.style.height = "auto";
    attachedFile.value = null;
    slashMenuOpen.value = false;
    modelSwitcherOpen.value = false;
    autoMenuOpen.value = false;
    effortMenuOpen.value = false;
    isStreaming.value = true;
    streamingText.value = "";
    activeToolActions.value = [];

    const reqId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    currentRequestId.value = reqId;
    const cmdIdToSend = sourceCommandId.value || undefined;
    sourceCommandId.value = null;

    try {
      await sendChatMessage(
        sess.id,
        text,
        reqId,
        selectedProvider.value || bot.provider || "openrouter",
        selectedModel.value || bot.model || "google/gemini-2.5-flash",
        bot.domain || "all",
        attachmentPayload,
        thinkingEnabled.value ? reasoningEffort.value : "off",
        cmdIdToSend,
      );
    } catch (err: any) {
      errorBanner.value = err?.message || String(err);
      isStreaming.value = false;
      currentRequestId.value = null;
    }
  });

  const handleStop$ = $(async () => {
    if (!currentRequestId.value) return;
    try {
      await stopChatSession(currentRequestId.value);
    } finally {
      isStreaming.value = false;
      currentRequestId.value = null;
    }
  });

  const handleResolveInlineApproval$ = $(async (taskId: string, approve: boolean) => {
    approvalBusyId.value = taskId;
    try {
      await resolveAgentApproval(taskId, approve);
      resolvedApprovals.value = {
        ...resolvedApprovals.value,
        [taskId]: approve ? "approved" : "rejected",
      };
      await refreshBots$();
    } catch (err: any) {
      errorBanner.value = err?.message || String(err);
    } finally {
      approvalBusyId.value = null;
    }
  });

  const filteredBots = useComputed$(() => {
    const q = search.value.trim().toLowerCase();
    const df = domainFilter.value;
    const af = appFilter.value;
    return bots.value.filter((b) => {
      const domOk = df === "all" || (b.domain || "all").toLowerCase() === df;
      const appOk = af === "all" || (b.cms_slug || "") === af;
      const searchOk =
        !q ||
        b.name.toLowerCase().includes(q) ||
        (b.slug || "").toLowerCase().includes(q) ||
        (b.role || "").toLowerCase().includes(q);
      return domOk && appOk && searchOk;
    });
  });

  const activeProfileTitle =
    ctx.profiles.value.find((p) => p.id === ctx.activeProfileId.value)?.title || "Active Profile";

  const visiblePtyTabsSignal = useComputed$(() =>
    ptyTabs.value.filter((t) => !t.botId || t.botId === selectedBot.value?.id),
  );
  const visiblePtyTabs = visiblePtyTabsSignal.value;
  const isPty = botNewChatMode.value.startsWith("cli_terminal");
  const activePtyTab =
    isPty && activePtyTabId.value
      ? visiblePtyTabs.find((t) => t.id === activePtyTabId.value) || null
      : null;
  const currentCliProvider = getCliProviderForSession({
    selectedProvider: selectedProvider.value,
    selectedModel: selectedModel.value,
    newChatMode: botNewChatMode.value,
    activePtyTabProvider: activePtyTab?.provider,
  });
  const isCliOrPty = Boolean(currentCliProvider);
  const isCli = isCliOrPty && !isPty;
  const runningTool = activeToolActions.value.find((t) => t.status === "executing");

  const visibleDomainOptions = DOMAIN_OPTIONS.filter((d) => BOT_DOMAIN_IDS.includes(d.id));
  const currentDomainOpt =
    visibleDomainOptions.find((d) => d.id === domainFilter.value) || visibleDomainOptions[0];
  const CurrentDomainIcon = getDomainIcon(currentDomainOpt.id);
  const domainBtnLabel =
    domainFilter.value === "all" ? "Domain" : currentDomainOpt.shortName;

  const builtInAppOptions = [
    { id: "all", label: "All Apps" },
    { id: "shop", label: "Shop" },
    { id: "crm", label: "CRM" },
    { id: "inbox", label: "Inbox" },
    { id: "social", label: "Social" },
    { id: "blog", label: "Blog" },
    ...cmsHubs.value
      .filter((h) => !["shop", "crm", "inbox", "social", "blog"].includes(h.slug))
      .map((h) => ({ id: h.slug, label: h.title || h.slug })),
  ];
  const currentAppOpt =
    builtInAppOptions.find((a) => a.id === appFilter.value) || builtInAppOptions[0];
  const appBtnLabel = appFilter.value === "all" ? "Apps" : currentAppOpt.label;

  return (
    <div class="page-full bots-page-wrap">
      <div class="bots-shell">
        {/* Left Rail */}
        <aside class={`bots-rail ${mobileShowChat.value ? "bots-rail-hidden-mobile" : ""}`}>
          <div class="bots-rail-top">
            <div class="bots-search-row">
              <div class="bots-search-wrap">
                <LuSearch class="bots-search-icon" />
                <input
                  type="text"
                  class="bots-search-input"
                  value={search.value}
                  placeholder="Search bots…"
                  onInput$={(_, el) => {
                    search.value = el.value;
                  }}
                />
                <div class="bots-filter-wrap">
                  {/* 1. Domain Filter Pill inside Search Bar */}
                  <div style="position:relative;">
                    <button
                      type="button"
                      data-bot-trigger="true"
                      class={`bots-filter-btn ${domainDropdownOpen.value ? "is-open" : ""}`}
                      title={`Filter bots by domain (Current: ${currentDomainOpt.name})`}
                      onClick$={(e) => {
                        e.stopPropagation();
                        domainDropdownOpen.value = !domainDropdownOpen.value;
                        appsDropdownOpen.value = false;
                      }}
                    >
                      <CurrentDomainIcon style="width:0.6875rem;height:0.6875rem;color:var(--text-secondary);flex-shrink:0;" />
                      <span>{domainBtnLabel}</span>
                    </button>
                    {domainDropdownOpen.value && (
                      <div data-bot-popover="true" class="bots-filter-popover">
                        {visibleDomainOptions.map((d) => {
                          const isSelected = d.id === domainFilter.value;
                          const Icon = getDomainIcon(d.id);
                          return (
                            <button
                              key={d.id}
                              type="button"
                              class="bots-menu-item"
                              style={
                                isSelected
                                  ? "background:rgba(99,102,241,0.1);color:var(--accent,#6366f1);font-weight:600;"
                                  : undefined
                              }
                              onClick$={() => {
                                domainFilter.value = d.id;
                                domainDropdownOpen.value = false;
                              }}
                            >
                              <div style="display:flex;align-items:center;gap:0.4rem;min-width:0;overflow:hidden;">
                                <Icon style="width:0.75rem;height:0.75rem;color:var(--text-secondary);flex-shrink:0;" />
                                <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                                  {d.name}
                                </span>
                              </div>
                              {isSelected && (
                                <LuCheck style="width:0.75rem;height:0.75rem;color:var(--accent,#6366f1);flex-shrink:0;" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 2. Apps Filter Pill inside Search Bar */}
                  <div style="position:relative;">
                    <button
                      type="button"
                      data-bot-trigger="true"
                      class={`bots-filter-btn ${appsDropdownOpen.value ? "is-open" : ""}`}
                      title={`Filter bots by App (Current: ${currentAppOpt.label})`}
                      onClick$={(e) => {
                        e.stopPropagation();
                        appsDropdownOpen.value = !appsDropdownOpen.value;
                        domainDropdownOpen.value = false;
                      }}
                    >
                      <LuLayers style="width:0.6875rem;height:0.6875rem;color:var(--text-secondary);flex-shrink:0;" />
                      <span>{appBtnLabel}</span>
                    </button>
                    {appsDropdownOpen.value && (
                      <div data-bot-popover="true" class="bots-filter-popover">
                        {builtInAppOptions.map((opt) => {
                          const isSelected = opt.id === appFilter.value;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              class="bots-menu-item"
                              style={
                                isSelected
                                  ? "background:rgba(99,102,241,0.1);color:var(--accent,#6366f1);font-weight:600;"
                                  : undefined
                              }
                              onClick$={() => {
                                appFilter.value = opt.id;
                                appsDropdownOpen.value = false;
                              }}
                            >
                              <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                                {opt.label}
                              </span>
                              {isSelected && (
                                <LuCheck style="width:0.75rem;height:0.75rem;color:var(--accent,#6366f1);flex-shrink:0;" />
                              )}
                            </button>
                          );
                        })}
                        <div style="height:1px;background:var(--border);margin:0.2rem 0;" />
                        <button
                          type="button"
                          class="bots-menu-item"
                          onClick$={() => {
                            showPaused.value = !showPaused.value;
                            appsDropdownOpen.value = false;
                            void refreshBots$();
                          }}
                        >
                          <span>Show paused bots</span>
                          {showPaused.value && (
                            <LuCheck style="width:0.75rem;height:0.75rem;color:var(--accent,#6366f1);flex-shrink:0;" />
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                class="bots-add-btn"
                title="New Bot"
                onClick$={() => {
                  editingBot.value = null;
                  editorOpen.value = true;
                }}
              >
                <LuPlus style="width:0.9rem;height:0.9rem;" />
              </button>
            </div>
          </div>

        <div class="bots-list">
          {loading.value && bots.value.length === 0 ? (
            <div style="padding:1rem;font-size:0.8rem;color:var(--text-secondary);text-align:center;">
              Loading bots...
            </div>
          ) : filteredBots.value.length === 0 ? (
            <div style="padding:1rem;font-size:0.78rem;color:var(--text-secondary);text-align:center;">
              No matching bots.
            </div>
          ) : (
            filteredBots.value.map((b) => (
              <button
                key={b.id}
                type="button"
                class={`bots-item ${selectedBotId.value === b.id ? "bots-item-active" : ""}`}
                onClick$={() => selectBot$(b.id)}
              >
                <BotAvatar botId={b.id} name={b.name} imageUrl={b.image_url} size={38} rounded={12} />
                {b.pending_approvals > 0 && (
                  <span class="bots-dot" style="top:8px;left:36px;right:auto;" />
                )}
                <div class="bots-item-body">
                  <div class="bots-item-top">
                    <span class="bots-item-name">
                      {b.name}
                      {b.slug && (
                        <span style="font-weight:400;color:var(--text-secondary);font-size:0.73rem;margin-left:0.3rem;">
                          @{b.slug}
                        </span>
                      )}
                    </span>
                    <span class="bots-item-time">
                      {formatShortTime(b.last_session_at || b.updated_at)}
                    </span>
                  </div>
                  <div class="bots-item-preview">
                    {b.last_message_preview || b.role || b.description || "Start chatting"}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>

        <div class="bots-user-foot">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
            {activeProfileTitle} · App-only Bots
          </span>
          <span>{bots.value.length} active</span>
        </div>
      </aside>

      {/* Right Chat Workspace */}
      <section
        class={`bots-main ${!mobileShowChat.value ? "bots-main-hidden-mobile" : ""}`}
        data-bot-chat-active={mobileShowChat.value ? "true" : undefined}
      >
        {!selectedBot.value ? (
          <div class="bots-empty">
            <LuBot style="width:2.4rem;height:2.4rem;color:var(--text-secondary);" />
            <div style="font-size:1.05rem;font-weight:600;color:var(--text-primary);">
              Chat with specialized bots that already know your business
            </div>
            <div style="max-width:440px;font-size:0.84rem;line-height:1.5;">
              Bots stay local in your desktop app, remember preferences cleanly, and queue send/publish actions for your approval.
            </div>
            <div style="display:flex;gap:0.6rem;flex-wrap:wrap;justify-content:center;margin-top:0.25rem;">
              <button
                type="button"
                class="bots-btn bots-btn-primary"
                disabled={seeding.value}
                onClick$={handleSeedStarters$}
              >
                {seeding.value ? (
                  <LuRefreshCw class="bots-spin" style="width:0.85rem;height:0.85rem;" />
                ) : (
                  <LuSparkles style="width:0.85rem;height:0.85rem;" />
                )}
                {seeding.value ? "Adding Starter Bots..." : "Add 5 Starter Bots"}
              </button>
              <button
                type="button"
                class="bots-btn"
                onClick$={() => {
                  editingBot.value = null;
                  editorOpen.value = true;
                }}
              >
                <LuPlus style="width:0.85rem;height:0.85rem;" /> Create Custom Bot
              </button>
            </div>
            {errorBanner.value && (
              <div style="margin-top:0.5rem;display:flex;align-items:center;gap:0.45rem;color:#EF4444;font-size:0.8rem;padding:0.5rem 0.75rem;border-radius:8px;border:1px solid rgba(239,68,68,0.35);background:rgba(239,68,68,0.08);max-width:520px;text-align:left;">
                <LuAlertCircle style="width:0.9rem;height:0.9rem;flex-shrink:0;" />
                <span>{errorBanner.value}</span>
              </div>
            )}
          </div>
        ) : (
          <>
            <div class="bots-top-zone">
            <header class="bots-head">
              <div class="bots-head-id">
                <button
                  type="button"
                  class="bots-btn bots-btn-icon bots-back-top-btn"
                  title="Back to Bots"
                  onClick$={() => {
                    mobileShowChat.value = false;
                  }}
                >
                  <LuChevronDown style="width:0.9rem;height:0.9rem;transform:rotate(90deg);" />
                </button>
                <button
                  type="button"
                  class="bots-head-avatar-btn"
                  title="Bot Settings, Tools & Memory"
                  onClick$={() => {
                    editingBot.value = selectedBot.value;
                    editorOpen.value = true;
                  }}
                >
                  <BotAvatar
                    botId={selectedBot.value.id}
                    name={selectedBot.value.name}
                    imageUrl={selectedBot.value.image_url}
                    size={36}
                    rounded={11}
                  />
                </button>
                <div style="min-width:0;">
                  <div class="bots-head-title">
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                      {selectedBot.value.name}
                    </span>
                    {selectedBot.value.slug && (
                      <span class="bots-pill bots-pill-desktop-only">@{selectedBot.value.slug}</span>
                    )}
                    <span class="bots-pill">{selectedBot.value.domain || "all"}</span>
                    {selectedBot.value.cms_slug && (
                      <span class="bots-pill bots-pill-desktop-only">
                        App: {selectedBot.value.cms_slug}
                      </span>
                    )}
                    {selectedBot.value.trigger_type === "cron" && selectedBot.value.schedule_cron && (
                      <span
                        class="bots-pill bots-pill-desktop-only"
                        title={
                          Number(selectedBot.value.is_published) === 1
                            ? `Cloud Routine (${selectedBot.value.schedule_cron})`
                            : `Local Background Routine (${selectedBot.value.schedule_cron})`
                        }
                      >
                        {Number(selectedBot.value.is_published) === 1
                          ? "Cloud"
                          : "Runs only while the app is open"} ·{" "}
                        {selectedBot.value.schedule_cron}
                      </span>
                    )}
                  </div>
                  <div style="font-size:0.74rem;color:var(--text-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                    {selectedBot.value.role || "Business Bot"} · Spend $
                    {(selectedBot.value.total_cost || 0).toFixed(4)}
                  </div>
                </div>
              </div>

              <div class="bots-head-actions">
                <button
                  type="button"
                  class="bots-btn bots-btn-icon"
                  data-bot-trigger="true"
                  title={`Past Sessions (${pastSessions.value.length || 1})`}
                  onClick$={() => {
                    sessionsMenuOpen.value = !sessionsMenuOpen.value;
                    newChatMenuOpen.value = false;
                  }}
                >
                  <LuHistory style="width:0.88rem;height:0.88rem;" />
                </button>
                <button
                  type="button"
                  class="bots-btn bots-btn-icon bots-head-settings-desktop"
                  title="Bot Settings, Tools & Memory"
                  onClick$={() => {
                    editingBot.value = selectedBot.value;
                    editorOpen.value = true;
                  }}
                >
                  <LuSettings style="width:0.88rem;height:0.88rem;" />
                </button>
                <NewChat
                  currentMode={botNewChatMode}
                  isOpen={newChatMenuOpen}
                  isDesktop={isDesktop}
                  onNewChat$={handleNewChatAction$}
                />

                {sessionsMenuOpen.value && (
                  <div class="bots-sess-pop" data-bot-popover="true">
                    <div style="padding:0.35rem 0.5rem;font-size:0.7rem;font-weight:600;color:var(--text-secondary);text-transform:uppercase;letter-spacing:0.04em;">
                      Sessions ({pastSessions.value.length})
                    </div>
                    {pastSessions.value.length === 0 ? (
                      <div style="padding:0.75rem;text-align:center;font-size:0.75rem;color:var(--text-secondary);">
                        No saved sessions yet
                      </div>
                    ) : (
                      pastSessions.value.map((s) => {
                        const isSelectedSess = s.id === activeSession.value?.id;
                        return (
                          <div
                            key={s.id}
                            class={`bots-sess-row ${isSelectedSess ? "bots-sess-row-active" : ""}`}
                            onClick$={async () => {
                              sessionsMenuOpen.value = false;
                              await activateSession$(s, selectedBot.value);
                            }}
                          >
                            <SessionIcon session={s} isMobileOrTablet={!isDesktop.value} />
                            <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:0.79rem;color:var(--text-primary);">
                              {s.title || "Conversation"}
                            </span>
                            <span style="font-size:0.68rem;color:var(--text-secondary);flex-shrink:0;">
                              {s.message_count || 0}
                            </span>
                            <button
                              type="button"
                              class="bots-sess-del"
                              title="Delete session"
                              onClick$={(e) => {
                                e.stopPropagation();
                                void handleDeleteSession$(s.id);
                              }}
                            >
                              <LuTrash2 style="width:0.78rem;height:0.78rem;" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </header>

            {isPty && visiblePtyTabs.length > 0 && (
              <div class="bots-pty-hover-bar">
                <PtyTabBar
                  tabs={visiblePtyTabsSignal}
                  activeTabId={activePtyTabId}
                  onSelectTab$={$((id: string) => {
                    const tab = visiblePtyTabs.find((t) => t.id === id);
                    if (!tab) return;
                    activePtyTabId.value = id;
                    ptySessionId.value = id;
                    const matchSess = pastSessions.value.find((s) => s.id === id);
                    if (matchSess) {
                      activeSession.value = matchSess;
                      if (selectedBot.value?.id) {
                        setCachedBotActiveSession(selectedBot.value.id, matchSess);
                      }
                    }
                    const mode = `cli_terminal_${tab.cli === "antigravity" ? "antigravity" : tab.cli}` as NewChatMode;
                    botNewChatMode.value = mode;
                    selectedProvider.value = tab.provider;
                    selectedModel.value = tab.model || getDefaultModelForProvider(tab.provider);
                    providerTab.value = tab.provider;
                    setCachedBotPtyState(ctx.activeProfileId.value || "default", {
                      tabs: ptyTabs.value,
                      activeTabId: activePtyTabId.value,
                      sessionId: ptySessionId.value,
                    });
                  })}
                  onCloseTab$={$((id: string) => {
                    stopTerminalSession(id).catch(() => {});
                    const remaining = ptyTabs.value.filter((t) => t.id !== id);
                    ptyTabs.value = remaining;
                    const remForBot = remaining.filter(
                      (t) => !t.botId || t.botId === selectedBot.value?.id,
                    );
                    if (remForBot.length > 0) {
                      const next = remForBot[remForBot.length - 1];
                      activePtyTabId.value = next.id;
                      ptySessionId.value = next.id;
                      const matchSess = pastSessions.value.find((s) => s.id === next.id);
                      if (matchSess) activeSession.value = matchSess;
                      botNewChatMode.value = `cli_terminal_${next.cli === "antigravity" ? "antigravity" : next.cli}` as NewChatMode;
                      selectedProvider.value = next.provider;
                      selectedModel.value = next.model || getDefaultModelForProvider(next.provider);
                      providerTab.value = next.provider;
                    } else {
                      activePtyTabId.value = "";
                      ptySessionId.value = "";
                      botNewChatMode.value = "chat";
                    }
                    setCachedBotPtyState(ctx.activeProfileId.value || "default", {
                      tabs: ptyTabs.value,
                      activeTabId: activePtyTabId.value,
                      sessionId: ptySessionId.value,
                    });
                  })}
                  onAddTab$={$(() => {
                    newChatMenuOpen.value = !newChatMenuOpen.value;
                  })}
                />
              </div>
            )}
            </div>

            <div
              style={`display:${isPty && visiblePtyTabs.length > 0 ? "flex" : "none"};flex:1;min-height:0;flex-direction:column;`}
            >
              {visiblePtyTabs.map((tab) => (
                <div
                  key={tab.id}
                  class={`pty-tab-pane ${tab.id === activePtyTabId.value ? "pty-tab-content-active" : ""}`}
                  style={`display:${tab.id === activePtyTabId.value ? "flex" : "none"};flex:1;min-height:0;flex-direction:column;`}
                >
                  <AgentTerminalPanel
                    sessionId={tab.id}
                    profileId={ctx.activeProfileId.value || "default"}
                    cli={tab.cli}
                    provider={tab.provider}
                    agentId={selectedBot.value?.id}
                    resumeId={pastSessions.value.find((s) => s.id === tab.id)?.cli_resume_ref || undefined}
                    onStop$={$(() => {
                      const remaining = ptyTabs.value.filter((t) => t.id !== tab.id);
                      ptyTabs.value = remaining;
                      const remForBot = remaining.filter(
                        (t) => !t.botId || t.botId === selectedBot.value?.id,
                      );
                      if (remForBot.length > 0) {
                        const next = remForBot[remForBot.length - 1];
                        activePtyTabId.value = next.id;
                        ptySessionId.value = next.id;
                        const matchSess = pastSessions.value.find((s) => s.id === next.id);
                        if (matchSess) activeSession.value = matchSess;
                        botNewChatMode.value = `cli_terminal_${next.cli === "antigravity" ? "antigravity" : next.cli}` as NewChatMode;
                      } else {
                        activePtyTabId.value = "";
                        ptySessionId.value = "";
                        botNewChatMode.value = "chat";
                      }
                      setCachedBotPtyState(ctx.activeProfileId.value || "default", {
                        tabs: ptyTabs.value,
                        activeTabId: activePtyTabId.value,
                        sessionId: ptySessionId.value,
                      });
                    })}
                  />
                </div>
              ))}
            </div>

            <div
              class="bots-thread"
              style={isPty && visiblePtyTabs.length > 0 ? "display:none;" : undefined}
            >
              {messages.value.length === 0 && !isStreaming.value && (
                <div class="bots-empty">
                  <BotAvatar
                    botId={selectedBot.value.id}
                    name={selectedBot.value.name}
                    imageUrl={selectedBot.value.image_url}
                    size={56}
                    rounded={18}
                  />
                  <div style="font-size:0.95rem;font-weight:600;color:var(--text-primary);">
                    {selectedBot.value.name} is ready
                  </div>
                  <div style="max-width:420px;font-size:0.82rem;">
                    {selectedBot.value.description ||
                      selectedBot.value.role ||
                      "Ask a question or type `/` for scoped commands. Memory persists across sessions."}
                  </div>
                </div>
              )}

              {messages.value.map((msg, idx) => {
                const prev = idx > 0 ? messages.value[idx - 1] : null;
                const showDateDivider = !prev || dayKey(prev.created_at) !== dayKey(msg.created_at);
                return (
                  <div key={msg.id} style="display:flex;flex-direction:column;gap:0.45rem;">
                    {showDateDivider && (
                      <div class="bots-divider">
                        <span class="bots-divider-label">{formatDayLabel(msg.created_at)}</span>
                      </div>
                    )}
                    {msg.role === "user" ? (
                      <div class="bots-msg-user">{msg.content}</div>
                    ) : (
                      <div class="bots-msg-asst">
                        {msg.toolActions?.map((tc) => {
                          if (tc.tool === "bot_memory_update" && tc.status !== "failed") {
                            return (
                              <span key={tc.id} class="bots-mem-line">
                                <LuBrain style="width:0.75rem;height:0.75rem;" /> Updated memory
                              </span>
                            );
                          }
                          const approvalId = tc.result?.approval_id || tc.result?.task_id;
                          const isPendingApproval = tc.result?.awaiting_approval && approvalId;
                          if (isPendingApproval) {
                            const localState = resolvedApprovals.value[approvalId];
                            return (
                              <div key={tc.id} class="bots-approval-card">
                                <div class="bots-approval-top">
                                  <span>
                                    Approval needed: <code>{tc.tool}</code>
                                  </span>
                                  {localState ? (
                                    <span class="bots-pill">
                                      {localState === "approved" ? "Approved & executed" : "Rejected"}
                                    </span>
                                  ) : (
                                    <div style="display:flex;gap:0.4rem;">
                                      <button
                                        type="button"
                                        class="bots-btn bots-btn-primary"
                                        disabled={approvalBusyId.value === approvalId}
                                        onClick$={() => handleResolveInlineApproval$(approvalId, true)}
                                      >
                                        <LuCheck style="width:0.78rem;height:0.78rem;" /> Approve
                                      </button>
                                      <button
                                        type="button"
                                        class="bots-btn"
                                        disabled={approvalBusyId.value === approvalId}
                                        onClick$={() => handleResolveInlineApproval$(approvalId, false)}
                                      >
                                        <LuX style="width:0.78rem;height:0.78rem;" /> Reject
                                      </button>
                                    </div>
                                  )}
                                </div>
                                <pre class="bots-approval-args">
                                  {JSON.stringify(tc.args ?? tc.result?.args ?? {}, null, 2)}
                                </pre>
                              </div>
                            );
                          }
                          return (
                            <span key={tc.id} class="bots-pill" style="align-self:flex-start;">
                              {tc.tool} · {tc.status}
                            </span>
                          );
                        })}
                        {msg.content && (
                          <div class="bots-msg-card">
                            <MarkdownRenderer content={msg.content} />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {isStreaming.value && (
                <div class="bots-msg-asst">
                  {activeToolActions.value.map((tc) =>
                    tc.tool === "bot_memory_update" && tc.status === "completed" ? (
                      <span key={tc.id} class="bots-mem-line">
                        <LuBrain style="width:0.75rem;height:0.75rem;" /> Updated memory
                      </span>
                    ) : null,
                  )}
                  <div class="bots-activity">
                    <LuRefreshCw class="bots-spin" style="width:0.8rem;height:0.8rem;" />
                    <span>
                      {runningTool ? describeToolActivity(runningTool.tool) : "Thinking…"}
                    </span>
                  </div>
                  {streamingText.value && (
                    <div class="bots-msg-card">
                      <MarkdownRenderer content={streamingText.value} />
                    </div>
                  )}
                </div>
              )}

            </div>

            {errorBanner.value && (
              <div style="margin:0 0.875rem 0.25rem;display:flex;align-items:center;gap:0.45rem;color:#EF4444;font-size:0.8rem;padding:0.5rem 0.7rem;border-radius:8px;border:1px solid rgba(239,68,68,0.35);background:rgba(239,68,68,0.08);flex-shrink:0;">
                <LuAlertCircle style="width:0.9rem;height:0.9rem;flex-shrink:0;" />
                <span style="flex:1;min-width:0;">{errorBanner.value}</span>
                <button
                  type="button"
                  onClick$={() => {
                    errorBanner.value = null;
                  }}
                  style="background:transparent;border:none;color:#EF4444;cursor:pointer;padding:0;display:inline-flex;align-items:center;"
                >
                  <LuX style="width:0.8rem;height:0.8rem;" />
                </button>
              </div>
            )}

            <div class="bots-composer">
              <input
                type="file"
                id="bots-file-input"
                style="display:none;"
                onChange$={handleFileChange$}
              />

              <AgentComposerPopovers
                modelSwitcherOpen={modelSwitcherOpen}
                autoMenuOpen={autoMenuOpen}
                effortMenuOpen={effortMenuOpen}
                selectedProvider={selectedProvider}
                selectedModel={selectedModel}
                providerTab={providerTab}
                thinkingEnabled={thinkingEnabled}
                reasoningEffort={reasoningEffort}
                autoMode={autoMode}
                isCli={isCli}
                isCliOrPty={isCliOrPty}
                isPty={isPty}
                currentCliProvider={currentCliProvider}
                onSelectModel$={handleSelectModel$}
                onSelectAutoMode$={handleSelectAutoMode$}
                onSelectEffort$={handleSelectEffort$}
                onToggleThinking$={$(() => {
                  const nextVal = !thinkingEnabled.value;
                  thinkingEnabled.value = nextVal;
                  localStorage.setItem("bk-agent-thinking-enabled", String(nextVal));
                  if (selectedProvider.value.startsWith("cli") || selectedModel.value.startsWith("cli:")) {
                    setCliActiveModel(
                      selectedProvider.value,
                      selectedModel.value,
                      nextVal ? reasoningEffort.value : "off",
                    ).catch(() => {});
                  }
                })}
              />

              {isCli || isPty ? (
                <CliCompose
                  isSessionRunning={isPty && visiblePtyTabs.length > 0}
                  isPty={isPty}
                  ptyCliLabel={
                    botNewChatMode.value === "cli_terminal_claude"
                      ? "Claude Code"
                      : botNewChatMode.value === "cli_terminal_codex"
                      ? "Codex"
                      : "Antigravity"
                  }
                  inputValue={composerText}
                  isStreaming={isStreaming}
                  attachedFile={attachedFile}
                  fileInputId="bots-file-input"
                  selectedModel={selectedModel}
                  selectedProvider={selectedProvider}
                  thinkingEnabled={thinkingEnabled}
                  reasoningEffort={reasoningEffort}
                  autoMode={autoMode}
                  textareaRef={textareaRef}
                  slashMenuOpen={slashMenuOpen}
                  slashTab={slashTab}
                  onSelectCommand$={$((s: string, id: string) => {
                    composerText.value = s;
                    sourceCommandId.value = id || null;
                    slashMenuOpen.value = false;
                    setTimeout(() => textareaRef.value?.focus(), 20);
                  })}
                  onToggleSlash$={$(() => {
                    const botDom = (selectedBot.value?.domain || "all").toLowerCase();
                    const avail = SLASH_CATEGORIES.filter((c) =>
                      isDomainAvailable(c.id, ctx.installedApps.value),
                    );
                    if (botDom !== "all" && isDomainAvailable(botDom, ctx.installedApps.value)) {
                      slashTab.value = botDom;
                    } else if (!avail.some((c) => c.id === slashTab.value)) {
                      slashTab.value = avail[0]?.id || "crm";
                    }
                    slashMenuOpen.value = !slashMenuOpen.value;
                    modelSwitcherOpen.value = false;
                    autoMenuOpen.value = false;
                    effortMenuOpen.value = false;
                  })}
                  onToggleModelSwitcher$={$(() => {
                    modelSwitcherOpen.value = !modelSwitcherOpen.value;
                    slashMenuOpen.value = false;
                    autoMenuOpen.value = false;
                    effortMenuOpen.value = false;
                    if (modelSwitcherOpen.value && currentCliProvider) {
                      providerTab.value = currentCliProvider;
                    }
                  })}
                  onToggleEffort$={$(() => {
                    effortMenuOpen.value = !effortMenuOpen.value;
                    modelSwitcherOpen.value = false;
                    autoMenuOpen.value = false;
                    slashMenuOpen.value = false;
                  })}
                  onToggleAuto$={$(() => {
                    autoMenuOpen.value = !autoMenuOpen.value;
                    modelSwitcherOpen.value = false;
                    slashMenuOpen.value = false;
                    effortMenuOpen.value = false;
                  })}
                  onSend$={handleSend$}
                  onStop$={handleStop$}
                  onInput$={$((v: string) => {
                    composerText.value = v;
                    if (!v || v.trim() === "") sourceCommandId.value = null;
                  })}
                  onAutoDetectDomain$={$((v: string) => {
                    const dom = detectDomainFromCommand(
                      v,
                      allCommands.value.length ? allCommands.value : getCachedCommandsList(),
                    );
                    if (dom && isDomainAvailable(dom, ctx.installedApps.value)) {
                      slashTab.value = dom;
                    }
                  })}
                  onClearFile$={$(() => (attachedFile.value = null))}
                  onFileChange$={handleFileChange$}
                />
              ) : (
                <div class="bots-input-container">
                  <ChatCompose
                    inputValue={composerText}
                    isStreaming={isStreaming}
                    attachedFile={attachedFile}
                    fileInputId="bots-file-input"
                    selectedModel={selectedModel}
                    selectedProvider={selectedProvider}
                    thinkingEnabled={thinkingEnabled}
                    reasoningEffort={reasoningEffort}
                    autoMode={autoMode}
                    textareaRef={textareaRef}
                    slashMenuOpen={slashMenuOpen}
                    slashTab={slashTab}
                    onSelectCommand$={$((s: string, id: string) => {
                      composerText.value = s;
                      sourceCommandId.value = id || null;
                      slashMenuOpen.value = false;
                      setTimeout(() => textareaRef.value?.focus(), 20);
                    })}
                    onToggleSlash$={$(() => {
                      const botDom = (selectedBot.value?.domain || "all").toLowerCase();
                      const avail = SLASH_CATEGORIES.filter((c) =>
                        isDomainAvailable(c.id, ctx.installedApps.value),
                      );
                      if (botDom !== "all" && isDomainAvailable(botDom, ctx.installedApps.value)) {
                        slashTab.value = botDom;
                      } else if (!avail.some((c) => c.id === slashTab.value)) {
                        slashTab.value = avail[0]?.id || "crm";
                      }
                      slashMenuOpen.value = !slashMenuOpen.value;
                      modelSwitcherOpen.value = false;
                      autoMenuOpen.value = false;
                      effortMenuOpen.value = false;
                    })}
                    onToggleModelSwitcher$={$(() => {
                      modelSwitcherOpen.value = !modelSwitcherOpen.value;
                      slashMenuOpen.value = false;
                      autoMenuOpen.value = false;
                      effortMenuOpen.value = false;
                    })}
                    onToggleEffort$={$(() => {
                      effortMenuOpen.value = !effortMenuOpen.value;
                      modelSwitcherOpen.value = false;
                      autoMenuOpen.value = false;
                      slashMenuOpen.value = false;
                    })}
                    onToggleAuto$={$(() => {
                      autoMenuOpen.value = !autoMenuOpen.value;
                      modelSwitcherOpen.value = false;
                      slashMenuOpen.value = false;
                      effortMenuOpen.value = false;
                    })}
                    onSend$={handleSend$}
                    onStop$={handleStop$}
                    onInput$={$((v: string) => {
                      composerText.value = v;
                      if (!v || v.trim() === "") sourceCommandId.value = null;
                    })}
                    onAutoDetectDomain$={$((v: string) => {
                      const dom = detectDomainFromCommand(
                        v,
                        allCommands.value.length ? allCommands.value : getCachedCommandsList(),
                      );
                      if (dom && isDomainAvailable(dom, ctx.installedApps.value)) {
                        slashTab.value = dom;
                      }
                    })}
                    onClearFile$={$(() => (attachedFile.value = null))}
                  />
                </div>
              )}
            </div>
          </>
        )}
      </section>

      <BotEditorSlideOver
        open={editorOpen}
        initial={editingBot.value}
        toolsCatalog={toolsCatalog.value}
        saving={savingEditor}
        saveError={editorSaveError}
        onSave$={handleSaveBot$}
        onDeleted$={async () => {
          await refreshBots$();
        }}
        onMemoryCleared$={async () => {
          await refreshBots$();
        }}
      />
      </div>
    </div>
  );
});

export default BotsPage;

export const head: DocumentHead = {
  title: "Bots — BusinessKit",
};

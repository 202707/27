// src/components/artifacts/ArtifactAgentChat.tsx
//
// Embedded AgentChat panel for the Artifacts Studio.
// Scoped to domain "artifacts", supports starting fresh sessions via the split-combo
// [+] NewChat button, Hosted Cloud Chat (`ChatCompose`), Local CLI Chat (`CliCompose`),
// and live Desktop PTY Terminals (`AgentTerminalPanel` + `PtyTabBar`).

import {
  component$,
  useSignal,
  useVisibleTask$,
  $,
  type PropFunction,
  useStylesScoped$,
} from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import {
  LuSparkles,
  LuLoader,
  LuAlertCircle,
  LuHistory,
  LuChevronDown,
  LuPlus,
  LuCopy,
  LuCheck,
  LuRotateCcw,
} from "@qwikest/icons/lucide";
import {
  startChatSession,
  listChatSessions,
  getChatHistory,
  sendChatMessage,
  stopChatSession,
  updateArtifact,
  setCliActiveModel,
  getActiveProfileId,
  writeTerminalInput,
  stopTerminalSession,
} from "~/lib/ipc";
import {
  detectDefaultAiConnection,
  findProviderForModel,
  getModelReasoningConfig,
  getDefaultModelForProvider,
  getCliProviderForSession,
  getCachedCliStatus,
  setCachedCliStatus,
  getModelDisplayName,
  fetchAndSyncActiveCliModels,
} from "~/lib/agent-config";
import {
  ChatCompose,
  AgentComposerPopovers,
  MarkdownRenderer,
  ToolResultCard,
  type UiToolAction,
} from "~/components/agents";
import { CliCompose } from "~/components/agents/CliCompose";
import { AgentTerminalPanel } from "~/components/agents/AgentTerminalPanel";
import { PtyTabBar, type PtyTab } from "~/components/agents/PtyTabBar";
import { NewChat, type NewChatMode } from "~/components/agents/NewChat";
import { SessionIcon } from "~/components/agents/AgentSessionsSidebar";
import type {
  ArtifactType,
  ChatSession,
  ChatTokenPayload,
  ChatToolCallPayload,
  ChatDonePayload,
  ChatErrorPayload,
} from "~/lib/types";

function fmtWhen(timestamp: number): string {
  if (!timestamp) return "";
  const d = new Date(timestamp * 1000);
  if (isNaN(d.getTime())) return "";
  const diff = Date.now() - d.getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "now";
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  return `${Math.floor(hr / 24)}d`;
}

function formatUserMessageDisplay(raw: string): { scopeBadge?: string; text: string } {
  let text = raw || "";
  let scopeBadge: string | undefined;

  text = text.replace(
    /^\[Context:[^\]]*\]\s*\n(?:Use artifact_get[^\n]*\n+)?/i,
    "",
  );

  const targetMatch = text.match(
    /^\[Target(?:\s+ONLY)?\s*:?\s*(Slide \d+|Section \d+|All slides|All sections)[^\]]*\]\s*\n?/i,
  );
  if (targetMatch) {
    scopeBadge = targetMatch[1].trim();
    text = text.slice(targetMatch[0].length);
  }

  return { scopeBadge, text: text.trim() || raw.trim() };
}

function sanitizeToolResultForUi(toolName: string, result: any): any {
  if (!result || !toolName.startsWith("artifact_")) return result;
  if (typeof result === "object") {
    if (result.error) return { error: String(result.error) };
    return null;
  }
  return null;
}

interface UiChatMsg {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  toolActions?: UiToolAction[];
  created_at: number;
}

export interface ArtifactAgentChatProps {
  artifactId: string;
  artifactName: string;
  artifactType: ArtifactType;
  artifactRev: number;
  sessionId: string | null;
  currentSlideIndex: number;
  currentTime?: number;
  selectedHfId: string | null;
  selectedComment?: string | null;
  queuedPrompt?: string | null;
  queuedNonce?: number;
  onArtifactMutated$: PropFunction<() => void>;
  onSessionLinked$?: PropFunction<(sessionId: string) => void>;
}

const STYLES = `
  .ac-wrap {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    background: var(--surface-2);
  }
  .ac-ctx-bar {
    padding: 0.5rem 0.875rem;
    border-bottom: 1px solid var(--border);
    background: var(--surface-2);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.45rem;
    font-size: 0.7rem;
    color: var(--text-secondary);
    position: relative;
    flex-shrink: 0;
  }
  .ac-ctx-left {
    display: flex;
    align-items: center;
    flex-wrap: nowrap;
    gap: 0.35rem;
    min-width: 0;
    overflow: hidden;
  }
  .ac-history-btn {
    height: 1.7rem;
    padding: 0 0.42rem;
    border-radius: 0.45rem;
    border: 1px solid var(--border);
    background: transparent;
    color: var(--text-primary);
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    cursor: pointer;
    flex-shrink: 0;
  }
  .ac-history-btn:hover {
    background: var(--surface-3);
  }
  .ac-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    padding: 0.1rem 0.38rem;
    border-radius: 999px;
    background: var(--surface-3);
    border: 1px solid var(--border);
    color: var(--text-primary);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.64rem;
    white-space: nowrap;
  }
  .ac-msgs {
    flex: 1;
    overflow-y: auto;
    padding: 1rem 0.875rem;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    background: var(--surface-2);
  }
  .ac-msg {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    font-size: 0.8125rem;
    line-height: 1.5;
  }
  .ac-msg-user {
    align-self: flex-end;
    max-width: 85%;
    background: var(--surface-1);
    color: var(--text-primary);
    border: 1px solid var(--border);
    padding: 0.625rem 0.875rem;
    border-radius: 0.75rem;
    user-select: text;
    -webkit-user-select: text;
  }
  .ac-msg-assistant {
    align-self: stretch;
    background: transparent;
    border: none;
    color: var(--text-primary);
    padding: 0.25rem 0;
    user-select: text;
    -webkit-user-select: text;
  }
  .ac-composer {
    position: relative;
    border-top: none;
    padding: 0.5rem 0.875rem 0.875rem 0.875rem;
    background: var(--surface-2);
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    flex-shrink: 0;
  }
  .agent-input-container {
    position: relative;
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: 0.625rem;
    padding: 0.5rem 0.75rem;
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    transition: border-color 150ms ease, box-shadow 150ms ease;
  }
  .agent-input-container:focus-within {
    border-color: var(--accent);
  }
`;

export const ArtifactAgentChat = component$<ArtifactAgentChatProps>((props) => {
  useStylesScoped$(STYLES);

  const messages = useSignal<UiChatMsg[]>([]);
  const sessions = useSignal<ChatSession[]>([]);
  const sessionsDropdownOpen = useSignal(false);
  const draft = useSignal("");
  const isStreaming = useSignal(false);
  const activeSessionId = useSignal<string | null>(props.sessionId);
  const activeProvider = useSignal("gemini");
  const activeModel = useSignal("gemini-3.5-flash-lite");
  const providerTab = useSignal("gemini");
  const thinkingEnabled = useSignal(true);
  const reasoningEffort = useSignal<"low" | "medium" | "high" | "extra" | "max">("medium");
  const autoMode = useSignal<"auto" | "ask" | "off">("auto");
  const attachedFile = useSignal<{ name: string; type: string; previewUrl?: string; dataBase64?: string } | null>(null);
  const modelSwitcherOpen = useSignal(false);
  const autoMenuOpen = useSignal(false);
  const effortMenuOpen = useSignal(false);
  const slashMenuOpen = useSignal(false);
  const slashTab = useSignal("artifacts");
  const newChatMode = useSignal<NewChatMode>("chat");
  const newChatMenuOpen = useSignal(false);
  const isDesktop = useSignal(true);
  const activeProfileId = useSignal("");
  const ptyTabs = useSignal<PtyTab[]>([]);
  const activePtyTabId = useSignal("");
  const textareaRef = useSignal<HTMLTextAreaElement>();
  const messagesEndRef = useSignal<HTMLDivElement>();
  const statusNote = useSignal<string | null>(null);
  const copiedIndex = useSignal<number | null>(null);
  const lastProcessedQueuedNonce = useSignal(0);

  const startFreshSession = $(async (modeOverride?: NewChatMode, providerOverride?: string) => {
    statusNote.value = null;
    isStreaming.value = false;
    let prov = providerOverride || activeProvider.value;
    let mdl = activeModel.value;

    const isCliMode = Boolean(
      (providerOverride && providerOverride.startsWith("cli")) ||
      (modeOverride && modeOverride.startsWith("cli") && !modeOverride.startsWith("cli_terminal")),
    );

    if (isCliMode && providerOverride) {
      mdl = getDefaultModelForProvider(providerOverride);
      activeProvider.value = providerOverride;
      activeModel.value = mdl;
      providerTab.value = providerOverride;
    } else if (!isCliMode) {
      newChatMode.value = "chat";
      if (prov.startsWith("cli")) {
        prov = "openrouter";
        mdl = getDefaultModelForProvider("openrouter");
        activeProvider.value = prov;
        activeModel.value = mdl;
        providerTab.value = prov;
      }
    }

    try {
      const created = await startChatSession(
        `Artifact: ${props.artifactName}`,
        undefined,
        undefined,
        mdl,
        prov,
        "artifacts",
        isCliMode ? "cli" : "hosted",
      );
      activeSessionId.value = created.id;
      messages.value = [];
      if (props.onSessionLinked$) {
        await props.onSessionLinked$(created.id);
      }
      try {
        await updateArtifact(props.artifactId, props.artifactRev, { session_id: created.id });
      } catch {
        // ignore optimistic rev mismatch on background link
      }
    } catch (err: any) {
      statusNote.value = err?.message || String(err);
    }
  });

  const handleNewChatAction = $(async (mode: NewChatMode) => {
    newChatMenuOpen.value = false;
    newChatMode.value = mode;

    if (mode === "cli_claude") {
      await startFreshSession("cli_claude", "cli_claude");
      return;
    }
    if (mode === "cli_antigravity") {
      await startFreshSession("cli_antigravity", "cli_antigravity");
      return;
    }
    if (mode === "cli_codex") {
      await startFreshSession("cli_codex", "cli_codex");
      return;
    }
    if (mode.startsWith("cli_terminal")) {
      const cli: "claude" | "codex" | "antigravity" =
        mode === "cli_terminal_antigravity"
          ? "antigravity"
          : mode === "cli_terminal_codex"
            ? "codex"
            : "claude";
      const prov =
        cli === "antigravity" ? "cli_antigravity" : cli === "codex" ? "cli_codex" : "cli_claude";
      const lbl =
        cli === "antigravity" ? "Antigravity" : cli === "codex" ? "Codex" : "Claude Code";
      const newId = `pty-${cli}-${Date.now()}`;
      const defaultModel = getDefaultModelForProvider(prov);
      const newTab: PtyTab = {
        id: newId,
        cli,
        provider: prov,
        label: lbl,
        isExited: false,
        model: defaultModel,
      };
      ptyTabs.value = [...ptyTabs.value, newTab];
      activePtyTabId.value = newId;
      activeProvider.value = prov;
      activeModel.value = defaultModel;
      providerTab.value = prov;
      return;
    }

    await startFreshSession("chat");
  });

  const sendMessageInternal = $(async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;

    if (newChatMode.value.startsWith("cli_terminal") && activePtyTabId.value) {
      await writeTerminalInput(activePtyTabId.value, trimmed + "\n").catch(() => {});
      return;
    }

    if (isStreaming.value) return;

    statusNote.value = null;
    const isCliMode = Boolean(
      newChatMode.value.startsWith("cli") && !newChatMode.value.startsWith("cli_terminal"),
    );
    let sid = activeSessionId.value;
    if (!sid) {
      const created = await startChatSession(
        `Artifact: ${props.artifactName}`,
        undefined,
        undefined,
        activeModel.value,
        activeProvider.value,
        "artifacts",
        isCliMode ? "cli" : "hosted",
      );
      sid = created.id;
      activeSessionId.value = sid;
      if (props.onSessionLinked$) {
        await props.onSessionLinked$(sid);
      }
      try {
        await updateArtifact(props.artifactId, props.artifactRev, { session_id: sid });
      } catch {
        // non-fatal if rev moved
      }
    }

    const userMsg: UiChatMsg = {
      id: `u_${Date.now()}`,
      role: "user",
      content: trimmed,
      created_at: Math.floor(Date.now() / 1000),
    };
    const assistantId = `a_${Date.now()}`;
    const assistantMsg: UiChatMsg = {
      id: assistantId,
      role: "assistant",
      content: "",
      toolActions: [],
      created_at: Math.floor(Date.now() / 1000),
    };
    messages.value = [...messages.value, userMsg, assistantMsg];
    isStreaming.value = true;

    const ctxParts = [
      `artifact_id="${props.artifactId}"`,
      `type="${props.artifactType}"`,
      `base_rev=${props.artifactRev}`,
    ];
    if (props.artifactType === "slides" || props.artifactType === "carousel") {
      ctxParts.push(`current_slide=${props.currentSlideIndex + 1}`);
    } else if (props.artifactType === "report") {
      ctxParts.push(`current_section=${props.currentSlideIndex + 1}`);
    } else if (props.artifactType === "video" && typeof props.currentTime === "number") {
      ctxParts.push(`current_time=${props.currentTime.toFixed(2)}s`);
    }
    if (props.selectedHfId) {
      ctxParts.push(`selected_data_hf_id="${props.selectedHfId}"`);
    }
    if (props.selectedComment) {
      ctxParts.push(`selected_comment="${props.selectedComment}"`);
    }

    const contextualMessage =
      `[Context: ${ctxParts.join(", ")}]\n` +
      `Use artifact_get(id="${props.artifactId}") to inspect current HTML/rev if needed, then apply changes with artifact_edit.\n\n` +
      trimmed;

    const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    try {
      await sendChatMessage(
        sid,
        contextualMessage,
        requestId,
        activeProvider.value,
        activeModel.value,
        "artifacts",
      );
    } catch (err: any) {
      isStreaming.value = false;
      statusNote.value = err?.message || String(err);
    }
  });

  // Boot provider/model + profile + existing session history
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    try {
      if (typeof window !== "undefined") {
        isDesktop.value = window.innerWidth > 640 || "__TAURI__" in window || "__TAURI_INTERNALS__" in window;
      }
      getActiveProfileId().then((id) => {
        if (id) activeProfileId.value = id;
      }).catch(() => {});
      fetchAndSyncActiveCliModels().catch(() => {});
      listChatSessions().then((list) => {
        sessions.value = list || [];
      }).catch(() => {});

      const conns = await Promise.race([
        invoke<any[]>("list_connections"),
        new Promise<any[]>((res) => setTimeout(() => res([]), 1500)),
      ]);
      const def = detectDefaultAiConnection(conns);
      activeProvider.value = def.provider;
      activeModel.value = def.model;
      providerTab.value = def.provider;
    } catch {
      // keep defaults
    }

    if (props.sessionId) {
      activeSessionId.value = props.sessionId;
      try {
        const hist = await getChatHistory(props.sessionId);
        messages.value = hist
          .filter((m) => m.role === "user" || m.role === "assistant")
          .map((m) => ({
            id: m.id,
            role: m.role as "user" | "assistant",
            content: m.content,
            created_at: m.created_at,
          }));
      } catch {
        // ignore missing session
      }
    }
  });

  // Listen to streaming Tauri chat events for this session
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    const unlisteners: UnlistenFn[] = [];
    let mutatedThisTurn = false;

    (async () => {
      unlisteners.push(
        await getCurrentWebviewWindow().listen<ChatTokenPayload>("chat-token", (ev) => {
          const p = ev.payload;
          if (!p || p.session_id !== activeSessionId.value) return;
          const list = [...messages.value];
          const last = list[list.length - 1];
          if (last && last.role === "assistant") {
            list[list.length - 1] = { ...last, content: last.content + (p.token || "") };
            messages.value = list;
          }
        }),
      );

      unlisteners.push(
        await getCurrentWebviewWindow().listen<ChatToolCallPayload>("chat-tool-call", (ev) => {
          const p = ev.payload;
          if (!p || p.session_id !== activeSessionId.value) return;
          const list = [...messages.value];
          const last = list[list.length - 1];
          if (last && last.role === "assistant") {
            const actions = [...(last.toolActions || [])];
            const idx = actions.findIndex((a) => a.tool === p.tool_name && a.status === "executing");
            const nextStatus: UiToolAction["status"] =
              p.status === "completed" ? "completed" : p.status === "failed" ? "failed" : "executing";
            const safeResult = sanitizeToolResultForUi(p.tool_name, p.result);
            if (idx >= 0) {
              actions[idx] = { ...actions[idx], status: nextStatus, args: p.args ?? actions[idx].args, result: safeResult };
            } else {
              actions.push({
                id: `${p.tool_name}_${actions.length}`,
                tool: p.tool_name,
                args: p.args,
                result: safeResult,
                status: nextStatus,
              });
            }
            list[list.length - 1] = { ...last, toolActions: actions };
            messages.value = list;
          }
          if (
            p.status === "completed" &&
            (p.tool_name === "artifact_edit" ||
              p.tool_name === "artifact_create" ||
              p.tool_name === "artifact_unpublish" ||
              p.tool_name === "artifact_render")
          ) {
            mutatedThisTurn = true;
            props.onArtifactMutated$();
          }
        }),
      );

      unlisteners.push(
        await getCurrentWebviewWindow().listen<ChatDonePayload>("chat-done", (ev) => {
          const p = ev.payload;
          if (!p || p.session_id !== activeSessionId.value) return;
          isStreaming.value = false;
          if (mutatedThisTurn) {
            mutatedThisTurn = false;
            props.onArtifactMutated$();
          }
        }),
      );

      unlisteners.push(
        await getCurrentWebviewWindow().listen<ChatErrorPayload>("chat-error", (ev) => {
          const p = ev.payload;
          if (!p || p.session_id !== activeSessionId.value) return;
          isStreaming.value = false;
          statusNote.value = p.error || "Agent error";
        }),
      );
    })();

    cleanup(() => {
      for (const u of unlisteners) u();
    });
  });

  // Trigger queued prompts (e.g. "Improve with AI" or floating bottom prompt bar)
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const nonce = track(() => props.queuedNonce || 0);
    const q = props.queuedPrompt;
    if (nonce > lastProcessedQueuedNonce.value && q && q.trim()) {
      lastProcessedQueuedNonce.value = nonce;
      sendMessageInternal(q);
    }
  });

  const resumeSession = $(async (sessionId: string) => {
    sessionsDropdownOpen.value = false;
    activeSessionId.value = sessionId;
    statusNote.value = null;

    const sess = sessions.value.find((s) => s.id === sessionId);
    if (sess) {
      const isSessPty =
        Boolean(sess.id?.startsWith("pty-")) ||
        Boolean(sess.provider?.includes("terminal"));
      const isSessCli =
        !isSessPty &&
        (sess.mode === "cli" ||
          Boolean(sess.provider?.startsWith("cli")) ||
          Boolean(sess.model?.startsWith("cli:")));

      if (isSessPty) {
        let cli: "antigravity" | "codex" | "claude" = "claude";
        if (sess.id.startsWith("pty-codex") || sess.model?.includes("codex")) cli = "codex";
        else if (sess.id.startsWith("pty-agy") || sess.model?.includes("antigravity")) cli = "antigravity";
        const prov = cli === "antigravity" ? "cli_antigravity" : cli === "codex" ? "cli_codex" : "cli_claude";
        const lbl = cli === "antigravity" ? "Antigravity" : cli === "codex" ? "Codex" : "Claude Code";
        newChatMode.value = `cli_terminal_${cli}` as NewChatMode;
        let existingTab = ptyTabs.value.find((t) => t.id === sess.id);
        if (!existingTab) {
          existingTab = {
            id: sess.id,
            cli,
            provider: prov,
            label: sess.title || lbl,
            isExited: false,
            model: sess.model || getDefaultModelForProvider(prov),
          };
          ptyTabs.value = [...ptyTabs.value, existingTab];
        }
        activePtyTabId.value = sess.id;
        activeProvider.value = prov;
        activeModel.value = existingTab.model || getDefaultModelForProvider(prov);
        providerTab.value = prov;
        return;
      }

      if (isSessCli) {
        const prov = sess.provider?.startsWith("cli")
          ? sess.provider
          : sess.model?.includes("codex")
            ? "cli_codex"
            : sess.model?.includes("antigravity")
              ? "cli_antigravity"
              : "cli_claude";
        newChatMode.value = prov as NewChatMode;
        activeProvider.value = prov;
        activeModel.value = sess.model || getDefaultModelForProvider(prov);
        providerTab.value = prov;
      } else {
        newChatMode.value = "chat";
        if (sess.provider) activeProvider.value = sess.provider;
        if (sess.model) activeModel.value = sess.model;
        providerTab.value = activeProvider.value;
      }
    }

    try {
      const hist = await getChatHistory(sessionId);
      messages.value = hist
        .filter((m) => m.role === "user" || m.role === "assistant")
        .map((m) => ({
          id: m.id,
          role: m.role as "user" | "assistant",
          content: m.content,
          created_at: m.created_at,
        }));
    } catch {
      messages.value = [];
    }
  });

  const isPty = newChatMode.value.startsWith("cli_terminal");
  const activePtyTab =
    isPty && activePtyTabId.value
      ? ptyTabs.value.find((t) => t.id === activePtyTabId.value) || null
      : null;
  const currentCliProvider = getCliProviderForSession({
    selectedProvider: activeProvider.value,
    selectedModel: activeModel.value,
    newChatMode: newChatMode.value,
    activePtyTabProvider: activePtyTab?.provider,
  });
  const isCliOrPty = Boolean(currentCliProvider);
  const isCli = isCliOrPty && !isPty;

  return (
    <div class="ac-wrap">
      <div class="ac-ctx-bar">
        <div class="ac-ctx-left">
          <button
            type="button"
            class="ac-history-btn"
            title="Resume previous conversation"
            onClick$={async () => {
              sessionsDropdownOpen.value = !sessionsDropdownOpen.value;
              newChatMenuOpen.value = false;
              if (sessionsDropdownOpen.value) {
                try {
                  sessions.value = await listChatSessions();
                } catch {
                  // ignore
                }
              }
            }}
          >
            <LuHistory style="width:12px;height:12px;" />
            <LuChevronDown style="width:10px;height:10px;opacity:0.65;" />
          </button>

          <LuSparkles style="width:11px;height:11px;color:var(--accent,#6366f1);flex-shrink:0;" />
          <span>rev {props.artifactRev}</span>
          {(props.artifactType === "slides" || props.artifactType === "carousel") && (
            <span class="ac-pill">Slide {props.currentSlideIndex + 1}</span>
          )}
          {props.artifactType === "report" && (
            <span class="ac-pill">Section {props.currentSlideIndex + 1}</span>
          )}
          {props.artifactType === "video" && typeof props.currentTime === "number" && (
            <span class="ac-pill" title="Current playhead time">
              {props.currentTime.toFixed(1)}s
            </span>
          )}
          {props.selectedHfId && (
            <span class="ac-pill" title="Selected element data-hf-id">
              #{props.selectedHfId}
            </span>
          )}
        </div>

        <NewChat
          currentMode={newChatMode}
          isOpen={newChatMenuOpen}
          isDesktop={isDesktop}
          onNewChat$={handleNewChatAction}
        />

        {sessionsDropdownOpen.value && (
          <div
            data-agent-popover="true"
            style="position:absolute;left:0.45rem;top:calc(100% + 4px);width:270px;max-height:330px;background:var(--surface-2);border:1px solid var(--border);border-radius:0.55rem;box-shadow:0 12px 32px rgba(0,0,0,0.22);z-index:100;overflow:hidden;display:flex;flex-direction:column;"
          >
            <div style="padding:0.5rem 0.65rem;border-bottom:1px solid var(--border);background:var(--surface-1);display:flex;align-items:center;justify-content:space-between;">
              <span style="font-size:0.65rem;font-weight:700;color:var(--text-secondary);text-transform:uppercase;letter-spacing:0.05em;">
                Conversations
              </span>
              <button
                type="button"
                onClick$={() => {
                  sessionsDropdownOpen.value = false;
                  startFreshSession("chat");
                }}
                style="display:inline-flex;align-items:center;gap:0.2rem;font-size:0.72rem;font-weight:600;color:var(--text-primary);background:none;border:none;cursor:pointer;"
              >
                <LuPlus style="width:12px;height:12px;" />
                <span>New</span>
              </button>
            </div>
            <div style="overflow-y:auto;padding:0.25rem;display:flex;flex-direction:column;gap:2px;max-height:270px;">
              {sessions.value.length === 0 ? (
                <div style="padding:0.9rem;text-align:center;font-size:0.74rem;color:var(--text-secondary);">
                  No past conversations
                </div>
              ) : (
                sessions.value.slice(0, 20).map((s) => {
                  const isSel = s.id === activeSessionId.value;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick$={() => resumeSession(s.id)}
                      style={`width:100%;text-align:left;padding:0.42rem 0.55rem;border-radius:0.375rem;font-size:0.76rem;border:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:0.45rem;${
                        isSel
                          ? "background:var(--surface-3);font-weight:600;color:var(--text-primary);"
                          : "background:transparent;color:var(--text-secondary);"
                      }`}
                    >
                      <div style="display:flex;align-items:center;gap:0.4rem;overflow:hidden;flex:1;">
                        <SessionIcon session={s} isMobileOrTablet={false} />
                        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;">
                          {s.title || "Conversation"}
                        </span>
                      </div>
                      <span style="font-size:0.65rem;color:var(--text-secondary);flex-shrink:0;">
                        {fmtWhen(s.updated_at)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {isPty && ptyTabs.value.length > 0 && (
        <div style="display:flex;align-items:center;border-bottom:1px solid var(--border);background:var(--surface-2);height:30px;flex-shrink:0;">
          <PtyTabBar
            tabs={ptyTabs}
            activeTabId={activePtyTabId}
            onSelectTab$={$((id: string) => {
              const tab = ptyTabs.value.find((t) => t.id === id);
              if (!tab) return;
              activePtyTabId.value = id;
              const mode =
                `cli_terminal_${tab.cli === "antigravity" ? "antigravity" : tab.cli}` as NewChatMode;
              const mdl = tab.model || getDefaultModelForProvider(tab.provider);
              newChatMode.value = mode;
              activeProvider.value = tab.provider;
              activeModel.value = mdl;
              providerTab.value = tab.provider;
            })}
            onCloseTab$={$((id: string) => {
              stopTerminalSession(id).catch(() => {});
              const remaining = ptyTabs.value.filter((t) => t.id !== id);
              ptyTabs.value = remaining;
              if (remaining.length > 0) {
                const next = remaining[remaining.length - 1];
                activePtyTabId.value = next.id;
                newChatMode.value =
                  `cli_terminal_${next.cli === "antigravity" ? "antigravity" : next.cli}` as NewChatMode;
                activeProvider.value = next.provider;
                activeModel.value = next.model || getDefaultModelForProvider(next.provider);
                providerTab.value = next.provider;
              } else {
                activePtyTabId.value = "";
                newChatMode.value = "chat";
              }
            })}
            onAddTab$={$(() => {
              newChatMenuOpen.value = !newChatMenuOpen.value;
            })}
          />
        </div>
      )}

      {isPty && ptyTabs.value.length > 0 ? (
        <div style="display:flex;flex:1;min-height:0;flex-direction:column;">
          {ptyTabs.value.map((tab) => (
            <div
              key={tab.id}
              style={`display:${tab.id === activePtyTabId.value ? "flex" : "none"};flex:1;min-height:0;flex-direction:column;`}
            >
              <AgentTerminalPanel
                sessionId={tab.id}
                profileId={activeProfileId.value}
                cli={tab.cli}
                provider={tab.provider}
                onStop$={$(() => {
                  const remaining = ptyTabs.value.filter((t) => t.id !== tab.id);
                  ptyTabs.value = remaining;
                  if (remaining.length > 0) {
                    const next = remaining[remaining.length - 1];
                    activePtyTabId.value = next.id;
                  } else {
                    activePtyTabId.value = "";
                    newChatMode.value = "chat";
                  }
                })}
              />
            </div>
          ))}
        </div>
      ) : (
        <div class="ac-msgs">
          {messages.value.length === 0 && (
            <div style="padding:0.75rem;border:1px dashed var(--border);border-radius:0.5rem;font-size:0.78rem;color:var(--text-secondary);background:var(--surface-1);">
              Ask AI to refine this {props.artifactType} — e.g.{" "}
              <em>"make the selected heading stronger"</em>,{" "}
              <em>"improve Slide {props.currentSlideIndex + 1} using my note"</em>, or{" "}
              <em>"tighten the layout"</em>.
            </div>
          )}

          {messages.value.map((m, idx) => {
            const parsedUser = m.role === "user" ? formatUserMessageDisplay(m.content) : null;
            const copyText = parsedUser ? parsedUser.text : m.content;
            return (
              <div
                key={m.id}
                style={`display:flex;flex-direction:column;${m.role === "user" ? "align-items:flex-end;" : "align-items:flex-start;width:100%;"}`}
              >
                <div class={m.role === "user" ? "ac-msg ac-msg-user" : "ac-msg ac-msg-assistant"}>
                  {m.toolActions && m.toolActions.length > 0 && (
                    <div style="display:flex;flex-direction:column;gap:0.25rem;margin-bottom:0.35rem;">
                      {m.toolActions.map((ta) => (
                        <ToolResultCard key={ta.id} tool={ta} />
                      ))}
                    </div>
                  )}
                  {m.role === "user" && parsedUser ? (
                    <div style="display:flex;flex-direction:column;gap:0.2rem;word-break:break-word;overflow-wrap:anywhere;">
                      {parsedUser.scopeBadge && (
                        <span style="font-size:0.65rem;font-weight:700;opacity:0.7;letter-spacing:0.02em;">
                          {parsedUser.scopeBadge}
                        </span>
                      )}
                      <div style="white-space:pre-wrap;">{parsedUser.text}</div>
                    </div>
                  ) : m.content ? (
                    <MarkdownRenderer content={m.content} />
                  ) : isStreaming.value ? (
                    <span style="display:inline-flex;align-items:center;gap:0.35rem;color:var(--text-secondary);font-size:0.75rem;">
                      <LuLoader style="width:13px;height:13px;" /> Thinking…
                    </span>
                  ) : null}
                </div>

                {(m.role === "user" || (!isStreaming.value || idx < messages.value.length - 1)) && (
                  <div
                    style={`display:flex;align-items:center;gap:0.45rem;padding:2px 4px 0;font-size:0.66rem;color:var(--text-secondary);user-select:none;${
                      m.role === "user" ? "justify-content:flex-end;" : "justify-content:flex-start;"
                    }`}
                  >
                    <span>{fmtWhen(m.created_at)}</span>
                    <button
                      type="button"
                      onClick$={async () => {
                        try {
                          await navigator.clipboard.writeText(copyText || "");
                          copiedIndex.value = idx;
                          setTimeout(() => {
                            if (copiedIndex.value === idx) copiedIndex.value = null;
                          }, 1600);
                        } catch {
                          // ignore clipboard rejection
                        }
                      }}
                      title="Copy message"
                      style="background:none;border:none;color:var(--text-secondary);display:inline-flex;align-items:center;gap:0.22rem;cursor:pointer;padding:0 2px;font-size:0.66rem;"
                    >
                      {copiedIndex.value === idx ? (
                        <>
                          <LuCheck style="width:11px;height:11px;color:var(--success,#10b981);" />
                          <span style="color:var(--success,#10b981);">Copied</span>
                        </>
                      ) : (
                        <>
                          <LuCopy style="width:11px;height:11px;" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                    {m.role === "user" && (
                      <button
                        type="button"
                        onClick$={() => {
                          draft.value = parsedUser?.text || m.content;
                          textareaRef.value?.focus();
                        }}
                        title="Retry / Edit prompt"
                        style="background:none;border:none;color:var(--text-secondary);display:inline-flex;align-items:center;gap:0.22rem;cursor:pointer;padding:0 2px;font-size:0.66rem;"
                      >
                        <LuRotateCcw style="width:11px;height:11px;" />
                        <span>Retry</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>
      )}

      {statusNote.value && (
        <div style="padding:0.35rem 0.75rem;font-size:0.72rem;color:#ef4444;display:flex;align-items:center;gap:0.35rem;border-top:1px solid var(--border);background:var(--surface-2);">
          <LuAlertCircle style="width:13px;height:13px;flex-shrink:0;" />
          <span>{statusNote.value}</span>
        </div>
      )}

      <div class="ac-composer">
        <AgentComposerPopovers
          modelSwitcherOpen={modelSwitcherOpen}
          autoMenuOpen={autoMenuOpen}
          effortMenuOpen={effortMenuOpen}
          selectedProvider={activeProvider}
          selectedModel={activeModel}
          providerTab={providerTab}
          thinkingEnabled={thinkingEnabled}
          reasoningEffort={reasoningEffort}
          autoMode={autoMode}
          isCli={isCli}
          isCliOrPty={isCliOrPty}
          isPty={isPty}
          currentCliProvider={currentCliProvider}
          onSelectModel$={$((providerId: string, modelId: string) => {
            activeProvider.value = providerId;
            activeModel.value = modelId;
            const cfg = getModelReasoningConfig(modelId, providerId);
            if (cfg.supportsReasoning) {
              thinkingEnabled.value = true;
              reasoningEffort.value = cfg.defaultTier;
            }
            if (providerId.startsWith("cli") || modelId.startsWith("cli:")) {
              const curCache = getCachedCliStatus() || {};
              curCache[providerId] = {
                ...(curCache[providerId] || {
                  active_effort: reasoningEffort.value,
                  thinking_enabled: thinkingEnabled.value,
                  source_path: "",
                }),
                provider: providerId,
                model_id: modelId,
                active_model: getModelDisplayName(modelId),
              };
              setCachedCliStatus(curCache);
              setCliActiveModel(
                providerId,
                modelId,
                thinkingEnabled.value ? reasoningEffort.value : "off",
              ).catch(() => {});
            }
            modelSwitcherOpen.value = false;
          })}
          onSelectAutoMode$={$((mode: "auto" | "ask" | "off") => {
            autoMode.value = mode;
            autoMenuOpen.value = false;
          })}
          onSelectEffort$={$((effort: "low" | "medium" | "high" | "extra" | "max") => {
            reasoningEffort.value = effort;
            thinkingEnabled.value = true;
            effortMenuOpen.value = false;
            if (activeProvider.value.startsWith("cli") || activeModel.value.startsWith("cli:")) {
              setCliActiveModel(activeProvider.value, activeModel.value, effort).catch(() => {});
            }
          })}
          onToggleThinking$={$(() => {
            const nextVal = !thinkingEnabled.value;
            thinkingEnabled.value = nextVal;
            if (activeProvider.value.startsWith("cli") || activeModel.value.startsWith("cli:")) {
              setCliActiveModel(
                activeProvider.value,
                activeModel.value,
                nextVal ? reasoningEffort.value : "off",
              ).catch(() => {});
            }
          })}
        />

        {isCli || isPty ? (
          <CliCompose
            isSessionRunning={isPty && ptyTabs.value.length > 0}
            isPty={isPty}
            ptyCliLabel={
              newChatMode.value === "cli_terminal_claude"
                ? "Claude Code"
                : newChatMode.value === "cli_terminal_codex"
                  ? "Codex"
                  : "Antigravity"
            }
            inputValue={draft}
            isStreaming={isStreaming}
            attachedFile={attachedFile}
            fileInputId="artifact-agent-file-input"
            messagesEndRef={messagesEndRef}
            selectedModel={activeModel}
            selectedProvider={activeProvider}
            thinkingEnabled={thinkingEnabled}
            reasoningEffort={reasoningEffort}
            autoMode={autoMode}
            textareaRef={textareaRef}
            slashMenuOpen={slashMenuOpen}
            slashTab={slashTab}
            onSelectCommand$={$((slash: string) => {
              draft.value = slash + " ";
              slashMenuOpen.value = false;
            })}
            onToggleSlash$={$(() => {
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
              if (modelSwitcherOpen.value) {
                providerTab.value = currentCliProvider || activeProvider.value;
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
            onSend$={$(() => {
              const txt = draft.value;
              if (!txt.trim()) return;
              draft.value = "";
              if (textareaRef.value) textareaRef.value.style.height = "auto";
              sendMessageInternal(txt);
            })}
            onStop$={$(async () => {
              if (activeSessionId.value) {
                await stopChatSession(activeSessionId.value).catch(() => {});
              }
              isStreaming.value = false;
            })}
            onInput$={$((v: string) => {
              draft.value = v;
            })}
            onAutoDetectDomain$={$(() => {})}
            onClearFile$={$(() => {
              attachedFile.value = null;
            })}
            onFileChange$={$((e: Event) => {
              const file = (e.target as HTMLInputElement).files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                attachedFile.value = {
                  name: file.name,
                  type: file.type,
                  previewUrl: file.type.startsWith("image/") ? String(reader.result || "") : undefined,
                  dataBase64: typeof reader.result === "string" ? reader.result : undefined,
                };
              };
              reader.readAsDataURL(file);
            })}
          />
        ) : (
          <div class="agent-input-container">
            <ChatCompose
              inputValue={draft}
              isStreaming={isStreaming}
              attachedFile={attachedFile}
              fileInputId="artifact-agent-file-input"
              messagesEndRef={messagesEndRef}
              selectedModel={activeModel}
              selectedProvider={activeProvider}
              thinkingEnabled={thinkingEnabled}
              reasoningEffort={reasoningEffort}
              autoMode={autoMode}
              textareaRef={textareaRef}
              slashMenuOpen={slashMenuOpen}
              slashTab={slashTab}
              onSelectCommand$={$((slash: string) => {
                draft.value = slash + " ";
                slashMenuOpen.value = false;
              })}
              onToggleSlash$={$(() => {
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
                if (modelSwitcherOpen.value) {
                  providerTab.value = findProviderForModel(activeModel.value) || activeProvider.value;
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
              onSend$={$(() => {
                const txt = draft.value;
                if (!txt.trim()) return;
                draft.value = "";
                if (textareaRef.value) textareaRef.value.style.height = "auto";
                sendMessageInternal(txt);
              })}
              onStop$={$(async () => {
                if (activeSessionId.value) {
                  await stopChatSession(activeSessionId.value).catch(() => {});
                }
                isStreaming.value = false;
              })}
              onInput$={$((v: string) => {
                draft.value = v;
              })}
              onAutoDetectDomain$={$(() => {})}
              onClearFile$={$(() => {
                attachedFile.value = null;
              })}
            />
          </div>
        )}

        <input
          id="artifact-agent-file-input"
          type="file"
          accept="image/*,application/pdf,.csv,.txt"
          style="display:none;"
          onChange$={(e) => {
            const file = (e.target as HTMLInputElement).files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              attachedFile.value = {
                name: file.name,
                type: file.type,
                previewUrl: file.type.startsWith("image/") ? String(reader.result || "") : undefined,
                dataBase64: typeof reader.result === "string" ? reader.result : undefined,
              };
            };
            reader.readAsDataURL(file);
          }}
        />
      </div>
    </div>
  );
});

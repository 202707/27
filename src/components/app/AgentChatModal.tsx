// src/components/app/AgentChatModal.tsx
// In-app Agent Chat UI with real-time token streaming and visual tool action cards.
// Supports multi-provider AI model selection with @lobehub/icons logos.

import {
  component$,
  useSignal,
  useVisibleTask$,
  $,
  PropFunction,
} from "@builder.io/qwik";
import {
  LuBot,
  LuX,
  LuSend,
  LuPlus,
  LuSquare,
  LuPackage,
  LuFileText,
  LuUserCheck,
  LuPenTool,
  LuLayers,
  LuSparkles,
  LuAlertCircle,
  LuCheckCircle2,
  LuChevronDown,
  LuCheck,
  LuCopy,
  LuRotateCcw,
  LuZap,
  LuShield,
  LuMessageSquare,
  LuUsers,
} from "@qwikest/icons/lucide";
import { invoke } from "@tauri-apps/api/core";
import { listen, UnlistenFn } from "@tauri-apps/api/event";
import { ProviderIcon } from "~/components/common/ProviderIcon";
import {
  startChatSession,
  listChatSessions,
  getChatHistory,
  sendChatMessage,
  stopChatSession,
} from "~/lib/ipc";
import type {
  ChatSession,
  ChatMessage,
  ChatTokenPayload,
  ChatToolCallPayload,
  ChatDonePayload,
  ChatErrorPayload,
} from "~/lib/types";

interface AgentChatModalProps {
  isOpen: boolean;
  onClose$: PropFunction<() => void>;
}

interface UiToolAction {
  id: string;
  tool: string;
  args?: any;
  result?: any;
  status: "executing" | "completed" | "failed";
}

interface UiMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  toolActions?: UiToolAction[];
  created_at: number;
}

import { useLocation } from "@builder.io/qwik-city";
import { useAppContext } from "~/lib/app-context";
import {
  AGENT_PROVIDER_OPTIONS as MODAL_PROVIDER_OPTIONS,
  AGENT_MODEL_OPTIONS as MODAL_MODEL_OPTIONS,
  getModelDisplayName,
  findProviderForModel,
  detectDefaultAiConnection,
  fetchAndApplyLivePricing,
  getCachedSessionMessages,
  setCachedSessionMessages,
} from "~/lib/agent-config";
import {
  detectDomainFromCommand,
  detectDomainFromRoute,
  resolveDefaultDomain,
} from "~/components/agents";

const MODAL_DOMAIN_OPTIONS = [
  { id: "all", name: "All Apps", shortName: "All Apps" },
  { id: "shop", name: "Shop & Stock", shortName: "Shop" },
  { id: "crm", name: "CRM & Leads", shortName: "CRM" },
  { id: "content", name: "Content & Blog", shortName: "CMS" },
];

const getModalDomainIcon = (id: string) => {
  switch (id) {
    case "shop":
      return LuPackage;
    case "crm":
      return LuUsers;
    case "content":
      return LuFileText;
    default:
      return LuLayers;
  }
};

export const AgentChatModal = component$<AgentChatModalProps>(({ isOpen, onClose$ }) => {
  const appCtx = useAppContext();
  const loc = useLocation();
  const sessions = useSignal<ChatSession[]>([]);
  const currentSessionId = useSignal<string | null>(null);
  const selectedDomain = useSignal<string>("all");
  const domainDropdownOpen = useSignal(false);
  const selectedProvider = useSignal<string>("gemini");
  const selectedModel = useSignal<string>("gemini-3.1-flash-lite");
  const providerTab = useSignal<string>("gemini");
  const modelSwitcherOpen = useSignal(false);
  const autoMode = useSignal<"auto" | "ask" | "off">("auto");
  const autoMenuOpen = useSignal(false);
  const copiedMsgId = useSignal<string | null>(null);
  const messages = useSignal<UiMessage[]>([]);
  const inputValue = useSignal("");
  const isStreaming = useSignal(false);
  const currentRequestId = useSignal<string | null>(null);
  const streamingText = useSignal("");
  const activeToolActions = useSignal<UiToolAction[]>([]);
  const errorBanner = useSignal("");
  const messagesEndRef = useSignal<HTMLDivElement>();
  const inputRef = useSignal<HTMLInputElement>();

  const scrollToBottom = $(() => {
    if (messagesEndRef.value) {
      messagesEndRef.value.scrollIntoView({ behavior: "smooth" });
    }
  });

  const loadSessions = $(async () => {
    try {
      const list = await listChatSessions();
      sessions.value = list;
      if (list.length > 0 && !currentSessionId.value) {
        await selectSession(list[0].id);
      } else if (list.length === 0) {
        await handleNewChat();
      } else if (currentSessionId.value) {
        await selectSession(currentSessionId.value);
      }
    } catch (err: any) {
      console.error("Failed to load chat sessions:", err);
    }
  });

  const selectSession = $((sessionId: string) => {
    currentSessionId.value = sessionId;
    errorBanner.value = "";

    const sess = sessions.value.find((s) => s.id === sessionId);
    if (sess && sess.model) {
      selectedModel.value = sess.model;
      selectedProvider.value = sess.provider || findProviderForModel(sess.model);
      providerTab.value = selectedProvider.value;
    }

    // 0ms Instant In-Memory Cache Hit
    const cached = getCachedSessionMessages(sessionId);
    if (cached && Array.isArray(cached)) {
      messages.value = cached;
      setTimeout(scrollToBottom, 20);
    }

    // Fetch fresh history in background
    getChatHistory(sessionId).then((history) => {
      const mapped = history.map((m: ChatMessage) => {
        let toolsList: UiToolAction[] | undefined;
        if (m.tool_calls_json) {
          try {
            const parsed = JSON.parse(m.tool_calls_json);
            if (Array.isArray(parsed)) {
              toolsList = parsed.map((item) => ({
                id: item.id || String(Math.random()),
                tool: item.tool,
                result: item.result,
                status: "completed",
              }));
            }
          } catch {
            // ignore invalid tools json
          }
        }
        return {
          id: m.id,
          role: m.role,
          content: m.content,
          toolActions: toolsList,
          created_at: m.created_at,
        };
      });

      // Update in-memory session cache
      setCachedSessionMessages(sessionId, mapped);

      // Only update UI if user is still on this session
      if (currentSessionId.value === sessionId) {
        messages.value = mapped;
        setTimeout(scrollToBottom, 40);
      }
    }).catch((err: any) => {
      console.error("Failed to load chat history:", err);
      if (!cached) {
        errorBanner.value = typeof err === "string" ? err : err.message || "Failed to load chat history";
      }
    });
  });

  const handleNewChat = $(async () => {
    try {
      if (!selectedModel.value) {
        try {
          const conns: any = await invoke("list_connections");
          if (Array.isArray(conns) && conns.length > 0) {
            const def = detectDefaultAiConnection(conns);
            selectedProvider.value = def.provider;
            selectedModel.value = def.model;
            providerTab.value = def.provider;
            localStorage.setItem("bk-agent-provider", def.provider);
            localStorage.setItem("bk-agent-model", def.model);
          }
        } catch (e) {
          console.warn("Could not load connection defaults for new chat:", e);
        }
      }

      const newSession = await startChatSession(
        undefined,
        undefined,
        undefined,
        selectedModel.value,
        selectedProvider.value
      );
      sessions.value = [newSession, ...sessions.value];
      currentSessionId.value = newSession.id;
      messages.value = [];
      errorBanner.value = "";
    } catch (err: any) {
      console.error("Failed to start new chat session:", err);
      errorBanner.value = typeof err === "string" ? err : err.message || "Failed to start new session";
    }
  });

  const handleSelectModel = $((providerId: string, modelId: string) => {
    selectedProvider.value = providerId;
    selectedModel.value = modelId;
    providerTab.value = providerId;
    localStorage.setItem("bk-agent-provider", providerId);
    localStorage.setItem("bk-agent-model", modelId);
    localStorage.setItem("bk-agent-model-manual", "true");
    modelSwitcherOpen.value = false;
  });

  const handleCopy = $((msgId: string, text: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      copiedMsgId.value = msgId;
      setTimeout(() => {
        if (copiedMsgId.value === msgId) {
          copiedMsgId.value = null;
        }
      }, 1500);
    }
  });

  const handleRetry = $((text: string) => {
    inputValue.value = text;
    if (inputRef.value) {
      inputRef.value.focus();
    }
  });

  // Setup Tauri event listeners for real-time streaming
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    let unlistenToken: UnlistenFn | undefined;
    let unlistenTool: UnlistenFn | undefined;
    let unlistenDone: UnlistenFn | undefined;
    let unlistenError: UnlistenFn | undefined;

    const setupListeners = async () => {
      unlistenToken = await listen<ChatTokenPayload>("chat-token", (event) => {
        if (event.payload.session_id === currentSessionId.value) {
          streamingText.value += event.payload.token;
          scrollToBottom();
        }
      });

      unlistenTool = await listen<ChatToolCallPayload>("chat-tool-call", (event) => {
        if (event.payload.session_id === currentSessionId.value) {
          const payload = event.payload;
          const existingIdx = activeToolActions.value.findIndex((t) => t.id === payload.tool_id);
          if (existingIdx >= 0) {
            const updated = [...activeToolActions.value];
            updated[existingIdx] = {
              id: payload.tool_id,
              tool: payload.tool_name,
              args: payload.args,
              result: payload.result,
              status: payload.status,
            };
            activeToolActions.value = updated;
          } else {
            activeToolActions.value = [
              ...activeToolActions.value,
              {
                id: payload.tool_id,
                tool: payload.tool_name,
                args: payload.args,
                result: payload.result,
                status: payload.status,
              },
            ];
          }
          scrollToBottom();
        }
      });

      unlistenDone = await listen<ChatDonePayload>("chat-done", (event) => {
        if (event.payload.session_id === currentSessionId.value) {
          const finishedAssistantMessage: UiMessage = {
            id: "msg_" + Math.random().toString(36).substring(2, 9),
            role: "assistant",
            content: event.payload.content || streamingText.value,
            toolActions: activeToolActions.value.length > 0 ? [...activeToolActions.value] : undefined,
            created_at: Date.now() / 1000,
          };

          const updated = [...messages.value, finishedAssistantMessage];
          messages.value = updated;
          setCachedSessionMessages(event.payload.session_id, updated);
          streamingText.value = "";
          activeToolActions.value = [];
          isStreaming.value = false;
          currentRequestId.value = null;
          scrollToBottom();
        }
      });

      unlistenError = await listen<ChatErrorPayload>("chat-error", (event) => {
        if (event.payload.session_id === currentSessionId.value) {
          errorBanner.value = event.payload.error;
          isStreaming.value = false;
          currentRequestId.value = null;
          streamingText.value = "";
        }
      });
    };

    setupListeners();

    cleanup(() => {
      unlistenToken?.();
      unlistenTool?.();
      unlistenDone?.();
      unlistenError?.();
    });
  });

  // Load preferences and sessions on open
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track, cleanup }) => {
    track(() => isOpen);
    if (isOpen) {
      const syncModalConnectionDefaults = async () => {
        const isManual = localStorage.getItem("bk-agent-model-manual") === "true";
        const savedModel = localStorage.getItem("bk-agent-model");
        const savedProvider = localStorage.getItem("bk-agent-provider");

        if (isManual && savedModel) {
          selectedModel.value = savedModel;
          selectedProvider.value = savedProvider || findProviderForModel(savedModel);
          providerTab.value = selectedProvider.value;
          return;
        }

        try {
          const conns: any[] = await invoke("list_connections");
          if (Array.isArray(conns) && conns.length > 0) {
            const def = detectDefaultAiConnection(conns);
            selectedProvider.value = def.provider;
            selectedModel.value = def.model;
            providerTab.value = def.provider;
            localStorage.setItem("bk-agent-provider", def.provider);
            localStorage.setItem("bk-agent-model", def.model);
            return;
          }
        } catch {
          // ignore connection load error
        }

        if (savedModel) {
          selectedModel.value = savedModel;
          selectedProvider.value = savedProvider || findProviderForModel(savedModel);
          providerTab.value = selectedProvider.value;
        }
      };

      syncModalConnectionDefaults();

      const handleConnectionUpdate = (e: Event) => {
        const customEvent = e as CustomEvent<{ provider: string; model: string }>;
        if (customEvent.detail && customEvent.detail.provider && customEvent.detail.model) {
          selectedProvider.value = customEvent.detail.provider;
          selectedModel.value = customEvent.detail.model;
          providerTab.value = customEvent.detail.provider;
        } else {
          syncModalConnectionDefaults();
        }
      };

      const handleStorage = (e: StorageEvent) => {
        if (e.key === "bk-agent-provider" || e.key === "bk-agent-model") {
          syncModalConnectionDefaults();
        }
      };

      window.addEventListener("bk-ai-connection-updated", handleConnectionUpdate);
      window.addEventListener("storage", handleStorage);

      const routeDomain = detectDomainFromRoute(loc.url.pathname);
      if (routeDomain) {
        selectedDomain.value = routeDomain;
      } else {
        selectedDomain.value = resolveDefaultDomain(appCtx.installedApps.value, loc.url.pathname);
      }
      fetchAndApplyLivePricing().catch(() => {});
      loadSessions();

      cleanup(() => {
        window.removeEventListener("bk-ai-connection-updated", handleConnectionUpdate);
        window.removeEventListener("storage", handleStorage);
      });
    }
  });

  const handleSendMessage = $(async () => {
    const text = inputValue.value.trim();
    if (!text || isStreaming.value || !currentSessionId.value) return;

    errorBanner.value = "";
    inputValue.value = "";

    // Add user message to UI immediately
    const userMsg: UiMessage = {
      id: "usr_" + Math.random().toString(36).substring(2, 9),
      role: "user",
      content: text,
      created_at: Date.now() / 1000,
    };
    const updatedMessages = [...messages.value, userMsg];
    messages.value = updatedMessages;
    setCachedSessionMessages(currentSessionId.value, updatedMessages);

    // Reset stream signals
    streamingText.value = "";
    activeToolActions.value = [];
    isStreaming.value = true;
    const reqId = "req_" + Math.random().toString(36).substring(2, 11);
    currentRequestId.value = reqId;
    setTimeout(scrollToBottom, 50);

    try {
      await sendChatMessage(
        currentSessionId.value,
        text,
        reqId,
        selectedProvider.value,
        selectedModel.value,
        selectedDomain.value
      );
    } catch (err: any) {
      console.error("sendChatMessage error:", err);
      errorBanner.value = typeof err === "string" ? err : err.message || "Failed to send message";
      isStreaming.value = false;
      currentRequestId.value = null;
    }
  });

  const handleStop = $(async () => {
    if (currentRequestId.value) {
      try {
        await stopChatSession(currentRequestId.value);
      } catch (err) {
        console.error("Failed to stop chat:", err);
      }
      isStreaming.value = false;
      currentRequestId.value = null;
    }
  });

  if (!isOpen) return null;

  const currentModelsList = MODAL_MODEL_OPTIONS[providerTab.value] || MODAL_MODEL_OPTIONS["openrouter"];

  return (
    <div class="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div
        class="relative w-full max-w-5xl h-[88vh] bg-[var(--surface-1)] border border-[var(--border)] rounded-2xl shadow-2xl flex flex-col md:flex-row overflow-hidden"
        style="background: var(--surface-1);"
      >
        {/* Left Sidebar (Sessions) */}
        <div class="hidden md:flex flex-col w-64 border-r border-[var(--border)] bg-[var(--surface-2)] p-4 shrink-0">
          <div class="flex items-center justify-between mb-4">
            <div class="flex items-center gap-2">
              <div class="w-7 h-7 rounded-lg bg-indigo-500/15 flex items-center justify-center text-indigo-500">
                <LuBot class="w-4 h-4" />
              </div>
              <span class="font-semibold text-sm text-[var(--text-primary)]">Agent Chat</span>
            </div>
            <button
              onClick$={handleNewChat}
              title="New Conversation"
              class="p-1.5 rounded-lg hover:bg-[var(--surface-3)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
            >
              <LuPlus class="w-4 h-4" />
            </button>
          </div>

          <div class="flex-1 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
            {sessions.value.map((s) => {
              const isSelected = s.id === currentSessionId.value;
              return (
                <button
                  key={s.id}
                  onClick$={() => selectSession(s.id)}
                  class={`w-full text-left px-3 py-2.5 rounded-lg text-xs font-medium transition-all flex items-center gap-2 truncate cursor-pointer ${
                    isSelected
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-[var(--text-secondary)] hover:bg-[var(--surface-3)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <LuBot class="w-3.5 h-3.5 shrink-0" />
                  <span class="truncate">{s.title || "Conversation"}</span>
                </button>
              );
            })}
          </div>

          {/* Sidebar Footer with Active Provider Logo */}
          <div class="pt-3 border-t border-[var(--border)] flex items-center justify-between text-[11px] text-[var(--text-tertiary)]">
            <div class="flex items-center gap-1.5 overflow-hidden">
              <ProviderIcon provider={selectedProvider.value} size="0.95rem" />
              <span class="truncate text-[var(--text-secondary)] font-medium">
                {getModelDisplayName(selectedModel.value)}
              </span>
            </div>
            <span class="flex items-center gap-1 shrink-0">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse" />
              BYODB
            </span>
          </div>
        </div>

        {/* Main Chat Area */}
        <div class="flex-1 flex flex-col h-full bg-[var(--surface-1)] relative">
          {/* Top Bar */}
          <div class="flex items-center justify-between px-4 py-3 border-b border-[var(--border)] bg-[var(--surface-1)]">
            <div class="flex items-center gap-3">
              <div class="md:hidden flex items-center gap-2">
                <button
                  onClick$={handleNewChat}
                  class="p-1.5 rounded-lg bg-[var(--surface-2)] text-[var(--text-secondary)]"
                >
                  <LuPlus class="w-4 h-4" />
                </button>
              </div>
              <div>
                <h3 class="font-semibold text-sm text-[var(--text-primary)] flex items-center gap-2">
                  <LuSparkles class="w-4 h-4 text-indigo-500" />
                  Autonomous Business Agent
                </h3>
                <p class="text-[11px] text-[var(--text-tertiary)]">
                  Inventory · Invoicing · CRM · CMS Content
                </p>
              </div>
            </div>

            <div class="flex items-center gap-2">
              {/* Domain Selector Dropdown (No Fill, Stroke Only) */}
              <div class="relative">
                <button
                  type="button"
                  onClick$={() => {
                    domainDropdownOpen.value = !domainDropdownOpen.value;
                    modelSwitcherOpen.value = false;
                  }}
                  class="h-7 px-2.5 rounded-lg bg-transparent border border-[var(--border)] hover:border-indigo-500/50 text-[var(--text-primary)] inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer transition-colors"
                  title="Filter agent domain"
                >
                  {(() => {
                    const currentDomain = MODAL_DOMAIN_OPTIONS.find((d) => d.id === selectedDomain.value) || MODAL_DOMAIN_OPTIONS[0];
                    const CurrentIcon = getModalDomainIcon(currentDomain.id);
                    return (
                      <>
                        <CurrentIcon class="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                        <span>{currentDomain.shortName}</span>
                      </>
                    );
                  })()}
                  <LuChevronDown class="w-3 h-3 text-[var(--text-secondary)] opacity-60" />
                </button>

                {domainDropdownOpen.value && (
                  <div class="absolute right-0 top-[calc(100%+6px)] w-44 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg shadow-xl z-50 p-1 flex flex-col gap-0.5 animate-fadeIn">
                    {MODAL_DOMAIN_OPTIONS.map((d) => {
                      const isSelected = d.id === selectedDomain.value;
                      const Icon = getModalDomainIcon(d.id);
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick$={() => {
                            selectedDomain.value = d.id;
                            localStorage.setItem("bk-agent-domain", d.id);
                            domainDropdownOpen.value = false;
                          }}
                          class={`w-full text-left px-2.5 py-1.5 rounded-md text-xs border-none cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                            isSelected
                              ? "bg-[var(--surface-3)] font-semibold text-[var(--text-primary)]"
                              : "bg-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-3)]/60 hover:text-[var(--text-primary)]"
                          }`}
                        >
                          <div class="flex items-center gap-2 min-w-0">
                            <Icon class="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                            <span class="truncate">{d.name}</span>
                          </div>
                          {isSelected && <LuCheck class="w-3.5 h-3.5 text-indigo-500 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                onClick$={onClose$}
                class="p-1.5 rounded-lg hover:bg-[var(--surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <LuX class="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Error Banner */}
          {errorBanner.value && (
            <div class="px-4 py-2 bg-red-500/10 border-b border-red-500/20 text-red-500 text-xs flex items-center gap-2">
              <LuAlertCircle class="w-4 h-4 shrink-0" />
              <span>{errorBanner.value}</span>
            </div>
          )}

          {/* Messages Stream */}
          <div class="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 custom-scrollbar">
            {messages.value.length === 0 && !isStreaming.value && (
              <div class="h-full flex flex-col items-center justify-center text-center p-6 space-y-4 max-w-md mx-auto">
                <div class="w-12 h-12 rounded-2xl bg-indigo-500/10 flex items-center justify-center text-indigo-500 shadow-inner">
                  <LuBot class="w-6 h-6" />
                </div>
                <div>
                  <h4 class="font-semibold text-sm text-[var(--text-primary)]">What can I do for you today?</h4>
                  <p class="text-xs text-[var(--text-secondary)] mt-1">
                    Ask me to manage your business operations directly in plain language.
                  </p>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full pt-2">
                  {[
                    "Add 50 units of SKU-1042",
                    "Check stock levels for all items",
                    "Create invoice for Acme for $350",
                    "Add new lead Alex (alex@co.com)",
                  ].map((chip) => (
                    <button
                      key={chip}
                      onClick$={() => {
                        inputValue.value = chip;
                      }}
                      class="text-left p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all cursor-pointer"
                    >
                      "{chip}"
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.value.map((msg) => (
              <div
                key={msg.id}
                class={`flex flex-col group ${msg.role === "user" ? "items-end" : "items-start w-full"}`}
              >
                {msg.role === "user" ? (
                  <div class="flex flex-col items-end max-w-[80%]">
                    <div
                      class="rounded-xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed border border-[var(--border)] text-[var(--text-primary)] shadow-sm whitespace-pre-wrap"
                      style="background: var(--surface-1); color: var(--text-primary);"
                    >
                      {msg.content}
                    </div>

                    {/* User Action Buttons: Copy + Retry */}
                    <div class="flex items-center gap-1 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick$={() => handleCopy(msg.id, msg.content)}
                        title={copiedMsgId.value === msg.id ? "Copied!" : "Copy message"}
                        class="p-1 rounded text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)] transition-colors cursor-pointer"
                      >
                        {copiedMsgId.value === msg.id ? (
                          <LuCheck class="w-3 h-3 text-emerald-500" />
                        ) : (
                          <LuCopy class="w-3 h-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick$={() => handleRetry(msg.content)}
                        title="Retry message"
                        class="p-1 rounded text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)] transition-colors cursor-pointer"
                      >
                        <LuRotateCcw class="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div class="w-full bg-transparent border-none shadow-none text-xs sm:text-sm leading-relaxed text-[var(--text-primary)]">
                    <MarkdownRenderer content={msg.content} />

                    {/* Render executed tool actions */}
                    {msg.toolActions && msg.toolActions.length > 0 && (
                      <div class="mt-2.5 space-y-2">
                        {msg.toolActions.map((tool) => (
                          <ToolResultCard key={tool.id} tool={tool} />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {/* In-flight streaming message */}
            {isStreaming.value && (
              <div class="w-full bg-transparent border-none shadow-none text-xs sm:text-sm leading-relaxed text-[var(--text-primary)]">
                {streamingText.value ? (
                  <MarkdownRenderer content={streamingText.value} />
                ) : (
                  <div class="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                    <span class="inline-block animate-spin w-3.5 h-3.5 border-2 border-indigo-500 border-t-transparent rounded-full" />
                    <span>Thinking & evaluating tools...</span>
                  </div>
                )}

                {activeToolActions.value.length > 0 && (
                  <div class="mt-2.5 space-y-2">
                    {activeToolActions.value.map((tool) => (
                      <ToolResultCard key={tool.id} tool={tool} />
                    ))}
                  </div>
                )}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Model Switcher Popover (Opens Bottom-Up Above Model Pill) */}
          {modelSwitcherOpen.value && (
            <div
              class="absolute left-4 bottom-[72px] w-80 bg-[var(--surface-2)] border border-[var(--border)] rounded-xl shadow-2xl z-50 overflow-hidden flex flex-col animate-fadeIn"
            >
              {/* Provider Selection Tabs with @lobehub/icons Logos */}
              <div class="flex p-2 gap-2 bg-[var(--surface-1)] border-b border-[var(--border)] overflow-x-auto custom-scrollbar items-center">
                {MODAL_PROVIDER_OPTIONS.map((p) => {
                  const isActive = providerTab.value === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick$={() => (providerTab.value = p.id)}
                      class={`px-2.5 py-1.5 rounded-lg text-xs font-medium border-none cursor-pointer transition-all flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                        isActive
                          ? "bg-[var(--surface-3)] text-[var(--text-primary)] shadow-sm font-semibold"
                          : "bg-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-3)]/60 hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <ProviderIcon provider={p.id} size="0.875rem" />
                      <span>{p.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Models List for Selected Provider */}
              <div class="overflow-y-auto p-1.5 flex flex-col gap-1 max-h-60 custom-scrollbar">
                {currentModelsList.map((m) => {
                  const isSelected = selectedModel.value === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick$={() => handleSelectModel(providerTab.value, m.id)}
                      class={`w-full text-left p-2 rounded-lg border cursor-pointer flex items-center justify-between gap-2 transition-all ${
                        isSelected
                          ? "border-transparent bg-[var(--surface-3)] text-[var(--text-primary)] font-medium"
                          : "border-transparent bg-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-3)]/60 hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <div class="flex items-center gap-2 min-w-0 flex-1">
                        <ProviderIcon provider={m.provider || providerTab.value} size="1.125rem" />
                        <div class="flex flex-col min-w-0 flex-1">
                          <div class="flex items-center gap-1.5">
                            <span class="text-xs font-medium text-[var(--text-primary)] truncate">
                              {m.name}
                            </span>
                            {m.badge && (
                              <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[var(--surface-1)] border border-[var(--border)] text-[var(--text-secondary)]">
                                {m.badge}
                              </span>
                            )}
                          </div>
                          <span class="font-mono text-[10px] text-[var(--text-tertiary)] truncate">
                            {m.id}
                          </span>
                        </div>
                      </div>

                      <div class="flex items-center gap-1.5 shrink-0">
                        {m.price && (
                          <span class="text-[10px] text-[var(--text-tertiary)] font-mono">
                            {m.price}
                          </span>
                        )}
                        {isSelected && (
                          <LuCheck class="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Auto Mode Tool Selector Popover */}
          {autoMenuOpen.value && (
            <div
              class="absolute left-40 bottom-[72px] w-52 bg-[var(--surface-2)] border border-[var(--border)] rounded-xl shadow-2xl z-50 p-1 flex flex-col gap-0.5 animate-fadeIn"
            >
              <div class="px-2 py-1 text-[10px] font-semibold text-[var(--text-tertiary)] uppercase tracking-wider">
                Tool Execution Mode
              </div>
              <button
                type="button"
                onClick$={() => {
                  autoMode.value = "auto";
                  autoMenuOpen.value = false;
                }}
                class={`w-full text-left px-2.5 py-1.5 rounded-md text-xs border-none cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                  autoMode.value === "auto"
                    ? "bg-[var(--surface-3)] font-semibold text-emerald-500"
                    : "bg-transparent text-[var(--text-primary)] hover:bg-[var(--surface-3)]/60"
                }`}
              >
                <div class="flex items-center gap-2">
                  <LuZap class="w-3.5 h-3.5 text-emerald-500" />
                  <span>Auto Execute</span>
                </div>
                {autoMode.value === "auto" && <LuCheck class="w-3 h-3" />}
              </button>
              <button
                type="button"
                onClick$={() => {
                  autoMode.value = "ask";
                  autoMenuOpen.value = false;
                }}
                class={`w-full text-left px-2.5 py-1.5 rounded-md text-xs border-none cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                  autoMode.value === "ask"
                    ? "bg-[var(--surface-3)] font-semibold text-amber-500"
                    : "bg-transparent text-[var(--text-primary)] hover:bg-[var(--surface-3)]/60"
                }`}
              >
                <div class="flex items-center gap-2">
                  <LuShield class="w-3.5 h-3.5 text-amber-500" />
                  <span>Ask Before Run</span>
                </div>
                {autoMode.value === "ask" && <LuCheck class="w-3 h-3" />}
              </button>
              <button
                type="button"
                onClick$={() => {
                  autoMode.value = "off";
                  autoMenuOpen.value = false;
                }}
                class={`w-full text-left px-2.5 py-1.5 rounded-md text-xs border-none cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                  autoMode.value === "off"
                    ? "bg-[var(--surface-3)] font-semibold text-[var(--text-primary)]"
                    : "bg-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-3)]/60 hover:text-[var(--text-primary)]"
                }`}
              >
                <div class="flex items-center gap-2">
                  <LuMessageSquare class="w-3.5 h-3.5" />
                  <span>Chat Only</span>
                </div>
                {autoMode.value === "off" && <LuCheck class="w-3 h-3" />}
              </button>
            </div>
          )}

          {/* Input Box & Toolbar */}
          <div class="p-3 sm:p-4 border-t border-[var(--border)] bg-[var(--surface-1)]">
            <div class="bg-[var(--surface-2)] border border-[var(--border)] rounded-xl focus-within:ring-2 focus-within:ring-indigo-500/50 p-2 transition-all flex flex-col gap-2">
              <form
                preventdefault:submit
                onSubmit$={handleSendMessage}
                class="relative flex items-center"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={inputValue.value}
                  onInput$={(e) => {
                    const target = e.target as HTMLInputElement;
                    inputValue.value = target.value;
                    const d = detectDomainFromCommand(target.value);
                    if (d && selectedDomain.value !== d) {
                      selectedDomain.value = d;
                      try {
                        localStorage.setItem("bk-agent-domain", d);
                      } catch {
                        // ignore storage error
                      }
                    }
                  }}
                  placeholder="Message your agent (e.g. 'Add 20 units of SKU-1042 and invoice Acme')..."
                  disabled={isStreaming.value}
                  class="flex-1 bg-transparent border-none px-2 py-1 text-xs sm:text-sm text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none"
                />

                {isStreaming.value ? (
                  <button
                    type="button"
                    onClick$={handleStop}
                    class="p-2 rounded-lg bg-red-500 hover:bg-red-600 text-white font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <LuSquare class="w-3.5 h-3.5 fill-white" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!inputValue.value.trim()}
                    class="p-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white transition-all cursor-pointer shrink-0"
                  >
                    <LuSend class="w-4 h-4" />
                  </button>
                )}
              </form>

              {/* Bottom Toolbar Pills */}
              <div class="flex items-center justify-between pt-1 border-t border-[var(--border)]/60 text-xs">
                <div class="flex items-center gap-2">
                  {/* Model Selector Pill with Crisp Provider Icon */}
                  <button
                    type="button"
                    onClick$={() => {
                      modelSwitcherOpen.value = !modelSwitcherOpen.value;
                      autoMenuOpen.value = false;
                      domainDropdownOpen.value = false;
                    }}
                    title="Switch AI Model & Provider"
                    class="h-6 px-2 rounded-md bg-[var(--surface-3)] border border-[var(--border)] hover:border-indigo-500/50 text-[var(--text-primary)] inline-flex items-center gap-1.5 text-[11px] font-medium cursor-pointer transition-colors"
                  >
                    <ProviderIcon provider={selectedProvider.value} size="0.875rem" />
                    <span class="max-w-[130px] truncate">
                      {getModelDisplayName(selectedModel.value)}
                    </span>
                    <LuChevronDown class="w-3 h-3 text-[var(--text-secondary)] opacity-60" />
                  </button>

                  {/* Auto Tools Dropdown */}
                  <button
                    type="button"
                    onClick$={() => {
                      autoMenuOpen.value = !autoMenuOpen.value;
                      modelSwitcherOpen.value = false;
                      domainDropdownOpen.value = false;
                    }}
                    title="Switch tool execution mode"
                    class={`h-6 px-2 rounded-md border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      autoMode.value === "auto"
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-500"
                        : autoMode.value === "ask"
                        ? "bg-amber-500/10 border-amber-500/30 text-amber-500"
                        : "bg-[var(--surface-3)] border-[var(--border)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {autoMode.value === "auto" ? (
                      <LuZap class="w-3 h-3" />
                    ) : autoMode.value === "ask" ? (
                      <LuShield class="w-3 h-3" />
                    ) : (
                      <LuMessageSquare class="w-3 h-3" />
                    )}
                    <span>
                      {autoMode.value === "auto" ? "Auto" : autoMode.value === "ask" ? "Ask First" : "Chat Only"}
                    </span>
                    <LuChevronDown class="w-3 h-3 opacity-60" />
                  </button>
                </div>

                <div class="text-[10px] text-[var(--text-tertiary)] font-mono hidden sm:block">
                  Press Enter to send
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

// ── Tool Result Visual Card ───────────────────────────────────────────────────

const ToolResultCard = component$<{ tool: UiToolAction }>(({ tool }) => {
  const isCompleted = tool.status === "completed";
  const isExecuting = tool.status === "executing";
  const isFailed = tool.status === "failed";

  const getToolIcon = () => {
    switch (tool.tool) {
      case "inventory_receive_purchase_invoice":
      case "inventory_add_stock":
      case "inventory_get_levels":
      case "product_update_pricing":
        return <LuPackage class="w-4 h-4 text-amber-500" />;
      case "invoice_create":
      case "invoice_send":
        return <LuFileText class="w-4 h-4 text-emerald-500" />;
      case "contact_create":
      case "contact_update":
        return <LuUserCheck class="w-4 h-4 text-blue-500" />;
      case "blog_post_create":
        return <LuPenTool class="w-4 h-4 text-purple-500" />;
      default:
        return <LuLayers class="w-4 h-4 text-indigo-500" />;
    }
  };

  const getTitle = () => {
    switch (tool.tool) {
      case "inventory_receive_purchase_invoice":
        return "Purchase Invoice Received";
      case "product_update_pricing":
        return "Product Pricing Updated";
      case "inventory_add_stock":
        return "Stock Inventory Updated";
      case "inventory_get_levels":
        return "Stock Levels Query";
      case "invoice_create":
        return "Invoice Created";
      case "invoice_send":
        return "Invoice Sent";
      case "contact_create":
        return "CRM Contact Created";
      case "contact_update":
        return "CRM Contact Updated";
      case "blog_post_create":
        return "Content Published";
      default:
        return tool.tool;
    }
  };

  const formatValue = (v: any): string => {
    if (v === null || v === undefined) return "—";
    if (Array.isArray(v)) {
      if (v.length === 0) return "[]";
      if (typeof v[0] === "object") {
        return v
          .map((item) => {
            const name = item.item_name || item.name || item.sku || "Item";
            const qty = item.quantity_received ?? item.quantity_delta ?? item.quantity_on_hand ?? item.qty;
            const cost = item.unit_cost ?? item.unit_price;
            const selling = item.selling_price;
            if (qty !== undefined && cost !== undefined && cost > 0) {
              const spStr = selling ? ` · Selling ₹${selling}` : "";
              return `${name} (+${qty} @ ₹${cost}${spStr})`;
            } else if (qty !== undefined) {
              return `${name} (${qty >= 0 ? "+" : ""}${qty})`;
            }
            return name;
          })
          .join(", ");
      }
      return v.join(", ");
    }
    if (typeof v === "object") return JSON.stringify(v);
    return String(v);
  };

  return (
    <div class="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] overflow-hidden shadow-sm flex flex-col text-xs">
      <div class="flex items-center justify-between px-3 py-2 bg-[var(--surface-3)] border-b border-[var(--border)] select-none">
        <div class="flex items-center gap-2 font-medium text-[var(--text-primary)]">
          {getToolIcon()}
          <span>{getTitle()}</span>
        </div>

        <div class="flex items-center gap-1.5 text-[11px]">
          {isExecuting && (
            <span class="text-amber-500 flex items-center gap-1">
              <span class="inline-block animate-spin w-2.5 h-2.5 border-2 border-amber-500 border-t-transparent rounded-full" />
              Executing...
            </span>
          )}
          {isCompleted && (
            <span class="text-emerald-500 flex items-center gap-1">
              <LuCheckCircle2 class="w-3.5 h-3.5" />
              Applied
            </span>
          )}
          {isFailed && (
            <span class="text-red-500 flex items-center gap-1">
              <LuAlertCircle class="w-3.5 h-3.5" />
              Failed
            </span>
          )}
        </div>
      </div>

      {tool.result && (
        <div class="p-3 text-[11px] font-mono text-[var(--text-secondary)] overflow-x-auto leading-relaxed">
          {typeof tool.result === "object" ? (
            <div class="space-y-0.5">
              {Object.entries(tool.result).map(([k, v]) => (
                <div key={k} class="flex items-start gap-1.5">
                  <span class="text-[var(--text-tertiary)] flex-shrink-0">{k}:</span>
                  <span class="text-[var(--text-primary)] font-semibold break-words">{formatValue(v)}</span>
                </div>
              ))}
            </div>
          ) : (
            String(tool.result)
          )}
        </div>
      )}
    </div>
  );
});

// ── Markdown & Table Renderer ──────────────────────────────────────────────────

const MarkdownRenderer = component$<{ content: string }>(({ content }) => {
  const lines = content.split("\n");
  const elements: any[] = [];

  let inCodeBlock = false;
  let codeBlockContent: string[] = [];
  let codeBlockLang = "";

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.startsWith("```")) {
      if (inCodeBlock) {
        elements.push({
          type: "code",
          lang: codeBlockLang,
          content: codeBlockContent.join("\n"),
        });
        inCodeBlock = false;
        codeBlockContent = [];
        codeBlockLang = "";
      } else {
        inCodeBlock = true;
        codeBlockLang = line.slice(3).trim();
      }
      continue;
    }

    if (inCodeBlock) {
      codeBlockContent.push(line);
      continue;
    }

    // Check for Markdown Table
    if (line.includes("|") && i + 1 < lines.length && /^\s*\|?\s*[-:]+[-| :]*\|?\s*$/.test(lines[i + 1])) {
      const parseCells = (r: string) => {
        const trimmed = r.trim().replace(/^\|/, "").replace(/\|$/, "");
        return trimmed.split("|").map((c) => c.trim());
      };

      const headers = parseCells(line);
      const alignLine = parseCells(lines[i + 1]);
      const alignments = alignLine.map((a) => {
        const trimmed = a.trim();
        if (trimmed.startsWith(":") && trimmed.endsWith(":")) return "center";
        if (trimmed.endsWith(":")) return "right";
        return "left";
      });

      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|")) {
        rows.push(parseCells(lines[i]));
        i++;
      }
      i--;

      elements.push({
        type: "table",
        headers,
        alignments,
        rows,
      });
      continue;
    }

    if (line.startsWith("### ")) {
      elements.push({ type: "h3", content: line.slice(4) });
    } else if (line.startsWith("## ")) {
      elements.push({ type: "h2", content: line.slice(3) });
    } else if (line.startsWith("# ")) {
      elements.push({ type: "h1", content: line.slice(2) });
    } else if (line.startsWith("- ") || line.startsWith("* ") || line.startsWith("• ")) {
      elements.push({ type: "li", content: line.replace(/^[-*•]\s+/, "") });
    } else if (/^\d+\.\s/.test(line)) {
      elements.push({ type: "oli", content: line.replace(/^\d+\.\s/, "") });
    } else if (line.trim() === "") {
      elements.push({ type: "spacer" });
    } else {
      elements.push({ type: "p", content: line });
    }
  }

  if (inCodeBlock && codeBlockContent.length > 0) {
    elements.push({
      type: "code",
      lang: codeBlockLang,
      content: codeBlockContent.join("\n"),
    });
  }

  const formatInline = (text: string) => {
    const tokens = text.split(/(\*\*.*?\*\*|\*.*?\*|`.*?`)/g);
    return tokens.map((token, pIdx) => {
      if (token.startsWith("**") && token.endsWith("**") && token.length >= 4) {
        return (
          <strong key={pIdx} class="font-semibold text-[var(--text-primary)] select-text">
            {token.slice(2, -2)}
          </strong>
        );
      }
      if (token.startsWith("*") && token.endsWith("*") && token.length >= 2) {
        return (
          <em key={pIdx} class="italic text-[var(--text-primary)] select-text">
            {token.slice(1, -1)}
          </em>
        );
      }
      if (token.startsWith("`") && token.endsWith("`") && token.length >= 2) {
        return (
          <code
            key={pIdx}
            class="px-1 py-0.5 rounded bg-[var(--surface-3)] border border-[var(--border)] font-mono text-[11px] select-text"
          >
            {token.slice(1, -1)}
          </code>
        );
      }
      return token;
    });
  };

  const renderContentWithBreaks = (text: string) => {
    const segments = text.split(/<br\s*\/?>/gi);
    return segments.map((seg, sIdx) => (
      <span key={sIdx} class="inline">
        {sIdx > 0 && <br />}
        {formatInline(seg)}
      </span>
    ));
  };

  return (
    <div class="flex flex-col gap-1.5 select-text">
      {elements.map((el, idx) => {
        if (el.type === "h1") {
          return <h1 key={idx} class="text-sm font-semibold mt-1.5 mb-0.5 text-[var(--text-primary)] select-text">{renderContentWithBreaks(el.content)}</h1>;
        }
        if (el.type === "h2") {
          return <h2 key={idx} class="text-xs font-semibold mt-1 mb-0.5 text-[var(--text-primary)] select-text">{renderContentWithBreaks(el.content)}</h2>;
        }
        if (el.type === "h3") {
          return <h3 key={idx} class="text-xs font-semibold mt-1 mb-0.5 text-[var(--text-primary)] select-text">{renderContentWithBreaks(el.content)}</h3>;
        }
        if (el.type === "li") {
          return (
            <div key={idx} class="flex items-start gap-1.5 pl-1 select-text">
              <span class="text-[var(--text-secondary)] leading-relaxed">•</span>
              <span class="flex-1 select-text">{renderContentWithBreaks(el.content)}</span>
            </div>
          );
        }
        if (el.type === "oli") {
          return (
            <div key={idx} class="flex items-start gap-1.5 pl-1 select-text">
              <span class="text-xs text-[var(--text-secondary)] font-mono leading-relaxed">{idx + 1}.</span>
              <span class="flex-1 select-text">{renderContentWithBreaks(el.content)}</span>
            </div>
          );
        }
        if (el.type === "code") {
          return (
            <div key={idx} class="my-1.5 rounded-lg bg-[var(--surface-1)] border border-[var(--border)] overflow-hidden select-text">
              {el.lang && (
                <div class="px-2 py-1 bg-[var(--surface-3)] text-[10px] font-mono text-[var(--text-secondary)] border-b border-[var(--border)] select-none">
                  {el.lang}
                </div>
              )}
              <pre class="m-0 p-2.5 text-xs font-mono overflow-x-auto text-[var(--text-primary)] leading-relaxed select-text">
                <code class="select-text">{el.content}</code>
              </pre>
            </div>
          );
        }
        if (el.type === "table") {
          return (
            <div
              key={idx}
              class="my-2 rounded-lg border border-[var(--border)] overflow-x-auto bg-[var(--surface-1)] max-w-full select-text"
            >
              <table class="w-full border-collapse text-xs text-left leading-relaxed">
                <thead>
                  <tr class="bg-[var(--surface-3)] border-b border-[var(--border)]">
                    {el.headers.map((h: string, hIdx: number) => (
                      <th
                        key={hIdx}
                        class={`px-2.5 py-1.5 font-semibold text-[var(--text-primary)] whitespace-nowrap ${hIdx === el.headers.length - 1 ? "" : "border-r border-[var(--border)]"}`}
                        style={{ textAlign: el.alignments[hIdx] || "left" }}
                      >
                        {renderContentWithBreaks(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {el.rows.map((row: string[], rIdx: number) => (
                    <tr
                      key={rIdx}
                      class={`border-b border-[var(--border)] last:border-b-0 ${rIdx % 2 === 1 ? "bg-[var(--surface-2)]" : "bg-transparent"}`}
                    >
                      {row.map((cell: string, cIdx: number) => (
                        <td
                          key={cIdx}
                          class={`px-2.5 py-1.5 text-[var(--text-primary)] align-top ${cIdx === row.length - 1 ? "" : "border-r border-[var(--border)]"}`}
                          style={{ textAlign: el.alignments[cIdx] || "left" }}
                        >
                          {renderContentWithBreaks(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (el.type === "spacer") {
          return <div key={idx} class="h-1" />;
        }
        return <p key={idx} class="m-0 text-[var(--text-primary)] select-text">{renderContentWithBreaks(el.content)}</p>;
      })}
    </div>
  );
});

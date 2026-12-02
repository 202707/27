// src/components/agents/AgentComposerPopovers.tsx
// Shared Model Switcher, Auto Mode, and Thinking & Effort popovers for ChatCompose and CliCompose.

import {
  component$,
  $,
  type PropFunction,
  type Signal,
} from "@builder.io/qwik";
import {
  LuAlertTriangle,
  LuCheck,
  LuMessageSquare,
  LuShield,
  LuZap,
} from "@qwikest/icons/lucide";
import { ProviderIcon } from "~/components/common/ProviderIcon";
import {
  AGENT_MODEL_OPTIONS as MODEL_OPTIONS,
  AGENT_PROVIDER_OPTIONS as PROVIDER_OPTIONS,
  getCachedCliStatus,
  getModelDisplayName,
  getModelReasoningConfig,
  resolveCliModelId,
} from "~/lib/agent-config";

export interface AgentComposerPopoversProps {
  modelSwitcherOpen: Signal<boolean>;
  autoMenuOpen: Signal<boolean>;
  effortMenuOpen: Signal<boolean>;
  selectedProvider: Signal<string>;
  selectedModel: Signal<string>;
  providerTab: Signal<string>;
  thinkingEnabled: Signal<boolean>;
  reasoningEffort: Signal<"low" | "medium" | "high" | "extra" | "max">;
  autoMode: Signal<"auto" | "ask" | "off">;
  isCli: boolean;
  isCliOrPty: boolean;
  isPty: boolean;
  currentCliProvider: string | null;
  onSelectModel$: PropFunction<(providerId: string, modelId: string) => void>;
  onSelectAutoMode$: PropFunction<(mode: "auto" | "ask" | "off") => void>;
  onSelectEffort$: PropFunction<(effort: "low" | "medium" | "high" | "extra" | "max") => void>;
  onToggleThinking$: PropFunction<() => void>;
}

export const AgentComposerPopovers = component$<AgentComposerPopoversProps>((props) => {
  const {
    modelSwitcherOpen,
    autoMenuOpen,
    effortMenuOpen,
    selectedProvider,
    selectedModel,
    providerTab,
    thinkingEnabled,
    reasoningEffort,
    autoMode,
    isCli,
    isCliOrPty,
    isPty,
    currentCliProvider,
  } = props;

  const activeProviderKey = currentCliProvider || providerTab.value;
  const currentModelsList = currentCliProvider
    ? MODEL_OPTIONS[currentCliProvider] || []
    : MODEL_OPTIONS[activeProviderKey] || MODEL_OPTIONS["openrouter"] || [];

  return (
    <>
      {modelSwitcherOpen.value && (
        <div
          data-agent-popover="true"
          style="position:absolute;left:0.875rem;bottom:calc(100% + 8px);width:315px;background:var(--surface-2);border:1px solid var(--border);border-radius:0.625rem;box-shadow:0 12px 32px rgba(0,0,0,0.22);z-index:100;overflow:hidden;display:flex;flex-direction:column;"
        >
          <div style="display:flex;align-items:center;justify-content:space-between;padding:0.5rem 0.75rem;background:var(--surface-1);border-bottom:1px solid var(--border);">
            <div style="display:flex;align-items:center;gap:0.5rem;min-width:0;">
              <ProviderIcon provider={activeProviderKey} size="1rem" />
              <div style="display:flex;flex-direction:column;min-width:0;">
                <span style="font-size:0.8125rem;font-weight:600;color:var(--text-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                  {PROVIDER_OPTIONS.find((p) => p.id === activeProviderKey)?.name || "Provider"}
                </span>
                <span style="font-size:0.6875rem;color:var(--text-secondary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                  {isCliOrPty ? "Local CLI • Free Inference" : "Cloud API • Token Billed"}
                </span>
              </div>
            </div>
            <span
              style={`font-size:0.625rem;font-weight:600;padding:2px 6px;border-radius:0.5rem;border:1px solid var(--border);${isCliOrPty ? "background:rgba(59,130,246,0.1);color:var(--accent);" : "background:var(--surface-3);color:var(--text-secondary);"}`}
            >
              {isCliOrPty ? (isPty ? "PTY Terminal" : "CLI Mode") : "Cloud"}
            </span>
          </div>

          {!isCliOrPty && (
            <div style="display:flex;padding:0.375rem 0.5rem;gap:0.375rem;background:var(--surface-2);border-bottom:1px solid var(--border);overflow-x:auto;-webkit-overflow-scrolling:touch;align-items:center;">
              {PROVIDER_OPTIONS.filter((p) => !p.isCli).map((p) => {
                const isActive = providerTab.value === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick$={$(() => (providerTab.value = p.id))}
                    style={`flex-shrink:0;min-width:max-content;padding:0.3125rem 0.5rem;border-radius:0.375rem;font-size:0.6875rem;font-weight:600;border:none;cursor:pointer;transition:all 0.15s;display:flex;align-items:center;justify-content:center;gap:0.3125rem;white-space:nowrap;${isActive ? "background:var(--surface-3);color:var(--text-primary);box-shadow:0 1px 2px rgba(0,0,0,0.08);" : "background:transparent;color:var(--text-secondary);"}`}
                  >
                    <ProviderIcon provider={p.id} size="0.75rem" />
                    <span>{p.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          <div style="overflow-y:auto;padding:0.375rem;display:flex;flex-direction:column;gap:3px;max-height:240px;">
            {currentModelsList.map((m) => {
              const isSelected =
                selectedModel.value === m.id ||
                resolveCliModelId(selectedModel.value, activeProviderKey) === m.id;
              const activeCliModelId = getCachedCliStatus()?.[activeProviderKey]?.model_id;
              const isCurrent = activeCliModelId === m.id;

              return (
                <button
                  key={m.id}
                  type="button"
                  onClick$={$(() => props.onSelectModel$(activeProviderKey, m.id))}
                  style={`width:100%;text-align:left;padding:0.5rem 0.625rem;border-radius:0.375rem;border:1px solid transparent;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:0.5rem;transition:all 0.15s;${isSelected ? "background:var(--surface-3);color:var(--text-primary);font-weight:500;" : "background:transparent;color:var(--text-secondary);"}`}
                >
                  <div style="display:flex;align-items:center;gap:0.5rem;min-width:0;flex:1;">
                    <ProviderIcon model={m.id} provider={m.provider || activeProviderKey} size="1.125rem" />
                    <div style="display:flex;flex-direction:column;min-width:0;flex:1;gap:2px;">
                      <div style="display:flex;align-items:center;gap:0.375rem;flex-wrap:wrap;">
                        <span style="font-size:0.8125rem;font-weight:500;color:var(--text-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                          {m.name}
                        </span>
                        {isCurrent && (
                          <span style="font-size:0.625rem;font-weight:600;padding:1px 5px;border-radius:0.5rem;background:rgba(59,130,246,0.15);border:1px solid rgba(59,130,246,0.3);color:#3b82f6;">
                            Current
                          </span>
                        )}
                        {m.badge && (
                          <span style="font-size:0.625rem;font-weight:600;padding:1px 5px;border-radius:0.5rem;background:var(--surface-1);border:1px solid var(--border);color:var(--text-secondary);">
                            {m.badge}
                          </span>
                        )}
                      </div>
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;min-width:0;font-family:monospace;font-size:0.6875rem;color:var(--text-secondary);opacity:0.8;">
                        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                          {m.id}
                        </span>
                        {m.price && <span style="flex-shrink:0;">{m.price}</span>}
                      </div>
                    </div>
                  </div>

                  {isSelected && (
                    <div style="flex-shrink:0;margin-left:0.25rem;">
                      <LuCheck style="width:0.875rem;height:0.875rem;color:var(--accent);" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
          {isCli && (
            <div style="padding:0.375rem 0.75rem;border-top:1px solid var(--border);background:var(--surface-1);display:flex;align-items:center;">
              <span style="font-size:0.6563rem;color:var(--text-secondary);line-height:1.4;">
                To switch CLI, use <strong style="color:var(--text-primary);">[+]</strong> for a new session.
              </span>
            </div>
          )}
        </div>
      )}

      {autoMenuOpen.value && (
        <div
          data-agent-popover="true"
          style="position:absolute;left:7.5rem;bottom:calc(100% + 8px);width:210px;background:var(--surface-2);border:1px solid var(--border);border-radius:0.5rem;box-shadow:0 12px 32px rgba(0,0,0,0.18);z-index:100;padding:0.375rem;display:flex;flex-direction:column;gap:2px;"
        >
          <div style="padding:0.25rem 0.5rem;font-size:0.6875rem;font-weight:600;color:var(--text-secondary);text-transform:uppercase;letter-spacing:0.05em;">
            Tool Execution Mode
          </div>
          <button
            type="button"
            onClick$={$(() => props.onSelectAutoMode$("auto"))}
            style={`display:flex;align-items:center;justify-content:space-between;width:100%;text-align:left;padding:0.375rem 0.5rem;border-radius:0.375rem;font-size:0.8125rem;border:none;cursor:pointer;${autoMode.value === "auto" ? "background:var(--surface-3);font-weight:600;color:var(--success);" : "background:none;color:var(--text-primary);"}`}
          >
            <div style="display:flex;align-items:center;gap:0.5rem;">
              <LuZap style="width:0.875rem;height:0.875rem;color:var(--success);" />
              <span>Auto Execute</span>
            </div>
            {autoMode.value === "auto" && <LuCheck style="width:0.75rem;height:0.75rem;" />}
          </button>
          <button
            type="button"
            onClick$={$(() => props.onSelectAutoMode$("ask"))}
            style={`display:flex;align-items:center;justify-content:space-between;width:100%;text-align:left;padding:0.375rem 0.5rem;border-radius:0.375rem;font-size:0.8125rem;border:none;cursor:pointer;${autoMode.value === "ask" ? "background:var(--surface-3);font-weight:600;color:var(--warning, #f59e0b);" : "background:none;color:var(--text-primary);"}`}
          >
            <div style="display:flex;align-items:center;gap:0.5rem;">
              <LuShield style="width:0.875rem;height:0.875rem;color:var(--warning, #f59e0b);" />
              <span>Ask Before Run</span>
            </div>
            {autoMode.value === "ask" && <LuCheck style="width:0.75rem;height:0.75rem;" />}
          </button>
          <button
            type="button"
            onClick$={$(() => props.onSelectAutoMode$("off"))}
            style={`display:flex;align-items:center;justify-content:space-between;width:100%;text-align:left;padding:0.375rem 0.5rem;border-radius:0.375rem;font-size:0.8125rem;border:none;cursor:pointer;${autoMode.value === "off" ? "background:var(--surface-3);font-weight:600;color:var(--text-primary);" : "background:none;color:var(--text-secondary);"}`}
          >
            <div style="display:flex;align-items:center;gap:0.5rem;">
              <LuMessageSquare style="width:0.875rem;height:0.875rem;" />
              <span>Chat Only</span>
            </div>
            {autoMode.value === "off" && <LuCheck style="width:0.75rem;height:0.75rem;" />}
          </button>
        </div>
      )}

      {effortMenuOpen.value && (() => {
        const reasoningConfig = getModelReasoningConfig(selectedModel.value, selectedProvider.value);
        return (
          <div
            data-agent-popover="true"
            style="position:absolute;left:8.5rem;bottom:calc(100% + 8px);width:268px;background:var(--surface-2);border:1px solid var(--border);border-radius:0.75rem;box-shadow:0 16px 40px rgba(0,0,0,0.24);z-index:100;padding:0.625rem;display:flex;flex-direction:column;gap:0.25rem;"
          >
            {reasoningConfig.supportsReasoning ? (
              <>
                <div style="font-size:0.75rem;line-height:1.35;color:var(--text-secondary);padding:0.125rem 0.375rem 0.375rem 0.375rem;">
                  Higher effort means more thorough responses, but takes longer and uses your limits faster.
                </div>

                <div style="display:flex;flex-direction:column;gap:1px;">
                  {reasoningConfig.supportedTiers.includes("low") && (
                    <button
                      type="button"
                      onClick$={$(() => props.onSelectEffort$("low"))}
                      style={`display:flex;align-items:center;justify-content:space-between;width:100%;text-align:left;padding:0.4375rem 0.5rem;border-radius:0.375rem;font-size:0.8125rem;border:none;cursor:pointer;transition:background-color 0.15s;${reasoningEffort.value === "low" ? "background:var(--surface-3);font-weight:500;color:var(--text-primary);" : "background:none;color:var(--text-secondary);"}`}
                    >
                      <div style="display:flex;align-items:center;gap:0.375rem;">
                        <span>Low</span>
                        <span style="font-size:0.625rem;font-weight:600;padding:1px 5px;border-radius:4px;background:var(--surface-1);border:1px solid var(--border);color:var(--text-tertiary);">
                          Default
                        </span>
                      </div>
                      {reasoningEffort.value === "low" && <LuCheck style="width:0.875rem;height:0.875rem;color:var(--accent);" />}
                    </button>
                  )}

                  {reasoningConfig.supportedTiers.includes("medium") && (
                    <button
                      type="button"
                      onClick$={$(() => props.onSelectEffort$("medium"))}
                      style={`display:flex;align-items:center;justify-content:space-between;width:100%;text-align:left;padding:0.4375rem 0.5rem;border-radius:0.375rem;font-size:0.8125rem;border:none;cursor:pointer;transition:background-color 0.15s;${reasoningEffort.value === "medium" ? "background:var(--surface-3);font-weight:500;color:var(--text-primary);" : "background:none;color:var(--text-secondary);"}`}
                    >
                      <span>Medium</span>
                      {reasoningEffort.value === "medium" && <LuCheck style="width:0.875rem;height:0.875rem;color:var(--accent);" />}
                    </button>
                  )}

                  {reasoningConfig.supportedTiers.includes("high") && (
                    <button
                      type="button"
                      onClick$={$(() => props.onSelectEffort$("high"))}
                      style={`display:flex;align-items:center;justify-content:space-between;width:100%;text-align:left;padding:0.4375rem 0.5rem;border-radius:0.375rem;font-size:0.8125rem;border:none;cursor:pointer;transition:background-color 0.15s;${reasoningEffort.value === "high" ? "background:var(--surface-3);font-weight:500;color:var(--text-primary);" : "background:none;color:var(--text-secondary);"}`}
                    >
                      <span>High</span>
                      {reasoningEffort.value === "high" && <LuCheck style="width:0.875rem;height:0.875rem;color:var(--accent);" />}
                    </button>
                  )}

                  {reasoningConfig.supportedTiers.includes("extra") && (
                    <button
                      type="button"
                      onClick$={$(() => props.onSelectEffort$("extra"))}
                      style={`display:flex;align-items:center;justify-content:space-between;width:100%;text-align:left;padding:0.4375rem 0.5rem;border-radius:0.375rem;font-size:0.8125rem;border:none;cursor:pointer;transition:background-color 0.15s;${reasoningEffort.value === "extra" ? "background:var(--surface-3);font-weight:500;color:var(--text-primary);" : "background:none;color:var(--text-secondary);"}`}
                    >
                      <span>Extra</span>
                      {reasoningEffort.value === "extra" && <LuCheck style="width:0.875rem;height:0.875rem;color:var(--accent);" />}
                    </button>
                  )}

                  {reasoningConfig.supportedTiers.includes("max") && (
                    <button
                      type="button"
                      onClick$={$(() => props.onSelectEffort$("max"))}
                      style={`display:flex;align-items:center;justify-content:space-between;width:100%;text-align:left;padding:0.4375rem 0.5rem;border-radius:0.375rem;font-size:0.8125rem;border:none;cursor:pointer;transition:background-color 0.15s;${reasoningEffort.value === "max" ? "background:var(--surface-3);font-weight:500;color:var(--text-primary);" : "background:none;color:var(--text-secondary);"}`}
                    >
                      <div style="display:flex;align-items:center;gap:0.375rem;">
                        <span>Max</span>
                        <span style="font-size:0.625rem;font-weight:600;padding:1px 5px;border-radius:4px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.3);color:#f59e0b;display:inline-flex;align-items:center;gap:2px;">
                          <LuAlertTriangle style="width:0.625rem;height:0.625rem;" /> 3.5× or more usage
                        </span>
                      </div>
                      {reasoningEffort.value === "max" && <LuCheck style="width:0.875rem;height:0.875rem;color:var(--accent);" />}
                    </button>
                  )}
                </div>

                <div style="height:1px;background:var(--border);margin:0.25rem 0;" />

                <div style="display:flex;align-items:center;justify-content:space-between;padding:0.375rem 0.5rem;">
                  <div style="display:flex;flex-direction:column;">
                    <span style="font-size:0.8125rem;font-weight:500;color:var(--text-primary);">AI Thinking</span>
                    <span style="font-size:0.6875rem;color:var(--text-secondary);line-height:1.2;">
                      {thinkingEnabled.value ? "Enabled for all turns" : "Off (fastest response)"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick$={props.onToggleThinking$}
                    style={`position:relative;width:34px;height:20px;border-radius:9999px;cursor:pointer;border:none;transition:background-color 0.2s;${thinkingEnabled.value ? "background:var(--accent, #3b82f6);" : "background:var(--surface-3);border:1px solid var(--border);"}`}
                    title="Toggle AI Thinking"
                  >
                    <div
                      style={`position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:9999px;box-shadow:0 1px 3px rgba(0,0,0,0.3);transition:transform 0.2s, background-color 0.2s;transform:${thinkingEnabled.value ? "translateX(14px)" : "translateX(0px)"};background:${thinkingEnabled.value ? "var(--toggle-knob-active, #ffffff)" : "var(--toggle-knob-off, #ffffff)"};`}
                    />
                  </button>
                </div>
              </>
            ) : (
              <div style="padding:0.375rem;display:flex;flex-direction:column;gap:0.375rem;">
                <div style="font-size:0.8125rem;font-weight:600;color:var(--text-primary);display:flex;align-items:center;gap:0.375rem;">
                  <LuZap style="width:0.875rem;height:0.875rem;color:var(--warning, #f59e0b);" />
                  Direct Response Model
                </div>
                <div style="font-size:0.75rem;line-height:1.4;color:var(--text-secondary);">
                  This model generates responses directly without an extended reasoning or thinking phase. Reasoning effort cannot be adjusted.
                </div>
                <div style="font-size:0.6875rem;padding:0.25rem 0.5rem;border-radius:0.375rem;background:var(--surface-1);border:1px solid var(--border);color:var(--text-tertiary);">
                  ⚡ Instant Generation · Zero Thinking Overhead
                </div>
              </div>
            )}
          </div>
        );
      })()}
    </>
  );
});

export { getModelDisplayName };

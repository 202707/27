// src/components/automations/AutomationEditorSlideOver.tsx
//
// WHAT: SlideOver vertical step editor for creating & editing Cloud Automations (P1 + P2).
// HOW:  Supports manual/cron/event/webhook triggers, workflow steps (action, ai, filter,
//       delay, approval_gate) OR autonomous cloud loop (`flow_steps = NULL`), webhook
//       token generation/revocation, and Save / Save & Test Run.

import { component$, $, useComputed$, useSignal, useStore, useTask$, useVisibleTask$, useStylesScoped$, type PropFunction, type Signal } from "@builder.io/qwik";
import { LuArrowUp, LuArrowDown, LuTrash2, LuPlus, LuPlay, LuSave, LuInfo, LuKeyRound, LuCopy, LuCheck, LuWrench, LuSlidersHorizontal } from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import { AgentToolsPicker, DEFAULT_CATALOG_TOOLS, normalizeCatalogTools, type ToolCatalogItem } from "~/components/agents/AgentToolsPicker";
import { getCachedToolsList, setCachedToolsList } from "~/lib/agent-config";
import { generateAutomationWebhookToken, listAgentTools, revokeAutomationWebhookToken } from "~/lib/ipc";
import type { AutomationAgentRow, AutomationApprovalMode, AutomationTriggerType, FlowStep } from "~/lib/types";
import {
  AUTOMATION_ACTIONS,
  AUTOMATION_EVENTS,
  CRON_PRESETS,
  hasLocalOnlyFlowSteps,
  isLocalOnlyActionUi,
  isSendClassActionUi,
  parseFlowSteps,
  parseTriggerConfig,
} from "./templates";

export interface AutomationEditorSavePayload {
  id?: string;
  name: string;
  description: string;
  domain: string;
  triggerType: AutomationTriggerType;
  scheduleCron: string | null;
  scheduleTz: string;
  triggerConfig: string | null;
  approvalMode: AutomationApprovalMode;
  flowSteps: string | null;
  clearFlowSteps?: boolean;
  systemPrompt?: string | null;
  userPrompt?: string | null;
  allowedTools?: string | null;
  isActive: boolean;
  isPublished: boolean;
  runAfterSave?: boolean;
}

export interface AutomationEditorSlideOverProps {
  open: Signal<boolean>;
  editing: Signal<AutomationAgentRow | null>;
  presetDraft: Signal<{
    name: string;
    description: string;
    domain: string;
    triggerType: AutomationTriggerType;
    scheduleCron?: string;
    eventName?: string;
    approvalMode: AutomationApprovalMode;
    steps: FlowStep[];
  } | null>;
  profileTimezone: string;
  workerDeployed: boolean;
  workerUrl: string | null;
  toolsCatalog?: ToolCatalogItem[];
  saving: Signal<boolean>;
  onSave$: PropFunction<(payload: AutomationEditorSavePayload) => void>;
}

const STYLES = `
  .aes-form {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  .aes-group {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }
  .aes-row-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.75rem;
  }
  .aes-label {
    font-size: 0.8rem;
    font-weight: 500;
    color: var(--text-secondary);
  }
  .aes-input, .aes-select, .aes-textarea {
    width: 100%;
    box-sizing: border-box;
    background: var(--field-fill, var(--surface-1));
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 0.5rem 0.7rem;
    color: var(--text-primary);
    font-size: 0.85rem;
    font-family: inherit;
  }
  .aes-input, .aes-select {
    height: 38px;
    line-height: 1.25;
  }
  .aes-switch-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.75rem 1rem;
    border-radius: 0.375rem;
    border: 1px solid var(--border);
    background: var(--surface-3);
  }
  .aes-switch-card.aes-switch-disabled {
    opacity: 0.6;
  }
  .aes-switch-title {
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--text-primary);
  }
  .aes-switch-sub {
    font-size: 0.75rem;
    color: var(--text-secondary);
    margin-top: 2px;
  }
  .aes-switch {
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
  .aes-switch[aria-checked="true"] {
    background: var(--accent);
  }
  .aes-switch:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .aes-switch-thumb {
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
  .aes-switch[aria-checked="true"] .aes-switch-thumb {
    left: 1.3125rem;
    background: var(--button-primary-text, #ffffff);
  }
  .aes-textarea {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.78rem;
    min-height: 62px;
    resize: vertical;
  }
  .aes-prompt-area {
    width: 100%;
    box-sizing: border-box;
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: 7px;
    padding: 0.5rem 0.7rem;
    color: var(--text-primary);
    font-size: 0.84rem;
    font-family: inherit;
    min-height: 76px;
    resize: vertical;
  }
  .aes-hint {
    font-size: 0.75rem;
    color: var(--text-secondary);
    line-height: 1.4;
  }
  .aes-notice {
    display: flex;
    gap: 0.5rem;
    padding: 0.65rem 0.8rem;
    border-radius: 8px;
    background: rgba(59, 130, 246, 0.1);
    border: 1px solid rgba(59, 130, 246, 0.3);
    font-size: 0.78rem;
    color: var(--text-primary);
    line-height: 1.4;
  }
  .aes-webhook-box {
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
    padding: 0.75rem;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: var(--surface-1);
  }
  .aes-token-once {
    padding: 0.6rem 0.75rem;
    border-radius: 7px;
    border: 1px solid rgba(245, 158, 11, 0.5);
    background: rgba(245, 158, 11, 0.1);
    font-size: 0.78rem;
    color: var(--text-primary);
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }
  .aes-mono {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.75rem;
    word-break: break-all;
  }
  .aes-mode-tabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.45rem;
    padding: 0.25rem;
    border-radius: 8px;
    background: var(--surface-1);
    border: 1px solid var(--border);
  }
  .aes-mode-tab {
    height: 2rem;
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0 0.7rem;
    border-radius: 6px;
    border: none;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.8rem;
    font-weight: 500;
    cursor: pointer;
  }
  .aes-mode-tab-active {
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
  }
  .aes-steps-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    margin-top: 0.25rem;
    flex-wrap: wrap;
  }
  .aes-add-row {
    display: flex;
    gap: 0.35rem;
    flex-wrap: wrap;
  }
  .aes-chip-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.25rem;
    height: 2rem;
    box-sizing: border-box;
    padding: 0 0.65rem;
    border-radius: 6px;
    border: 1px solid var(--border);
    background: var(--surface-3);
    color: var(--text-primary);
    font-size: 0.76rem;
    cursor: pointer;
  }
  .aes-chip-btn:hover {
    border-color: var(--accent);
  }
  .aes-step-card {
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.75rem;
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
  }
  .aes-step-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }
  .aes-step-kind {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--text-primary);
    text-transform: uppercase;
    letter-spacing: 0.03em;
  }
  .aes-badge {
    font-size: 0.68rem;
    padding: 0.1rem 0.45rem;
    border-radius: 999px;
    background: rgba(245, 158, 11, 0.16);
    color: #F59E0B;
    text-transform: none;
    letter-spacing: 0;
  }
  .aes-step-ctrls {
    display: inline-flex;
    gap: 0.25rem;
  }
  .aes-icon-btn {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 6px;
    color: var(--text-secondary);
    width: 2rem;
    height: 2rem;
    box-sizing: border-box;
    padding: 0;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .aes-icon-btn:hover:not(:disabled) {
    color: var(--text-primary);
    border-color: var(--accent);
  }
  .aes-icon-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
  .aes-footer {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.6rem;
    padding: 0.85rem 1.5rem;
    border-top: 1px solid var(--border);
  }
  .aes-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    height: 2rem;
    box-sizing: border-box;
    padding: 0 0.85rem;
    border-radius: 7px;
    border: 1px solid var(--border);
    background: var(--surface-3);
    color: var(--text-primary);
    font-size: 0.84rem;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
  }
  @media (max-width: 640px) {
    .aes-footer {
      padding: 0.75rem 1rem;
    }
    .aes-cancel-btn {
      display: none;
    }
  }
  .aes-btn-primary {
    background: var(--button-primary-bg);
    border-color: var(--button-primary-bg);
    color: var(--button-primary-text);
  }
  .aes-btn-primary:hover:not(:disabled) {
    opacity: 0.9;
  }
  .aes-btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
  .aes-err {
    font-size: 0.8rem;
    color: #EF4444;
  }
  .aes-tools-summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.65rem;
    padding: 0.6rem 0.75rem;
    border-radius: 7px;
    border: 1px solid var(--border);
    background: var(--surface-2);
    font-size: 0.78rem;
    color: var(--text-secondary);
    flex-wrap: wrap;
  }
  .aes-step-picker-wrap {
    margin-top: 0.25rem;
    padding: 0.65rem;
    border-radius: 7px;
    border: 1px solid var(--border);
    background: var(--surface-2);
  }
`;

interface DraftStep {
  id: string;
  type: FlowStep["type"];
  label: string;
  action: string;
  argsJson: string;
  aiPrompt: string;
  aiToolsCsv: string;
  field: string;
  op: NonNullable<FlowStep["op"]>;
  value: string;
  thenStepsJson: string;
  elseStepsJson: string;
  duration: string;
  reason: string;
}

function toDraftStep(s: FlowStep, idx: number): DraftStep {
  return {
    id: s.id || `step_${idx + 1}`,
    type: s.type || "action",
    label: s.label || "",
    action: s.action || "system.noop",
    argsJson: JSON.stringify(s.args ?? {}, null, 2),
    aiPrompt: s.prompt || "Summarize or classify the trigger data carefully.",
    aiToolsCsv: Array.isArray(s.allowedTools) ? s.allowedTools.join(", ") : "",
    field: s.field || "trigger.data.amount_due",
    op: s.op || "gt",
    value: s.value !== undefined ? String(s.value) : "0",
    thenStepsJson: JSON.stringify(s.thenSteps ?? [{ id: "t1", type: "action", action: "system.noop", args: {} }], null, 2),
    elseStepsJson: JSON.stringify(s.elseSteps ?? [], null, 2),
    duration: s.duration || "5 minutes",
    reason: s.reason || "Confirm proceeding with next action",
  };
}

function normalizeTriggerUi(raw: string | null | undefined): AutomationTriggerType {
  if (raw === "schedule" || raw === "cron") return "cron";
  if (raw === "event") return "event";
  if (raw === "webhook") return "webhook";
  return "manual";
}

function parseToolsList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((t) => String(t).trim()).filter(Boolean);
  }
  if (typeof raw !== "string") return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((t) => String(t).trim()).filter(Boolean);
      }
    } catch {
      /* fallback to csv */
    }
  }
  return trimmed.split(",").map((t) => t.trim()).filter(Boolean);
}

export const AutomationEditorSlideOver = component$<AutomationEditorSlideOverProps>((props) => {
  useStylesScoped$(STYLES);
  const activeTab = useSignal<"flow" | "tools">("flow");
  const errorMsg = useSignal<string | null>(null);
  const tokenOnce = useSignal<string | null>(null);
  const tokenBusy = useSignal(false);
  const copiedToken = useSignal(false);

  const initialTools = props.toolsCatalog?.length
    ? normalizeCatalogTools(props.toolsCatalog)
    : (() => {
        const c = getCachedToolsList();
        return c?.length ? normalizeCatalogTools(c) : DEFAULT_CATALOG_TOOLS;
      })();
  const toolsCatalog = useSignal<ToolCatalogItem[]>(initialTools);
  const selectedTools = useSignal<string[]>([]);
  const activeStepToolsIdx = useSignal<number | null>(null);
  const stepToolsSignal = useSignal<string[]>([]);

  const state = useStore<{
    id: string | undefined;
    name: string;
    description: string;
    domain: string;
    execKind: "steps" | "autonomous";
    triggerType: AutomationTriggerType;
    scheduleCron: string;
    eventName: string;
    eventFormId: string;
    webhookTokenHash: string;
    approvalMode: AutomationApprovalMode;
    isCliAgent: boolean;
    systemPrompt: string;
    userPrompt: string;
    isActive: boolean;
    isPublished: boolean;
    steps: DraftStep[];
  }>({
    id: undefined,
    name: "",
    description: "",
    domain: "general",
    execKind: "steps",
    triggerType: "manual",
    scheduleCron: "0 9 * * *",
    eventName: "invoice_created",
    eventFormId: "",
    webhookTokenHash: "",
    approvalMode: "ask",
    isCliAgent: false,
    systemPrompt: "",
    userPrompt: "",
    isActive: false,
    isPublished: false,
    steps: [],
  });

  // Load live tools catalog when SlideOver opens (matching BotEditorSlideOver pattern)
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const isOpen = track(() => props.open.value);
    if (!isOpen) return;
    if (props.toolsCatalog?.length) {
      toolsCatalog.value = normalizeCatalogTools(props.toolsCatalog);
      return;
    }
    try {
      const live = await listAgentTools();
      if (live?.length) {
        const normalized = normalizeCatalogTools(live);
        toolsCatalog.value = normalized;
        setCachedToolsList(normalized);
      }
    } catch {
      /* keep cached/default catalog */
    }
  });

  // Sync step-specific AgentToolsPicker changes back to the active AI Step
  useTask$(({ track }) => {
    const list = track(() => stepToolsSignal.value);
    const idx = activeStepToolsIdx.value;
    if (idx !== null && state.steps[idx]) {
      state.steps[idx].aiToolsCsv = list.join(", ");
    }
  });

  // Hydrate form & selected tools cleanly on browser open/target switch (matching BotEditorSlideOver)
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const isOpen = track(() => props.open.value);
    const editRow = track(() => props.editing.value);
    const preset = track(() => props.presetDraft.value);
    if (!isOpen) return;

    activeTab.value = "flow";
    activeStepToolsIdx.value = null;
    stepToolsSignal.value = [];
    errorMsg.value = null;
    tokenOnce.value = null;
    copiedToken.value = false;

    if (editRow) {
      const cfg = parseTriggerConfig(editRow.trigger_config);
      state.id = editRow.id;
      state.name = editRow.name || "";
      state.description = editRow.description || "";
      state.domain = editRow.domain || "general";
      state.triggerType = normalizeTriggerUi(editRow.trigger_type);
      state.scheduleCron = editRow.schedule_cron || "0 9 * * *";
      state.eventName = cfg.event || "invoice_created";
      state.eventFormId = cfg.form_id || "";
      state.webhookTokenHash = typeof cfg.webhook_token_hash === "string" ? cfg.webhook_token_hash : "";
      state.approvalMode = (editRow.approval_mode as AutomationApprovalMode) || "ask";
      state.isCliAgent = editRow.mode === "cli";
      state.systemPrompt = editRow.system_prompt || "";
      state.userPrompt = editRow.user_prompt || "";
      state.isActive = Number(editRow.is_active) === 1;
      const parsed = parseFlowSteps(editRow.flow_steps);
      const localOnlyLoaded = editRow.mode === "cli" || hasLocalOnlyFlowSteps(parsed);
      state.isPublished = Number(editRow.is_published) === 1 && !localOnlyLoaded;
      const agentTools = parseToolsList(editRow.allowed_tools);
      const stepToolsFromFlow = parsed.flatMap((st) => (Array.isArray(st.allowedTools) ? st.allowedTools : []));
      selectedTools.value = Array.from(new Set(agentTools.length > 0 ? agentTools : stepToolsFromFlow));
      state.execKind = parsed.length === 0 && (state.systemPrompt || state.userPrompt) ? "autonomous" : "steps";
      const sourceSteps: FlowStep[] =
        parsed.length > 0 ? parsed : [{ id: "s1", type: "action", action: "system.noop", args: {} }];
      state.steps = sourceSteps.map(toDraftStep);
    } else if (preset) {
      state.id = undefined;
      state.name = preset.name;
      state.description = preset.description;
      state.domain = preset.domain;
      state.execKind = "steps";
      state.triggerType = normalizeTriggerUi(preset.triggerType);
      state.scheduleCron = preset.scheduleCron || "0 9 * * *";
      state.eventName = preset.eventName || "invoice_created";
      state.eventFormId = "";
      state.webhookTokenHash = "";
      state.approvalMode = preset.approvalMode;
      state.isCliAgent = false;
      state.systemPrompt = "";
      state.userPrompt = "";
      state.isActive = false;
      state.isPublished = false;
      const presetAiTools = preset.steps.flatMap((st) => (Array.isArray(st.allowedTools) ? st.allowedTools : []));
      selectedTools.value = Array.from(new Set(presetAiTools));
      state.steps = preset.steps.map(toDraftStep);
    } else {
      state.id = undefined;
      state.name = "New Automation";
      state.description = "";
      state.domain = "general";
      state.execKind = "steps";
      state.triggerType = "manual";
      state.scheduleCron = "0 9 * * *";
      state.eventName = "invoice_created";
      state.eventFormId = "";
      state.webhookTokenHash = "";
      state.approvalMode = "ask";
      state.isCliAgent = false;
      state.systemPrompt = "";
      state.userPrompt = "";
      state.isActive = false;
      state.isPublished = false;
      selectedTools.value = [];
      state.steps = [toDraftStep({ id: "s1", type: "action", action: "system.noop", args: { note: "Hello" } }, 0)];
    }
  });

  const allSelectedTools = useComputed$(() => {
    const merged = new Set<string>(selectedTools.value);
    for (const s of state.steps) {
      if (s.type === "ai") {
        for (const t of parseToolsList(s.aiToolsCsv)) {
          merged.add(t);
        }
      }
    }
    return Array.from(merged);
  });

  const isLocalOnlyFlow = useComputed$(() => {
    if (state.execKind !== "steps") return false;
    for (const s of state.steps) {
      if (s.type === "action" && isLocalOnlyActionUi(s.action)) return true;
      if (s.type === "branch") {
        if (hasLocalOnlyFlowSteps(s.thenStepsJson) || hasLocalOnlyFlowSteps(s.elseStepsJson)) {
          return true;
        }
      }
    }
    return false;
  });

  const addStep$ = $((kind: FlowStep["type"]) => {
    const id = `s_${Date.now().toString(36)}_${state.steps.length + 1}`;
    if (kind === "action") {
      state.steps.push(toDraftStep({ id, type: "action", action: "crm.create_task", args: { title: "Follow up" } }, state.steps.length));
    } else if (kind === "ai") {
      state.steps.push(
        toDraftStep(
          { id, type: "ai", prompt: "Summarize the trigger data and suggest the next step.", allowedTools: [] },
          state.steps.length,
        ),
      );
    } else if (kind === "filter") {
      state.steps.push(toDraftStep({ id, type: "filter", field: "trigger.data.amount_due", op: "gt", value: 0 }, state.steps.length));
    } else if (kind === "branch") {
      state.steps.push(
        toDraftStep(
          {
            id,
            type: "branch",
            field: "trigger.data.amount_due",
            op: "gt",
            value: 0,
            thenSteps: [{ id: "then1", type: "action", action: "crm.create_task", args: { title: "Then branch" } }],
            elseSteps: [],
          },
          state.steps.length,
        ),
      );
    } else if (kind === "delay") {
      state.steps.push(toDraftStep({ id, type: "delay", duration: "15 minutes" }, state.steps.length));
    } else {
      state.steps.push(toDraftStep({ id, type: "approval_gate", reason: "Confirm before continuing" }, state.steps.length));
    }
  });

  const moveStep$ = $((idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= state.steps.length) return;
    activeStepToolsIdx.value = null;
    const item = state.steps[idx];
    state.steps.splice(idx, 1);
    state.steps.splice(target, 0, item);
  });

  const handleGenerateWebhook$ = $(async () => {
    if (!state.id) {
      errorMsg.value = "Save this automation once first before generating a webhook token.";
      return;
    }
    tokenBusy.value = true;
    errorMsg.value = null;
    try {
      const res = await generateAutomationWebhookToken(state.id);
      tokenOnce.value = res.tokenOnce;
      state.webhookTokenHash = "configured";
    } catch (err: any) {
      errorMsg.value = err?.message || String(err);
    } finally {
      tokenBusy.value = false;
    }
  });

  const handleRevokeWebhook$ = $(async () => {
    if (!state.id) return;
    tokenBusy.value = true;
    errorMsg.value = null;
    try {
      await revokeAutomationWebhookToken(state.id);
      tokenOnce.value = null;
      state.webhookTokenHash = "";
    } catch (err: any) {
      errorMsg.value = err?.message || String(err);
    } finally {
      tokenBusy.value = false;
    }
  });

  const submit$ = $(async (runAfterSave: boolean) => {
    errorMsg.value = null;
    if (!state.name.trim()) {
      errorMsg.value = "Automation name is required.";
      return;
    }

    let serializedSteps: string | null = null;
    if (state.execKind === "steps") {
      if (state.steps.length === 0) {
        errorMsg.value = "Add at least one step or switch to Autonomous Agent.";
        return;
      }
      const builtSteps: FlowStep[] = [];
      for (let i = 0; i < state.steps.length; i++) {
        const s = state.steps[i];
        if (s.type === "action") {
          let parsedArgs: Record<string, any> = {};
          try {
            parsedArgs = s.argsJson.trim() ? JSON.parse(s.argsJson) : {};
          } catch (err: any) {
            errorMsg.value = `Step ${i + 1} Args must be valid JSON (${err?.message || "parse error"}).`;
            return;
          }
          builtSteps.push({
            id: s.id,
            type: "action",
            label: s.label.trim() || undefined,
            action: s.action,
            args: parsedArgs,
          });
        } else if (s.type === "ai") {
          if (!s.aiPrompt.trim()) {
            errorMsg.value = `Step ${i + 1} AI prompt cannot be empty.`;
            return;
          }
          const toolsList = s.aiToolsCsv
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean);
          builtSteps.push({
            id: s.id,
            type: "ai",
            label: s.label.trim() || undefined,
            prompt: s.aiPrompt.trim(),
            allowedTools: toolsList.length > 0 ? toolsList : undefined,
          });
        } else if (s.type === "filter") {
          const numVal = Number(s.value);
          const val = s.value.trim() !== "" && !Number.isNaN(numVal) ? numVal : s.value;
          builtSteps.push({
            id: s.id,
            type: "filter",
            label: s.label.trim() || undefined,
            field: s.field.trim(),
            op: s.op,
            value: val,
          });
        } else if (s.type === "branch") {
          let thenArr: FlowStep[] = [];
          let elseArr: FlowStep[] = [];
          try {
            thenArr = s.thenStepsJson.trim() ? JSON.parse(s.thenStepsJson) : [];
            elseArr = s.elseStepsJson.trim() ? JSON.parse(s.elseStepsJson) : [];
            if (!Array.isArray(thenArr) || !Array.isArray(elseArr)) {
              throw new Error("thenSteps and elseSteps must be arrays");
            }
          } catch (err: any) {
            errorMsg.value = `Step ${i + 1} Branch steps JSON invalid (${err?.message || "parse error"}).`;
            return;
          }
          const numVal = Number(s.value);
          const val = s.value.trim() !== "" && !Number.isNaN(numVal) ? numVal : s.value;
          builtSteps.push({
            id: s.id,
            type: "branch",
            label: s.label.trim() || undefined,
            field: s.field.trim(),
            op: s.op,
            value: val,
            thenSteps: thenArr,
            elseSteps: elseArr,
          });
        } else if (s.type === "delay") {
          builtSteps.push({
            id: s.id,
            type: "delay",
            label: s.label.trim() || undefined,
            duration: s.duration.trim() || "5 minutes",
          });
        } else {
          builtSteps.push({
            id: s.id,
            type: "approval_gate",
            label: s.label.trim() || undefined,
            reason: s.reason.trim() || "Human approval gate",
          });
        }
      }
      serializedSteps = JSON.stringify(builtSteps);
    } else if (!state.systemPrompt.trim() && !state.userPrompt.trim()) {
      errorMsg.value = "Provide a Goal Prompt or System Prompt for Autonomous mode.";
      return;
    }

    const triggerConfigObj: Record<string, any> = {};
    if (state.triggerType === "event") {
      triggerConfigObj.event = state.eventName;
      if (state.eventName === "form_submitted" && state.eventFormId.trim()) {
        triggerConfigObj.form_id = state.eventFormId.trim();
      }
    } else if (state.triggerType === "webhook" && state.id) {
      // Preserve existing hash via partial merge on backend or keep placeholder only if untouched
      const existing = parseTriggerConfig(props.editing.value?.trigger_config);
      if (existing.webhook_token_hash) {
        triggerConfigObj.webhook_token_hash = existing.webhook_token_hash;
      }
    }

    await props.onSave$({
      id: state.id,
      name: state.name.trim(),
      description: state.description.trim(),
      domain: state.domain,
      triggerType: state.isCliAgent ? "manual" : state.triggerType,
      scheduleCron: state.triggerType === "cron" ? state.scheduleCron.trim() || "0 9 * * *" : null,
      scheduleTz: props.profileTimezone || "UTC",
      triggerConfig: Object.keys(triggerConfigObj).length > 0 ? JSON.stringify(triggerConfigObj) : null,
      approvalMode: state.approvalMode,
      flowSteps: serializedSteps,
      clearFlowSteps: state.execKind === "autonomous",
      systemPrompt: state.execKind === "autonomous" ? state.systemPrompt.trim() || null : null,
      userPrompt: state.execKind === "autonomous" ? state.userPrompt.trim() || null : null,
      allowedTools: JSON.stringify([...selectedTools.value]),
      isActive: state.isActive,
      isPublished: state.isActive && !state.isCliAgent && !isLocalOnlyFlow.value ? state.isPublished : false,
      runAfterSave,
    });
  });

  const webhookEndpoint =
    state.id && props.workerUrl
      ? `${props.workerUrl.replace(/\/$/, "")}/webhook/${state.id}`
      : state.id
        ? `https://<your-worker>.workers.dev/webhook/${state.id}`
        : null;

  return (
    <SlideOver
      open={props.open}
      title={state.id ? "Edit Automation" : "New Automation"}
      subtitle="Configure triggers, steps, active state, and Cloud Workflow publishing."
      width="580px"
    >
      <div class="aes-form">
        <div class="aes-mode-tabs">
          <button
            type="button"
            class={`aes-mode-tab ${activeTab.value === "flow" ? "aes-mode-tab-active" : ""}`}
            onClick$={() => {
              activeTab.value = "flow";
            }}
          >
            <LuSlidersHorizontal style="width:0.8rem;height:0.8rem;margin-right:0.35rem;" />
            Setup &amp; Flow
          </button>
          <button
            type="button"
            class={`aes-mode-tab ${activeTab.value === "tools" ? "aes-mode-tab-active" : ""}`}
            onClick$={() => {
              activeTab.value = "tools";
            }}
          >
            <LuWrench style="width:0.8rem;height:0.8rem;margin-right:0.35rem;" />
            Tools ({allSelectedTools.value.length})
          </button>
        </div>

        {activeTab.value === "tools" ? (
          <div class="aes-group">
            <span class="aes-hint">
              Select tools available to Autonomous mode and to AI steps in Ordered Steps when no step-level tools are set. Leaving all unchecked allows tools in {state.domain === "general" ? "all domains" : `the ${state.domain} domain`}.
            </span>
            <AgentToolsPicker
              tools={toolsCatalog.value}
              selectedTools={selectedTools}
              domainContext={state.domain}
              mode="picker"
              onSelectionChange$={$((next: string[]) => {
                selectedTools.value = next;
              })}
            />
          </div>
        ) : (
          <>
        {state.isCliAgent && (
          <div class="aes-notice">
            <LuInfo style="width:1rem;height:1rem;flex-shrink:0;margin-top:0.1rem;" />
            <span>
              Local CLI agents run on your machine and cannot be triggered from Cloudflare Cloud Workers. Cloud triggers are disabled for CLI mode.
            </span>
          </div>
        )}

        <div class="aes-group">
          <label class="aes-label">Name</label>
          <input
            class="aes-input"
            value={state.name}
            onInput$={(_, el) => {
              state.name = el.value;
            }}
            placeholder="e.g. Overdue Invoice Follow-up"
          />
        </div>

        <div class="aes-group">
          <label class="aes-label">Description</label>
          <input
            class="aes-input"
            value={state.description}
            onInput$={(_, el) => {
              state.description = el.value;
            }}
            placeholder="What this automation does"
          />
        </div>

        <div class="aes-row-2">
          <div class="aes-group">
            <label class="aes-label">Trigger</label>
            <select
              class="aes-select"
              value={state.triggerType}
              disabled={state.isCliAgent}
              onChange$={(_, el) => {
                state.triggerType = el.value as AutomationTriggerType;
              }}
            >
              <option value="manual">Manual / On-demand</option>
              <option value="cron">Schedule (Cron)</option>
              <option value="event">App Event</option>
              <option value="webhook" disabled={!props.workerDeployed || isLocalOnlyFlow.value}>
                {isLocalOnlyFlow.value
                  ? "Inbound Webhook (POST) (Unavailable for App-only)"
                  : props.workerDeployed
                    ? "Inbound Webhook (POST)"
                    : "Inbound Webhook (POST) (Requires Worker)"}
              </option>
            </select>
          </div>

          <div class="aes-group">
            <label class="aes-label">Approval Mode</label>
            <select
              class="aes-select"
              value={state.approvalMode}
              onChange$={(_, el) => {
                state.approvalMode = el.value as AutomationApprovalMode;
              }}
            >
              <option value="ask">Ask before sending</option>
              <option value="always_ask">Always ask every action</option>
              <option value="auto">Auto (allowlist only for sends)</option>
            </select>
          </div>
        </div>

        {state.triggerType === "cron" && !state.isCliAgent && (
          <div class="aes-row-2">
            <div class="aes-group">
              <label class="aes-label">Cron Preset</label>
              <select
                class="aes-select"
                value={CRON_PRESETS.some((p) => p.cron === state.scheduleCron) ? state.scheduleCron : ""}
                onChange$={(_, el) => {
                  if (el.value) state.scheduleCron = el.value;
                }}
              >
                <option value="">Custom cron</option>
                {CRON_PRESETS.map((p) => (
                  <option key={p.cron} value={p.cron}>
                    {`${p.label} (${p.cron})`}
                  </option>
                ))}
              </select>
            </div>
            <div class="aes-group">
              <label class="aes-label">Cron ({props.profileTimezone || "UTC"})</label>
              <input
                class="aes-input"
                value={state.scheduleCron}
                onInput$={(_, el) => {
                  state.scheduleCron = el.value;
                }}
                placeholder="0 9 * * *"
              />
            </div>
          </div>
        )}

        {state.triggerType === "event" && !state.isCliAgent && (
          <div class="aes-group">
            <label class="aes-label">Event Type</label>
            <select
              class="aes-select"
              value={state.eventName}
              onChange$={(_, el) => {
                state.eventName = el.value;
              }}
            >
              {AUTOMATION_EVENTS.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.label}
                </option>
              ))}
            </select>
            <span class="aes-hint">
              {AUTOMATION_EVENTS.find((ev) => ev.id === state.eventName)?.hint}
            </span>
            {state.eventName === "form_submitted" && (
              <input
                class="aes-input"
                style="margin-top:0.35rem;"
                value={state.eventFormId}
                onInput$={(_, el) => {
                  state.eventFormId = el.value;
                }}
                placeholder="Optional Form ID filter (leave blank for any form)"
              />
            )}
          </div>
        )}

        {state.triggerType === "webhook" && !state.isCliAgent && (
          <div class="aes-webhook-box">
            <div class="aes-label">Inbound Webhook Endpoint (32 KB max, Bearer token hashed SHA-256)</div>
            {webhookEndpoint ? (
              <div class="aes-mono">{`POST ${webhookEndpoint}`}</div>
            ) : (
              <span class="aes-hint">Save this automation first to mint its webhook endpoint & token.</span>
            )}
            <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
              <button
                class="aes-chip-btn"
                type="button"
                disabled={!state.id || tokenBusy.value}
                onClick$={handleGenerateWebhook$}
              >
                <LuKeyRound style="width:0.75rem;height:0.75rem;" />
                {state.webhookTokenHash ? "Rotate Token" : "Generate Token"}
              </button>
              {state.webhookTokenHash && (
                <button
                  class="aes-chip-btn"
                  type="button"
                  disabled={tokenBusy.value}
                  onClick$={handleRevokeWebhook$}
                >
                  Revoke Token
                </button>
              )}
            </div>
            {tokenOnce.value && (
              <div class="aes-token-once">
                <strong>Copy this token now — it is hashed and never shown again:</strong>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                  <span class="aes-mono">{tokenOnce.value}</span>
                  <button
                    class="aes-chip-btn"
                    type="button"
                    onClick$={() => {
                      navigator.clipboard?.writeText(tokenOnce.value || "");
                      copiedToken.value = true;
                    }}
                  >
                    {copiedToken.value ? <LuCheck style="width:0.75rem;height:0.75rem;" /> : <LuCopy style="width:0.75rem;height:0.75rem;" />}
                    {copiedToken.value ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <div class="aes-mode-tabs">
          <button
            type="button"
            class={`aes-mode-tab ${state.execKind === "steps" ? "aes-mode-tab-active" : ""}`}
            onClick$={() => {
              state.execKind = "steps";
            }}
          >
            Ordered Steps ({state.steps.length})
          </button>
          <button
            type="button"
            class={`aes-mode-tab ${state.execKind === "autonomous" ? "aes-mode-tab-active" : ""}`}
            onClick$={() => {
              state.execKind = "autonomous";
            }}
          >
            Autonomous Agent
          </button>
        </div>

        {state.execKind === "autonomous" ? (
          <>
            <div class="aes-group">
              <label class="aes-label">Goal / User Prompt</label>
              <textarea
                class="aes-prompt-area"
                value={state.userPrompt}
                onInput$={(_, el) => {
                  state.userPrompt = el.value;
                }}
                placeholder="Describe what the agent should figure out & do each time this triggers..."
              />
            </div>
            <div class="aes-group">
              <label class="aes-label">System Prompt (optional)</label>
              <textarea
                class="aes-prompt-area"
                value={state.systemPrompt}
                onInput$={(_, el) => {
                  state.systemPrompt = el.value;
                }}
                placeholder="Role constraints, style, or escalation rules..."
              />
            </div>
            <div class="aes-group">
              <label class="aes-label">Allowed Tools</label>
              <div class="aes-tools-summary">
                <span>
                  {allSelectedTools.value.length > 0
                    ? `${allSelectedTools.value.length} tool${allSelectedTools.value.length === 1 ? "" : "s"} selected (${allSelectedTools.value.slice(0, 3).join(", ")}${allSelectedTools.value.length > 3 ? ", ..." : ""})`
                    : `All tools in ${state.domain === "general" ? "all domains" : state.domain} (default)`}
                </span>
                <button
                  type="button"
                  class="aes-chip-btn"
                  onClick$={() => {
                    activeTab.value = "tools";
                  }}
                >
                  <LuWrench style="width:0.75rem;height:0.75rem;" /> Select Tools ({allSelectedTools.value.length})
                </button>
              </div>
              <span class="aes-hint">
                Uses your profile&apos;s AI Connections (runs locally in App or on your Worker when published to Cloud). Untrusted webhook/email payloads are automatically sandboxed inside &lt;untrusted-trigger-data&gt;.
              </span>
            </div>
          </>
        ) : (
          <>
            <div class="aes-steps-head">
              <span class="aes-label">Workflow Steps</span>
              <div class="aes-add-row">
                <button class="aes-chip-btn" type="button" onClick$={() => addStep$("action")}>
                  <LuPlus style="width:0.75rem;height:0.75rem;" /> Action
                </button>
                <button class="aes-chip-btn" type="button" onClick$={() => addStep$("ai")}>
                  <LuPlus style="width:0.75rem;height:0.75rem;" /> AI Step
                </button>
                <button class="aes-chip-btn" type="button" onClick$={() => addStep$("filter")}>
                  <LuPlus style="width:0.75rem;height:0.75rem;" /> Filter
                </button>
                <button class="aes-chip-btn" type="button" onClick$={() => addStep$("branch")}>
                  <LuPlus style="width:0.75rem;height:0.75rem;" /> Branch
                </button>
                <button class="aes-chip-btn" type="button" onClick$={() => addStep$("delay")}>
                  <LuPlus style="width:0.75rem;height:0.75rem;" /> Delay
                </button>
                <button class="aes-chip-btn" type="button" onClick$={() => addStep$("approval_gate")}>
                  <LuPlus style="width:0.75rem;height:0.75rem;" /> Approval Gate
                </button>
              </div>
            </div>

            {state.steps.map((step, idx) => {
              const actionDef = AUTOMATION_ACTIONS.find((a) => a.id === step.action);
              const needsGate =
                step.type === "approval_gate" ||
                (step.type === "action" &&
                  (state.approvalMode === "always_ask" ||
                    (state.approvalMode !== "auto" && isSendClassActionUi(step.action))));
              return (
                <div class="aes-step-card" key={step.id}>
                  <div class="aes-step-top">
                    <span class="aes-step-kind">
                      {`${idx + 1}. ${step.type.replace("_", " ")}`}
                      {needsGate && <span class="aes-badge">Requires approval</span>}
                      {step.type === "ai" && <span class="aes-badge">Uses AI Tokens</span>}
                    </span>
                    <div class="aes-step-ctrls">
                      <button
                        class="aes-icon-btn"
                        type="button"
                        disabled={idx === 0}
                        onClick$={() => moveStep$(idx, -1)}
                        title="Move up"
                      >
                        <LuArrowUp style="width:0.78rem;height:0.78rem;" />
                      </button>
                      <button
                        class="aes-icon-btn"
                        type="button"
                        disabled={idx === state.steps.length - 1}
                        onClick$={() => moveStep$(idx, 1)}
                        title="Move down"
                      >
                        <LuArrowDown style="width:0.78rem;height:0.78rem;" />
                      </button>
                      <button
                        class="aes-icon-btn"
                        type="button"
                        disabled={state.steps.length <= 1}
                        onClick$={() => {
                          activeStepToolsIdx.value = null;
                          state.steps.splice(idx, 1);
                        }}
                        title="Delete step"
                      >
                        <LuTrash2 style="width:0.78rem;height:0.78rem;" />
                      </button>
                    </div>
                  </div>

                  {step.type === "action" && (
                    <>
                      <select
                        class="aes-select"
                        value={step.action}
                        onChange$={(_, el) => {
                          step.action = el.value;
                          const found = AUTOMATION_ACTIONS.find((a) => a.id === el.value);
                          if (found) step.argsJson = JSON.stringify(found.defaultArgs, null, 2);
                          if (isLocalOnlyActionUi(el.value)) {
                            state.isPublished = false;
                          }
                        }}
                      >
                        {AUTOMATION_ACTIONS.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.localOnly ? `${a.label} (App only)` : a.label}
                          </option>
                        ))}
                      </select>
                      {actionDef && <span class="aes-hint">{actionDef.hint}</span>}
                      <textarea
                        class="aes-textarea"
                        value={step.argsJson}
                        onInput$={(_, el) => {
                          step.argsJson = el.value;
                        }}
                      />
                    </>
                  )}

                  {step.type === "ai" && (
                    <>
                      <textarea
                        class="aes-prompt-area"
                        value={step.aiPrompt}
                        onInput$={(_, el) => {
                          step.aiPrompt = el.value;
                        }}
                        placeholder="Prompt for this bounded stateless AI turn..."
                      />
                      <div class="aes-tools-summary">
                        <span>
                          {step.aiToolsCsv.trim()
                            ? `${step.aiToolsCsv.split(",").map((t) => t.trim()).filter(Boolean).length} step tool(s) selected`
                            : selectedTools.value.length > 0
                              ? `Inheriting ${selectedTools.value.length} tool(s) from Tools tab`
                              : "No tool override (inherits Tools tab)"}
                        </span>
                        <button
                          type="button"
                          class="aes-chip-btn"
                          onClick$={() => {
                            if (activeStepToolsIdx.value === idx) {
                              activeStepToolsIdx.value = null;
                            } else {
                              const parsedList = step.aiToolsCsv
                                .split(",")
                                .map((t) => t.trim())
                                .filter(Boolean);
                              activeStepToolsIdx.value = null;
                              stepToolsSignal.value = parsedList;
                              activeStepToolsIdx.value = idx;
                            }
                          }}
                        >
                          <LuWrench style="width:0.75rem;height:0.75rem;" />
                          {activeStepToolsIdx.value === idx ? "Hide Tool Picker" : "Select Step Tools"}
                        </button>
                      </div>
                      {activeStepToolsIdx.value === idx && (
                        <div class="aes-step-picker-wrap">
                          <AgentToolsPicker
                            tools={toolsCatalog.value}
                            selectedTools={stepToolsSignal}
                            domainContext={state.domain}
                            mode="picker"
                          />
                        </div>
                      )}
                    </>
                  )}

                  {step.type === "filter" && (
                    <div class="aes-row-2">
                      <input
                        class="aes-input"
                        value={step.field}
                        onInput$={(_, el) => {
                          step.field = el.value;
                        }}
                        placeholder="trigger.data.amount_due"
                      />
                      <div style="display:flex;gap:0.4rem;">
                        <select
                          class="aes-select"
                          value={step.op}
                          onChange$={(_, el) => {
                            step.op = el.value as NonNullable<FlowStep["op"]>;
                          }}
                        >
                          <option value="gt">&gt;</option>
                          <option value="lt">&lt;</option>
                          <option value="eq">=</option>
                          <option value="neq">!=</option>
                          <option value="contains">contains</option>
                          <option value="exists">exists</option>
                        </select>
                        <input
                          class="aes-input"
                          value={step.value}
                          onInput$={(_, el) => {
                            step.value = el.value;
                          }}
                          placeholder="Value"
                        />
                      </div>
                    </div>
                  )}

                  {step.type === "branch" && (
                    <>
                      <div class="aes-row-2">
                        <input
                          class="aes-input"
                          value={step.field}
                          onInput$={(_, el) => {
                            step.field = el.value;
                          }}
                          placeholder="trigger.data.amount_due"
                        />
                        <div style="display:flex;gap:0.4rem;">
                          <select
                            class="aes-select"
                            value={step.op}
                            onChange$={(_, el) => {
                              step.op = el.value as NonNullable<FlowStep["op"]>;
                            }}
                          >
                            <option value="gt">&gt;</option>
                            <option value="lt">&lt;</option>
                            <option value="eq">=</option>
                            <option value="neq">!=</option>
                            <option value="contains">contains</option>
                            <option value="exists">exists</option>
                          </select>
                          <input
                            class="aes-input"
                            value={step.value}
                            onInput$={(_, el) => {
                              step.value = el.value;
                            }}
                            placeholder="Value"
                          />
                        </div>
                      </div>
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                        <label class="aes-hint">Then Steps (JSON array):</label>
                        <button
                          class="aes-chip-btn"
                          type="button"
                          onClick$={() => {
                            let arr: any[] = [];
                            try {
                              const p = step.thenStepsJson.trim() ? JSON.parse(step.thenStepsJson) : [];
                              arr = Array.isArray(p) ? p : [];
                            } catch {
                              arr = [];
                            }
                            arr.push({
                              id: `t_${arr.length + 1}`,
                              type: "action",
                              action: "crm.create_task",
                              args: { title: "Follow up", priority: "medium" },
                            });
                            step.thenStepsJson = JSON.stringify(arr, null, 2);
                          }}
                        >
                          <LuPlus style="width:0.7rem;height:0.7rem;" /> Add Then Action
                        </button>
                      </div>
                      <textarea
                        class="aes-textarea"
                        value={step.thenStepsJson}
                        onInput$={(_, el) => {
                          step.thenStepsJson = el.value;
                        }}
                      />
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                        <label class="aes-hint">Else Steps (JSON array):</label>
                        <button
                          class="aes-chip-btn"
                          type="button"
                          onClick$={() => {
                            let arr: any[] = [];
                            try {
                              const p = step.elseStepsJson.trim() ? JSON.parse(step.elseStepsJson) : [];
                              arr = Array.isArray(p) ? p : [];
                            } catch {
                              arr = [];
                            }
                            arr.push({
                              id: `e_${arr.length + 1}`,
                              type: "action",
                              action: "system.noop",
                              args: { skipped: true },
                            });
                            step.elseStepsJson = JSON.stringify(arr, null, 2);
                          }}
                        >
                          <LuPlus style="width:0.7rem;height:0.7rem;" /> Add Else Action
                        </button>
                      </div>
                      <textarea
                        class="aes-textarea"
                        value={step.elseStepsJson}
                        onInput$={(_, el) => {
                          step.elseStepsJson = el.value;
                        }}
                      />
                    </>
                  )}

                  {step.type === "delay" && (
                    <input
                      class="aes-input"
                      value={step.duration}
                      onInput$={(_, el) => {
                        step.duration = el.value;
                      }}
                      placeholder="e.g. 30 seconds, 15 minutes, 3 days"
                    />
                  )}

                  {step.type === "approval_gate" && (
                    <input
                      class="aes-input"
                      value={step.reason}
                      onInput$={(_, el) => {
                        step.reason = el.value;
                      }}
                      placeholder="Approval prompt shown in Approvals tab"
                    />
                  )}
                </div>
              );
            })}

            <div class="aes-group">
              <label class="aes-label">Allowed Tools (for AI Steps)</label>
              <div class="aes-tools-summary">
                <span>
                  {allSelectedTools.value.length > 0
                    ? `${allSelectedTools.value.length} tool${allSelectedTools.value.length === 1 ? "" : "s"} selected (${allSelectedTools.value.slice(0, 3).join(", ")}${allSelectedTools.value.length > 3 ? ", ..." : ""})`
                    : `All tools in ${state.domain === "general" ? "all domains" : state.domain} (default)`}
                </span>
                <button
                  type="button"
                  class="aes-chip-btn"
                  onClick$={() => {
                    activeTab.value = "tools";
                  }}
                >
                  <LuWrench style="width:0.75rem;height:0.75rem;" /> Select Tools ({allSelectedTools.value.length})
                </button>
              </div>
              <span class="aes-hint">
                Inherited by any AI Step unless overridden on that specific step.
              </span>
            </div>
          </>
        )}

        <div class="aes-switch-card">
          <div>
            <div class="aes-switch-title">Active Automation</div>
            <div class="aes-switch-sub">
              Enable this workflow for its configured trigger (Cron, Event, or Webhook)
            </div>
          </div>
          <button
            type="button"
            class="aes-switch"
            role="switch"
            aria-checked={state.isActive}
            onClick$={() => {
              state.isActive = !state.isActive;
              if (!state.isActive) {
                state.isPublished = false;
              }
            }}
          >
            <span class="aes-switch-thumb" />
          </button>
        </div>

        <div class={`aes-switch-card ${state.isCliAgent || isLocalOnlyFlow.value ? "aes-switch-disabled" : ""}`}>
          <div>
            <div class="aes-switch-title">Publish to Cloud Workflows</div>
            <div class="aes-switch-sub">
              {state.isCliAgent
                ? "Unavailable for CLI mode — runs only while the app is open"
                : isLocalOnlyFlow.value
                  ? "Unavailable for App-only routines (Inbox/CRM/Social local engine) — runs only while the app is open"
                  : state.isPublished && props.workerDeployed
                    ? "Runs 24/7 on Cloudflare Workers (desktop cron skips duplicate runs)"
                    : "Runs only while the app is open (local runner, no Cloudflare Worker required)"}
            </div>
          </div>
          <button
            type="button"
            class="aes-switch"
            role="switch"
            aria-checked={state.isPublished && !state.isCliAgent && !isLocalOnlyFlow.value}
            disabled={state.isCliAgent || isLocalOnlyFlow.value}
            onClick$={() => {
              if (state.isCliAgent || isLocalOnlyFlow.value) return;
              const next = !state.isPublished;
              state.isPublished = next;
              if (next) {
                state.isActive = true;
              }
            }}
          >
            <span class="aes-switch-thumb" />
          </button>
        </div>

        {errorMsg.value && <div class="aes-err">{errorMsg.value}</div>}
          </>
        )}
      </div>

      <div q:slot="footer" class="aes-footer">
        <button
          class="aes-btn aes-cancel-btn"
          type="button"
          disabled={props.saving.value}
          onClick$={() => {
            props.open.value = false;
          }}
        >
          Cancel
        </button>
        {!state.isCliAgent && (
          <button
            class="aes-btn"
            type="button"
            disabled={props.saving.value}
            onClick$={() => submit$(true)}
          >
            <LuPlay style="width:0.85rem;height:0.85rem;" /> Save & Test Run
          </button>
        )}
        <button
          class="aes-btn aes-btn-primary"
          type="button"
          disabled={props.saving.value}
          onClick$={() => submit$(false)}
        >
          <LuSave style="width:0.85rem;height:0.85rem;" />
          {props.saving.value
            ? "Saving..."
            : state.isActive
              ? state.isPublished && !state.isCliAgent && !isLocalOnlyFlow.value
                ? "Save & Publish"
                : "Save & Activate"
              : "Save (Paused)"}
        </button>
      </div>
    </SlideOver>
  );
});

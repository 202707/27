// src/routes/dashboard/automations/index.tsx
//
// WHAT: Cloud Automations hub (/dashboard/automations/).
// HOW:  Cloudflare Connect Gate + standalone Worker deploy, opt-in AI secret sync,
//       "Describe it" AI flow builder, Starter Templates 1-8 & Vertical Packs (Restaurant, Retail),
//       automations list with Paused/Active review gate, SlideOver step editor, and Run History.
// RULES: Pure Qwik SSG. Uses global .app-content padding only. Module-level cache.

import { component$, $, useSignal, useStylesScoped$, useVisibleTask$, useContext } from "@builder.io/qwik";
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
  LuKeyRound,
  LuCheckCircle2,
  LuPause,
  LuPower,
  LuSparkles,
  LuPackage,
  LuSettings,
  LuArrowRight,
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
  parseFlowSteps,
  parseTriggerConfig,
  STARTER_TEMPLATES,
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
    height: 2rem;
    box-sizing: border-box;
    padding: 0 0.8rem;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-primary);
    font-size: 0.84rem;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
  }
  .auto-btn-icon {
    width: 2rem;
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
  .auto-section-title {
    margin: 0 0 0.65rem 0;
    font-size: 0.88rem;
    font-weight: 600;
    color: var(--text-secondary);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .auto-pack-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.85rem;
  }
  .auto-pack-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 0.95rem 1.05rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
    min-width: 0;
    box-sizing: border-box;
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
  .auto-tpl-name {
    font-size: 0.92rem;
    font-weight: 600;
    color: var(--text-primary);
    margin-bottom: 0.25rem;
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
    background: rgba(139, 92, 246, 0.16);
    color: #A78BFA;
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
  :global(.app-layout.agent-open) .auto-tpl-grid,
  :global(.app-main.agent-open) .auto-tpl-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  :global(.app-layout.agent-open) .auto-pack-grid,
  :global(.app-main.agent-open) .auto-pack-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  @container auto-page (max-width: 1024px) {
    .auto-tpl-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @container auto-page (max-width: 760px) {
    .auto-tpl-grid,
    .auto-pack-grid {
      grid-template-columns: 1fr !important;
    }
    .auto-row {
      padding: 0.85rem;
      flex-direction: column;
      align-items: stretch;
    }
    .auto-row-main {
      min-width: 0;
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
    :global(.app-layout.agent-open) .auto-tpl-grid,
    :global(.app-main.agent-open) .auto-tpl-grid,
    :global(.app-layout.agent-open) .auto-pack-grid,
    :global(.app-main.agent-open) .auto-pack-grid {
      grid-template-columns: 1fr !important;
    }
  }
  @media (max-width: 768px) {
    .auto-tpl-grid,
    .auto-pack-grid {
      grid-template-columns: 1fr;
    }
    .auto-row {
      padding: 0.85rem;
      flex-direction: column;
      align-items: stretch;
    }
    .auto-row-main {
      min-width: 0;
    }
    .auto-describe-input {
      min-width: 0;
      width: 100%;
    }
  }
`;

export default component$(() => {
  useStylesScoped$(STYLES);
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

  const handleTestRun$ = $(async (row: AutomationAgentRow) => {
    testingId.value = row.id;
    bannerMsg.value = null;
    try {
      const res = await triggerAutomationRun(row.id, { kind: "manual", source: "ui_test" });
      bannerMsg.value = {
        text: `Test run started (${res.instanceId || res.taskId || "queued"}).`,
      };
      await openRuns$(row);
      await loadAll$();
    } catch (err: any) {
      bannerMsg.value = { text: err?.message || String(err), isError: true };
    } finally {
      testingId.value = null;
    }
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
        await handleTestRun$(saved);
      }
    } catch (err: any) {
      bannerMsg.value = { text: err?.message || String(err), isError: true };
    } finally {
      savingEditor.value = false;
    }
  });

  const handleToggleActive$ = $(async (row: AutomationAgentRow) => {
    if (row.is_active === 1) {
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

  const confirmActivate$ = $(async () => {
    if (!activatingRow.value) return;
    activatingBusy.value = true;
    bannerMsg.value = null;
    try {
      await activateAutomation(activatingRow.value.id, true);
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
    return row.is_active === 0 && !c.activated_at && !c.auto_paused && row.mode !== "cli";
  });

  return (
    <div class="auto-page">
      <div class="auto-header">
        <div class="auto-title-wrap">
          <h1 class="auto-title">
            <LuZap style="width:1.25rem;height:1.25rem;color:#F59E0B;" />
            Cloud Automations
          </h1>
          <p class="auto-subtitle">
            Durable schedules, webhooks, events & AI turns running on Cloudflare Workers · Timezone: {profileTz}
          </p>
        </div>

        <div class="auto-header-actions">
          <button
            class="auto-btn"
            type="button"
            onClick$={loadAll$}
            disabled={loading.value || refreshing.value}
            title="Refresh Automations & Worker Status"
          >
            <LuRefreshCw
              class={loading.value || refreshing.value ? "auto-spin" : undefined}
              style="width:0.85rem;height:0.85rem;"
            />{" "}
            Refresh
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
          <button class="auto-btn auto-btn-primary" type="button" onClick$={openNew$}>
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

      {/* P2 Vertical Packs */}
      <div>
        <h2 class="auto-section-title">Industry Packs</h2>
        <div class="auto-pack-grid">
          {VERTICAL_PACKS.map((pack) => (
            <div class="auto-pack-card" key={pack.id}>
              <div>
                <div class="auto-tpl-name" style="display:flex;align-items:center;gap:0.4rem;">
                  <LuPackage style="width:0.9rem;height:0.9rem;color:#F59E0B;" />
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

      {/* Starter Templates 1-8 */}
      <div>
        <h2 class="auto-section-title">Starter Templates</h2>
        <div class="auto-tpl-grid">
          {STARTER_TEMPLATES.map((tpl) => (
            <div class="auto-tpl-card" key={tpl.id}>
              <div>
                <div class="auto-tpl-name">{tpl.name}</div>
                <div class="auto-tpl-desc">{tpl.description}</div>
              </div>
              <div class="auto-tpl-foot">
                <div style="display:flex;gap:0.3rem;flex-wrap:wrap;">
                  <span class="auto-pill">
                    {tpl.triggerType === "cron" || tpl.triggerType === "schedule"
                      ? `Cron · ${tpl.scheduleCron}`
                      : tpl.triggerType === "event"
                        ? tpl.eventName
                        : "Manual"}
                  </span>
                  {tpl.usesAi && <span class="auto-pill auto-pill-ai">AI</span>}
                </div>
                <button class="auto-sm-btn" type="button" onClick$={() => openTemplate$(tpl)}>
                  Use
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Automations List */}
      <div>
        <h2 class="auto-section-title">Your Automations ({items.value.length})</h2>
        {loading.value && items.value.length === 0 ? (
          <div class="auto-empty">Loading automations...</div>
        ) : items.value.length === 0 ? (
          <div class="auto-empty">
            No automations yet. Describe what you want above, pick a Starter Template, or click <strong>New Automation</strong>.
          </div>
        ) : (
          <div class="auto-list">
            {items.value.map((row) => {
              const steps = parseFlowSteps(row.flow_steps);
              const cfg = parseTriggerConfig(row.trigger_config);
              const isAutonomous = steps.length === 0;
              const isAutoPaused = Boolean(cfg.auto_paused);
              const triggerDesc =
                row.trigger_type === "cron" || row.trigger_type === "schedule"
                  ? `Schedule (${row.schedule_cron || "* * * * *"}) · ${row.schedule_tz || profileTz}`
                  : row.trigger_type === "event"
                    ? `Event: ${cfg.event || "unset"}`
                    : row.trigger_type === "webhook"
                      ? `Webhook (${cfg.webhook_token_hash ? "token active" : "no token"})`
                      : "Manual";

              return (
                <div class="auto-row" key={row.id}>
                  <div class="auto-row-main">
                    <div class="auto-row-top">
                      <span class="auto-row-name">{row.name}</span>
                      <span class={`auto-pill ${row.is_active === 1 ? "auto-pill-active" : "auto-pill-paused"}`}>
                        {row.is_active === 1
                          ? row.is_published
                            ? "Active · Cloud Published"
                            : "Runs only while the app is open"
                          : "Paused"}
                      </span>
                      {row.is_active === 0 && !cfg.activated_at && !isAutoPaused && row.mode !== "cli" && (
                        <span class="auto-pill" style="background:rgba(245,158,11,0.16);color:#F59E0B;">
                          Waiting review
                        </span>
                      )}
                      {isAutonomous && <span class="auto-pill auto-pill-ai">Autonomous</span>}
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
                      onClick$={() => handleToggleActive$(row)}
                      title={row.is_active === 1 ? "Pause automation" : "Review & Activate"}
                    >
                      {row.is_active === 1 ? (
                        <>
                          <LuPause style="width:0.78rem;height:0.78rem;" /> Pause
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
                      disabled={row.mode === "cli" || testingId.value === row.id}
                      onClick$={() => handleTestRun$(row)}
                    >
                      {testingId.value === row.id ? (
                        <LuRefreshCw class="auto-spin" style="width:0.78rem;height:0.78rem;" />
                      ) : (
                        <LuPlay style="width:0.78rem;height:0.78rem;" />
                      )}
                      {testingId.value === row.id ? "Running..." : "Test Run"}
                    </button>
                    <button class="auto-sm-btn" type="button" onClick$={() => openRuns$(row)}>
                      <LuHistory style="width:0.78rem;height:0.78rem;" /> Runs
                    </button>
                    <button class="auto-sm-btn" type="button" onClick$={() => openEdit$(row)}>
                      <LuPencil style="width:0.78rem;height:0.78rem;" /> Edit
                    </button>
                    <button
                      class={`auto-sm-btn ${confirmDeleteId.value === row.id ? "auto-sm-danger" : ""}`}
                      type="button"
                      onClick$={() => handleDelete$(row.id)}
                    >
                      <LuTrash2 style="width:0.78rem;height:0.78rem;" />
                      {confirmDeleteId.value === row.id ? "Confirm?" : "Delete"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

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
        onTestRun$={$(async () => {
          if (runsTarget.value) await handleTestRun$(runsTarget.value);
        })}
      />
    </div>
  );
});

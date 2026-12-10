// src/components/automations/RunHistorySlideOver.tsx
//
// WHAT: Run history SlideOver for an automation, reading agent_tasks from Rust/Turso.
// HOW:  Displays status pills, step logs, auto_paused warnings, and inline Approve/Reject controls.

import { component$, $, useSignal, useTask$, useStylesScoped$, type PropFunction, type Signal } from "@builder.io/qwik";
import { LuCheck, LuX, LuRefreshCw, LuPlay, LuAlertTriangle, LuChevronDown, LuChevronRight } from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import { resolveAgentApproval } from "~/lib/ipc";
import type { AutomationAgentRow, AutomationRunRow, AutomationStepLog } from "~/lib/types";
import { formatUnixTs, parseTriggerConfig } from "./templates";

export interface RunHistorySlideOverProps {
  open: Signal<boolean>;
  automation: Signal<AutomationAgentRow | null>;
  runs: Signal<AutomationRunRow[]>;
  loading: Signal<boolean>;
  onRefresh$: PropFunction<() => void>;
  onTestRun$: PropFunction<() => void>;
}

const STYLES = `
  .rhs-wrap {
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }
  .rhs-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  .rhs-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.42rem 0.75rem;
    border-radius: 6px;
    border: 1px solid var(--border);
    background: var(--surface-3);
    color: var(--text-primary);
    font-size: 0.8rem;
    font-weight: 500;
    cursor: pointer;
  }
  .rhs-btn-primary {
    background: var(--button-primary-bg);
    border-color: var(--button-primary-bg);
    color: var(--button-primary-text);
  }
  .rhs-btn-primary:hover:not(:disabled) {
    opacity: 0.9;
  }
  .rhs-banner {
    display: flex;
    gap: 0.6rem;
    padding: 0.75rem 0.9rem;
    border-radius: 8px;
    border: 1px solid rgba(239, 68, 68, 0.35);
    background: rgba(239, 68, 68, 0.1);
    color: var(--text-primary);
    font-size: 0.82rem;
    line-height: 1.4;
  }
  .rhs-run {
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.85rem;
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
    cursor: pointer;
    transition: border-color 0.15s ease;
  }
  .rhs-run:hover {
    border-color: var(--text-secondary);
  }
  .rhs-run-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  .rhs-run-head-left {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    min-width: 0;
    flex: 1;
  }
  .rhs-run-head-right {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    flex-shrink: 0;
  }
  .rhs-step-count {
    font-size: 0.72rem;
    color: var(--text-secondary);
  }
  .rhs-run-title {
    font-size: 0.86rem;
    font-weight: 600;
    color: var(--text-primary);
  }
  .rhs-meta {
    font-size: 0.76rem;
    color: var(--text-secondary);
  }
  .rhs-pill {
    font-size: 0.72rem;
    font-weight: 600;
    padding: 0.15rem 0.5rem;
    border-radius: 999px;
    text-transform: capitalize;
  }
  .rhs-pill-completed { background: rgba(16, 185, 129, 0.15); color: #10B981; }
  .rhs-pill-failed, .rhs-pill-rejected { background: rgba(239, 68, 68, 0.15); color: #EF4444; }
  .rhs-pill-awaiting_approval { background: rgba(245, 158, 11, 0.18); color: #F59E0B; }
  .rhs-pill-running, .rhs-pill-pending { background: rgba(59, 130, 246, 0.16); color: #3B82F6; }
  .rhs-steps {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    border-top: 1px solid var(--border);
    padding-top: 0.55rem;
  }
  .rhs-step-item {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .rhs-step {
    font-size: 0.78rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    color: var(--text-primary);
    font-weight: 500;
  }
  .rhs-step-meta {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.72rem;
    color: var(--text-secondary);
    font-weight: 400;
    flex-shrink: 0;
  }
  .rhs-step-out {
    margin: 0;
    padding: 0.45rem 0.6rem;
    border-radius: 6px;
    border: 1px solid var(--border);
    background: var(--surface-2);
    color: var(--text-secondary);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.73rem;
    line-height: 1.45;
    white-space: pre-wrap;
    word-break: break-word;
    max-height: 180px;
    overflow-y: auto;
  }
  .rhs-err {
    font-size: 0.78rem;
    color: #EF4444;
    background: rgba(239, 68, 68, 0.08);
    padding: 0.45rem 0.6rem;
    border-radius: 6px;
    word-break: break-word;
  }
  .rhs-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-top: 0.25rem;
  }
  .rhs-approve {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.35rem 0.7rem;
    border-radius: 6px;
    border: none;
    background: #10B981;
    color: #fff;
    font-size: 0.78rem;
    font-weight: 500;
    cursor: pointer;
  }
  .rhs-reject {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.35rem 0.7rem;
    border-radius: 6px;
    border: 1px solid rgba(239, 68, 68, 0.4);
    background: transparent;
    color: #EF4444;
    font-size: 0.78rem;
    font-weight: 500;
    cursor: pointer;
  }
  .rhs-empty {
    text-align: center;
    padding: 2rem 1rem;
    color: var(--text-secondary);
    font-size: 0.85rem;
  }
`;

function parseRunOutput(outputRaw: string | null): { steps: AutomationStepLog[]; textOutput: string | null } {
  if (!outputRaw || !outputRaw.trim()) return { steps: [], textOutput: null };
  const trimmed = outputRaw.trim();
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return { steps: parsed, textOutput: null };
    }
    if (Array.isArray(parsed?.steps)) {
      const extra =
        typeof parsed.summary === "string"
          ? parsed.summary
          : typeof parsed.output === "string"
            ? parsed.output
            : null;
      return { steps: parsed.steps, textOutput: extra };
    }
    return { steps: [], textOutput: JSON.stringify(parsed, null, 2) };
  } catch {
    return { steps: [], textOutput: trimmed };
  }
}

function formatStepOutput(st: AutomationStepLog): string | null {
  if (st.error && String(st.error).trim()) return String(st.error).trim();
  const raw = st.summary !== undefined && st.summary !== null ? st.summary : st.output;
  if (raw === undefined || raw === null) return null;
  if (typeof raw === "string") {
    const t = raw.trim();
    if (!t) return null;
    if ((t.startsWith("{") && t.endsWith("}")) || (t.startsWith("[") && t.endsWith("]"))) {
      try {
        return JSON.stringify(JSON.parse(t), null, 2);
      } catch {
        return t;
      }
    }
    return t;
  }
  try {
    return JSON.stringify(raw, null, 2);
  } catch {
    return String(raw);
  }
}

export const RunHistorySlideOver = component$<RunHistorySlideOverProps>((props) => {
  useStylesScoped$(STYLES);
  const resolvingId = useSignal<string | null>(null);
  const expandedRunId = useSignal<string | null>(null);
  const auto = props.automation.value;
  const cfg = parseTriggerConfig(auto?.trigger_config);
  const autoPaused = cfg.auto_paused;

  useTask$(({ track }) => {
    const isOpen = track(() => props.open.value);
    track(() => props.automation.value?.id);
    if (!isOpen) {
      expandedRunId.value = null;
    }
  });

  const handleResolve$ = $(async (taskId: string, approve: boolean) => {
    resolvingId.value = taskId;
    try {
      await resolveAgentApproval(taskId, approve, approve ? undefined : "Rejected from Automation Runs");
      await props.onRefresh$();
    } finally {
      resolvingId.value = null;
    }
  });

  return (
    <SlideOver
      open={props.open}
      title={auto ? `Runs · ${auto.name}` : "Run History"}
      subtitle={auto?.trigger_type ? `Trigger: ${auto.trigger_type}` : undefined}
      width="600px"
    >
      <div class="rhs-wrap">
        <div class="rhs-toolbar">
          <span class="rhs-meta">
            {props.runs.value.length} recent run{props.runs.value.length === 1 ? "" : "s"}
          </span>
          <div style="display:flex;gap:0.5rem;">
            <button
              class="rhs-btn"
              type="button"
              disabled={props.loading.value}
              onClick$={() => props.onRefresh$()}
            >
              <LuRefreshCw style="width:0.8rem;height:0.8rem;" /> Refresh
            </button>
            {auto && auto.mode !== "cli" && (
              <button class="rhs-btn rhs-btn-primary" type="button" onClick$={() => props.onTestRun$()}>
                <LuPlay style="width:0.8rem;height:0.8rem;" /> Test Run Now
              </button>
            )}
          </div>
        </div>

        {autoPaused && (
          <div class="rhs-banner">
            <LuAlertTriangle style="width:1rem;height:1rem;color:#EF4444;flex-shrink:0;margin-top:0.1rem;" />
            <div>
              <strong>Auto-paused after {autoPaused.failures || 5} consecutive failures.</strong>{" "}
              {autoPaused.lastError ? `Last error: ${autoPaused.lastError}. ` : ""}
              Fix the step or connection, then re-activate the automation to clear this pause.
            </div>
          </div>
        )}

        {props.loading.value && props.runs.value.length === 0 ? (
          <div class="rhs-empty">Loading run history...</div>
        ) : props.runs.value.length === 0 ? (
          <div class="rhs-empty">No runs yet. Click "Test Run Now" to execute this automation immediately.</div>
        ) : (
          props.runs.value.map((run) => {
            const { steps: stepLogs, textOutput } = parseRunOutput(run.output);
            const pillClass = `rhs-pill rhs-pill-${run.status}`;
            const isExpanded = expandedRunId.value === run.id;
            const hasDetails = Boolean(run.error || textOutput || stepLogs.length > 0);
            return (
              <div
                class="rhs-run"
                key={run.id}
                onClick$={() => {
                  expandedRunId.value = isExpanded ? null : run.id;
                }}
              >
                <div class="rhs-run-head">
                  <div class="rhs-run-head-left">
                    {hasDetails ? (
                      isExpanded ? (
                        <LuChevronDown style="width:0.85rem;height:0.85rem;color:var(--text-secondary);flex-shrink:0;" />
                      ) : (
                        <LuChevronRight style="width:0.85rem;height:0.85rem;color:var(--text-secondary);flex-shrink:0;" />
                      )
                    ) : null}
                    <span class="rhs-run-title">{run.title}</span>
                  </div>
                  <div class="rhs-run-head-right">
                    {stepLogs.length > 0 && (
                      <span class="rhs-step-count">
                        {stepLogs.length} step{stepLogs.length === 1 ? "" : "s"}
                      </span>
                    )}
                    <span class={pillClass}>{run.status.replace(/_/g, " ")}</span>
                  </div>
                </div>
                <div class="rhs-meta">
                  Started {formatUnixTs(run.started_at || run.created_at)}
                  {run.completed_at ? ` · Finished ${formatUnixTs(run.completed_at)}` : ""}
                  {run.workflow_instance_id ? ` · ${run.workflow_instance_id.slice(0, 18)}` : ""}
                  {hasDetails && !isExpanded ? " · Click card to view output" : ""}
                </div>

                {isExpanded && run.error && <div class="rhs-err">{run.error}</div>}

                {isExpanded && textOutput && <pre class="rhs-step-out">{textOutput}</pre>}

                {isExpanded && stepLogs.length > 0 && (
                  <div class="rhs-steps">
                    {stepLogs.map((st, idx) => {
                      const stepOut = formatStepOutput(st);
                      return (
                        <div class="rhs-step-item" key={`${run.id}-${idx}`}>
                          <div class="rhs-step">
                            <span>
                              {idx + 1}. {st.id || st.action || st.stepType || st.stepId || "step"}
                              {st.action && st.id && st.id !== st.action ? ` (${st.action})` : ""}
                            </span>
                            <span class="rhs-step-meta">
                              {typeof st.ms === "number" ? <span>{st.ms}ms</span> : null}
                              <span>{st.status || "ok"}</span>
                            </span>
                          </div>
                          {stepOut && <pre class="rhs-step-out">{stepOut}</pre>}
                        </div>
                      );
                    })}
                  </div>
                )}

                {run.status === "awaiting_approval" && (
                  <div
                    class="rhs-actions"
                    onClick$={(e) => {
                      e.stopPropagation();
                    }}
                  >
                    <button
                      class="rhs-approve"
                      type="button"
                      disabled={resolvingId.value === run.id}
                      onClick$={() => handleResolve$(run.id, true)}
                    >
                      <LuCheck style="width:0.8rem;height:0.8rem;" />
                      {resolvingId.value === run.id ? "Sending..." : "Approve & Continue"}
                    </button>
                    <button
                      class="rhs-reject"
                      type="button"
                      disabled={resolvingId.value === run.id}
                      onClick$={() => handleResolve$(run.id, false)}
                    >
                      <LuX style="width:0.8rem;height:0.8rem;" />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </SlideOver>
  );
});

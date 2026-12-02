// src/components/automations/RunHistorySlideOver.tsx
//
// WHAT: Run history SlideOver for an automation, reading agent_tasks from Rust/Turso.
// HOW:  Displays status pills, step logs, auto_paused warnings, and inline Approve/Reject controls.

import { component$, $, useSignal, useStylesScoped$, type PropFunction, type Signal } from "@builder.io/qwik";
import { LuCheck, LuX, LuRefreshCw, LuPlay, LuAlertTriangle } from "@qwikest/icons/lucide";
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
  }
  .rhs-run-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    flex-wrap: wrap;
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
    gap: 0.35rem;
    border-top: 1px solid var(--border);
    padding-top: 0.5rem;
  }
  .rhs-step {
    font-size: 0.78rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    color: var(--text-secondary);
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

function parseRunSteps(outputRaw: string | null): AutomationStepLog[] {
  if (!outputRaw) return [];
  try {
    const parsed = JSON.parse(outputRaw);
    if (Array.isArray(parsed?.steps)) return parsed.steps;
    return [];
  } catch {
    return [];
  }
}

export const RunHistorySlideOver = component$<RunHistorySlideOverProps>((props) => {
  useStylesScoped$(STYLES);
  const resolvingId = useSignal<string | null>(null);
  const auto = props.automation.value;
  const cfg = parseTriggerConfig(auto?.trigger_config);
  const autoPaused = cfg.auto_paused;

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
            const stepLogs = parseRunSteps(run.output);
            const pillClass = `rhs-pill rhs-pill-${run.status}`;
            return (
              <div class="rhs-run" key={run.id}>
                <div class="rhs-run-head">
                  <span class="rhs-run-title">{run.title}</span>
                  <span class={pillClass}>{run.status.replace(/_/g, " ")}</span>
                </div>
                <div class="rhs-meta">
                  Started {formatUnixTs(run.started_at || run.created_at)}
                  {run.completed_at ? ` · Finished ${formatUnixTs(run.completed_at)}` : ""}
                  {run.workflow_instance_id ? ` · ${run.workflow_instance_id.slice(0, 18)}` : ""}
                </div>

                {run.error && <div class="rhs-err">{run.error}</div>}

                {stepLogs.length > 0 && (
                  <div class="rhs-steps">
                    {stepLogs.map((st, idx) => (
                      <div class="rhs-step" key={`${run.id}-${idx}`}>
                        <span>
                          {idx + 1}. {st.action || st.stepType || st.stepId || "step"}
                        </span>
                        <span>{st.status || "ok"}</span>
                      </div>
                    ))}
                  </div>
                )}

                {run.status === "awaiting_approval" && (
                  <div class="rhs-actions">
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

// src/components/automations/ActivateReviewModal.tsx
//
// WHAT: Activation confirmation modal shown before setting an automation active.
// HOW:  Summarizes trigger, timezone, flow steps, approval-gated steps, and zero-token/worker cost notes.

import { component$, useSignal, useTask$, type PropFunction, type Signal, useStylesScoped$ } from "@builder.io/qwik";
import { LuX, LuZap, LuShieldCheck, LuClock, LuPlay, LuCloud, LuLaptop } from "@qwikest/icons/lucide";
import type { AutomationAgentRow } from "~/lib/types";
import { hasLocalOnlyFlowSteps, isSendClassActionUi, parseFlowSteps, parseTriggerConfig, stepSummary, usesAiFlowSteps } from "./templates";

export interface ActivateReviewModalProps {
  open: Signal<boolean>;
  automation: Signal<AutomationAgentRow | null>;
  profileTimezone: string;
  workerDeployed?: boolean;
  activating: Signal<boolean>;
  onConfirm$: PropFunction<(publishCloud: boolean) => void>;
}

const STYLES = `
  .arm-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.55);
    z-index: 120;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1rem;
  }
  .arm-card {
    width: 100%;
    max-width: 520px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 12px;
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    max-height: 90vh;
  }
  .arm-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1rem 1.25rem;
    border-bottom: 1px solid var(--border);
  }
  .arm-title {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 1rem;
    font-weight: 600;
    color: var(--text-primary);
    margin: 0;
  }
  .arm-close {
    background: transparent;
    border: none;
    color: var(--text-secondary);
    cursor: pointer;
    padding: 0.25rem;
    border-radius: 6px;
    display: flex;
  }
  .arm-close:hover {
    background: var(--surface-3);
    color: var(--text-primary);
  }
  .arm-body {
    padding: 1.25rem;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  .arm-box {
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 0.875rem 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }
  .arm-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.85rem;
    gap: 0.75rem;
  }
  .arm-label {
    color: var(--text-secondary);
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }
  .arm-val {
    color: var(--text-primary);
    font-weight: 500;
    text-align: right;
  }
  .arm-steps {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }
  .arm-step {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.82rem;
    padding: 0.45rem 0.65rem;
    border-radius: 6px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    color: var(--text-primary);
    gap: 0.5rem;
  }
  .arm-badge {
    font-size: 0.72rem;
    padding: 0.12rem 0.45rem;
    border-radius: 999px;
    background: rgba(245, 158, 11, 0.15);
    color: #F59E0B;
    white-space: nowrap;
  }
  .arm-note {
    font-size: 0.8rem;
    color: var(--text-secondary);
    line-height: 1.45;
  }
  .arm-footer {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.65rem;
    padding: 0.9rem 1.25rem;
    border-top: 1px solid var(--border);
    background: var(--surface-2);
  }
  .arm-btn {
    padding: 0.5rem 0.95rem;
    border-radius: 7px;
    font-size: 0.85rem;
    font-weight: 500;
    cursor: pointer;
    border: 1px solid var(--border);
    background: var(--surface-3);
    color: var(--text-primary);
  }
  .arm-btn-primary {
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    border-color: var(--button-primary-bg);
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }
  .arm-btn-primary:hover:not(:disabled) {
    opacity: 0.9;
  }
  .arm-btn-primary:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
  .arm-target-tabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.4rem;
    padding: 0.25rem;
    border-radius: 8px;
    background: var(--surface-1);
    border: 1px solid var(--border);
  }
  .arm-target-btn {
    height: 32px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    border-radius: 6px;
    border: none;
    background: transparent;
    color: var(--text-secondary);
    font-size: 0.8rem;
    font-weight: 500;
    cursor: pointer;
  }
  .arm-target-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .arm-target-btn.active {
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    font-weight: 600;
  }
`;

export const ActivateReviewModal = component$<ActivateReviewModalProps>((props) => {
  useStylesScoped$(STYLES);
  const publishCloud = useSignal(false);

  useTask$(({ track }) => {
    const open = track(() => props.open.value);
    const a = track(() => props.automation.value);
    if (!open || !a) return;
    const isLocalOnly = a.mode === "cli" || hasLocalOnlyFlowSteps(a.flow_steps);
    const canCloud = Boolean(props.workerDeployed) && !isLocalOnly;
    publishCloud.value = canCloud ? (Number(a.is_published) === 1 || a.trigger_type === "webhook" || true) : false;
  });

  const auto = props.automation.value;
  if (!props.open.value || !auto) return null;

  const isLocalOnly = auto.mode === "cli" || hasLocalOnlyFlowSteps(auto.flow_steps);
  const canCloud = Boolean(props.workerDeployed) && !isLocalOnly;
  const effectiveCloud = canCloud && publishCloud.value;

  const steps = parseFlowSteps(auto.flow_steps);
  const cfg = parseTriggerConfig(auto.trigger_config);
  const isAutonomous = steps.length === 0;
  const trigDesc =
    auto.trigger_type === "cron" || auto.trigger_type === "schedule"
      ? `Schedule (${auto.schedule_cron || "* * * * *"}) · ${auto.schedule_tz || props.profileTimezone || "UTC"}`
      : auto.trigger_type === "event"
        ? `Event (${cfg.event || "unspecified"})`
        : auto.trigger_type === "webhook"
          ? `Webhook (${cfg.webhook_token_hash ? "Token configured" : "Generate token first"})`
          : "Manual / On-demand";

  const hasAiStep = isAutonomous || usesAiFlowSteps(steps);
  const gatedCount = isAutonomous
    ? auto.approval_mode === "always_ask"
      ? 1
      : 0
    : steps.filter(
        (s) =>
          s.type === "approval_gate" ||
          (s.type === "action" &&
            (auto.approval_mode === "always_ask" || (auto.approval_mode !== "auto" && isSendClassActionUi(s.action)))),
      ).length;

  return (
    <div
      class="arm-backdrop"
      onClick$={(e) => {
        if (e.target === e.currentTarget && !props.activating.value) props.open.value = false;
      }}
    >
      <div class="arm-card">
        <div class="arm-header">
          <h3 class="arm-title">
            <LuZap style="width:1rem;height:1rem;color:#F59E0B;" />
            Activate "{auto.name}"
          </h3>
          <button
            class="arm-close"
            type="button"
            disabled={props.activating.value}
            onClick$={() => {
              props.open.value = false;
            }}
          >
            <LuX style="width:1.1rem;height:1.1rem;" />
          </button>
        </div>

        <div class="arm-body">
          <div class="arm-box">
            <div class="arm-row">
              <span class="arm-label">
                <LuClock style="width:0.85rem;height:0.85rem;" /> Trigger
              </span>
              <span class="arm-val">{trigDesc}</span>
            </div>
            <div class="arm-row">
              <span class="arm-label">
                <LuShieldCheck style="width:0.85rem;height:0.85rem;" /> Approval mode
              </span>
              <span class="arm-val">
                {auto.approval_mode === "always_ask"
                  ? "Always Ask (every action)"
                  : auto.approval_mode === "auto"
                    ? "Auto (allowlist only for sends)"
                    : "Ask on Send actions"}
              </span>
            </div>
            <div class="arm-row">
              <span class="arm-label">Execution</span>
              <span class="arm-val">
                {isAutonomous
                  ? `Autonomous Agent (up to ${auto.max_steps || 8} turns)`
                  : `${steps.length} step${steps.length === 1 ? "" : "s"} (${gatedCount} approval gate${gatedCount === 1 ? "" : "s"})`}
              </span>
            </div>
          </div>

          <div class="arm-target-tabs" role="group" aria-label="Activation run target">
            <button
              type="button"
              class={`arm-target-btn ${!effectiveCloud ? "active" : ""}`}
              disabled={auto.trigger_type === "webhook"}
              onClick$={() => {
                publishCloud.value = false;
              }}
            >
              <LuLaptop style="width:0.82rem;height:0.82rem;" />
              App only
            </button>
            <button
              type="button"
              class={`arm-target-btn ${effectiveCloud ? "active" : ""}`}
              disabled={!canCloud}
              onClick$={() => {
                publishCloud.value = true;
              }}
              title={
                isLocalOnly
                  ? "Unavailable for App-only workflows (Inbox/CRM/Social local engine)"
                  : canCloud
                    ? "Run 24/7 on Cloudflare Worker + local sync"
                    : "Deploy Cloudflare Worker first"
              }
            >
              <LuCloud style="width:0.82rem;height:0.82rem;" />
              App + Cloud
            </button>
          </div>

          {isAutonomous ? (
            <div class="arm-steps">
              <div class="arm-step">
                <span>
                  <strong>Goal prompt:</strong>{" "}
                  {auto.user_prompt || auto.system_prompt || "Autonomous loop"}
                </span>
                <span class="arm-badge">AI Loop</span>
              </div>
            </div>
          ) : (
            <div class="arm-steps">
              {steps.map((step, i) => {
                const needsApproval =
                  step.type === "approval_gate" ||
                  (step.type === "action" &&
                    (auto.approval_mode === "always_ask" ||
                      (auto.approval_mode !== "auto" && isSendClassActionUi(step.action))));
                return (
                  <div class="arm-step" key={step.id || i}>
                    <span>
                      <strong>{i + 1}.</strong> {step.label || stepSummary(step)}
                    </span>
                    {needsApproval && <span class="arm-badge">Approval required</span>}
                  </div>
                );
              })}
            </div>
          )}

          <div class="arm-note">
            {!effectiveCloud ? (
              <>
                <strong>App only</strong> — runs while BusinessKit is open.{" "}
                {hasAiStep
                  ? "Uses your profile's local AI connection; send-class actions respect your Approval mode."
                  : "Deterministic workflow steps run locally at $0 LLM token cost."}
              </>
            ) : hasAiStep ? (
              <>
                <strong>App + Cloud</strong> — runs 24/7 on your Cloudflare Worker using synced AI keys (desktop skips duplicate slots). Send-class actions respect your Approval mode.
              </>
            ) : (
              <>
                <strong>App + Cloud</strong> — deterministic workflow steps run 24/7 on your deployed Cloudflare Worker at <strong>$0 LLM token cost</strong>.
              </>
            )}{" "}
            If 5 consecutive runs fail, the runner automatically pauses this automation until you re-activate it.
          </div>
        </div>

        <div class="arm-footer">
          <button
            class="arm-btn"
            type="button"
            disabled={props.activating.value}
            onClick$={() => {
              props.open.value = false;
            }}
          >
            Cancel
          </button>
          <button
            class="arm-btn arm-btn-primary"
            type="button"
            disabled={props.activating.value || (steps.length === 0 && !auto.system_prompt && !auto.user_prompt)}
            onClick$={() => props.onConfirm$(effectiveCloud)}
          >
            {effectiveCloud ? (
              <LuCloud style="width:0.85rem;height:0.85rem;" />
            ) : (
              <LuPlay style="width:0.85rem;height:0.85rem;" />
            )}
            {props.activating.value
              ? "Activating..."
              : effectiveCloud
                ? "Activate App + Cloud"
                : "Activate App only"}
          </button>
        </div>
      </div>
    </div>
  );
});

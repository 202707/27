// src/components/inbox/RulesSlideOver.tsx
//
// WHAT: Slide-over panel to view and manage inbox triage rules.
//       Lists existing rules with enabled/disabled toggle.
//       Add-rule form at the bottom: name, prompt, actions JSON.
//
// HOW:  Pure Qwik — useSignal for form fields, PropFunction callbacks.
//       Uses shared SlideOver component. useStylesScoped$ for all styles.
//       CSS-only hover / focus states.
//
// RULES: No routeLoader$, no server$, no fetch(). SSG-safe. Mobile-first.

import {
  component$,
  useSignal,
  useTask$,
  useStylesScoped$,
  type PropFunction,
  type Signal,
} from "@builder.io/qwik";
import { SlideOver } from "../SlideOver";
import { inboxListRuleRuns, inboxRunRuleNow } from "../../lib/ipc";
import type { InboxRule, InboxRuleLastRun } from "../../lib/types";

export interface RulesSlideOverProps {
  open: Signal<boolean>;
  rules: InboxRule[];
  loading: boolean;
  onToggle$: PropFunction<(ruleId: string, enabled: boolean) => void>;
  onDelete$: PropFunction<(ruleId: string) => void>;
  onAdd$: PropFunction<(data: { name: string; prompt: string; actionsJson: string }) => void>;
}

const STYLES = `
  .rules-panel {
    display: flex;
    flex-direction: column;
    height: 100%;
    gap: 1rem;
  }

  .rules-list {
    flex: 1;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .rule-row {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
    padding: 0.75rem;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--surface-2, rgba(0,0,0,0.03));
  }

  .rule-info { flex: 1; min-width: 0; }

  .rule-name {
    font-size: 0.82rem;
    font-weight: 600;
    color: var(--text-primary);
    margin: 0 0 0.2rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .rule-prompt {
    font-size: 0.72rem;
    color: var(--text-secondary);
    line-height: 1.4;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .rule-controls {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 0.4rem;
    flex-shrink: 0;
  }

  .toggle {
    position: relative;
    display: inline-block;
    width: 32px;
    height: 18px;
    cursor: pointer;
  }

  .toggle input { opacity: 0; width: 0; height: 0; }

  .slider {
    position: absolute;
    inset: 0;
    background: var(--border);
    border-radius: 18px;
    transition: background 0.2s;
  }

  .slider::before {
    content: "";
    position: absolute;
    width: 12px;
    height: 12px;
    left: 3px;
    top: 3px;
    background: #fff;
    border-radius: 50%;
    transition: transform 0.2s;
  }

  .toggle input:checked + .slider { background: var(--accent); }
  .toggle input:checked + .slider::before { transform: translateX(14px); }

  .del-btn {
    font-size: 0.65rem;
    color: var(--text-secondary);
    background: none;
    border: none;
    cursor: pointer;
    padding: 0;
    line-height: 1;
  }

  .del-btn:hover { color: #EF4444; }

  .add-form {
    border-top: 1px solid var(--border);
    padding-top: 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    flex-shrink: 0;
  }

  .add-title {
    font-size: 0.75rem;
    font-weight: 700;
    color: var(--text-secondary);
    text-transform: uppercase;
    letter-spacing: 0.06em;
    margin: 0;
  }

  .field { display: flex; flex-direction: column; gap: 0.25rem; }

  .label {
    font-size: 0.68rem;
    color: var(--text-secondary);
    font-weight: 600;
  }

  .input, .textarea {
    padding: 0.4rem 0.6rem;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--field-fill);
    color: var(--text-primary);
    font-size: 0.8rem;
    outline: none;
    font-family: inherit;
  }

  .run-btn {
    font-size: 0.68rem;
    font-weight: 500;
    padding: 0.2rem 0.5rem;
    border-radius: 5px;
    border: 1px solid var(--border);
    background: var(--surface-3);
    color: var(--text-primary);
    cursor: pointer;
  }
  .run-btn:hover:not(:disabled) {
    background: var(--field-fill);
  }
  .run-btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  .rule-status {
    margin-top: 0.25rem;
    font-size: 0.68rem;
    color: var(--text-secondary);
  }

  .input:focus, .textarea:focus { border-color: var(--accent); }
  .textarea { min-height: 60px; resize: vertical; }

  .btn-add {
    align-self: flex-end;
    padding: 0.4rem 1rem;
    border-radius: 6px;
    background: var(--accent);
    color: #fff;
    border: none;
    font-size: 0.8rem;
    font-weight: 600;
    cursor: pointer;
    transition: opacity 0.15s;
  }

  .btn-add:hover { opacity: 0.85; }

  .empty {
    color: var(--text-secondary);
    font-size: 0.82rem;
    text-align: center;
    padding: 2rem 1rem;
  }

  .loading { opacity: 0.5; }
`;

export const RulesSlideOver = component$<RulesSlideOverProps>((props) => {
  useStylesScoped$(STYLES);
  const name = useSignal("");
  const prompt = useSignal("");
  const actionsJson = useSignal("[]");
  const runningId = useSignal<string | null>(null);
  const lastRuns = useSignal<Record<string, InboxRuleLastRun>>({});
  const runMsg = useSignal<string | null>(null);

  useTask$(async ({ track }) => {
    const isOpen = track(() => props.open.value);
    if (!isOpen || typeof window === "undefined") return;
    const runs = await inboxListRuleRuns().catch(() => [] as InboxRuleLastRun[]);
    const map: Record<string, InboxRuleLastRun> = {};
    for (const r of runs) map[r.rule_id] = r;
    lastRuns.value = map;
  });

  return (
    <SlideOver
      open={props.open}
      title="Inbox Rules"
      subtitle="Plain-English triage rules"
      width="480px"
      icon="code"
    >
      <div class={`rules-panel${props.loading ? " loading" : ""}`}>
        {runMsg.value && (
          <div style="font-size:0.74rem;padding:0.45rem 0.6rem;border-radius:6px;background:var(--surface-2);border:1px solid var(--border);color:var(--text-primary);">
            {runMsg.value}
          </div>
        )}
        {/* Existing rules */}
        <div class="rules-list">
          {props.rules.length === 0 && (
            <div class="empty">No rules yet. Add one below.</div>
          )}
          {props.rules.map((rule) => {
            const lr = lastRuns.value[rule.id];
            return (
            <div key={rule.id} class="rule-row">
              <div class="rule-info">
                <div class="rule-name">{rule.name ?? "Unnamed rule"}</div>
                <div class="rule-prompt">{rule.prompt}</div>
                {lr && (
                  <div class="rule-status">
                    Last run ({lr.status}): {lr.output || lr.error || ""}
                  </div>
                )}
              </div>
              <div class="rule-controls">
                <button
                  type="button"
                  class="run-btn"
                  disabled={runningId.value === rule.id}
                  onClick$={async () => {
                    runningId.value = rule.id;
                    runMsg.value = null;
                    try {
                      const res = await inboxRunRuleNow(rule.id);
                      runMsg.value = `Rule ran on ${res.scanned} threads (${res.matched} matched, ${res.actions_executed} actions).`;
                      const runs = await inboxListRuleRuns().catch(() => [] as InboxRuleLastRun[]);
                      const map: Record<string, InboxRuleLastRun> = {};
                      for (const r of runs) map[r.rule_id] = r;
                      lastRuns.value = map;
                    } catch (e: any) {
                      runMsg.value = e?.message || "Failed to run rule.";
                    } finally {
                      runningId.value = null;
                    }
                  }}
                >
                  {runningId.value === rule.id ? "Running…" : "Run now"}
                </button>
                <label class="toggle">
                  <input
                    type="checkbox"
                    checked={rule.is_enabled === 1}
                    onChange$={(e) => {
                      props.onToggle$(
                        rule.id,
                        (e.currentTarget as HTMLInputElement).checked
                      );
                    }}
                  />
                  <span class="slider" />
                </label>
                <button
                  class="del-btn"
                  onClick$={() => props.onDelete$(rule.id)}
                  title="Delete rule"
                >
                  ✕
                </button>
              </div>
            </div>
          );})}
        </div>

        {/* Add new rule form */}
        <div class="add-form">
          <p class="add-title">Add Rule</p>
          <div class="field">
            <label class="label">Name</label>
            <input
              class="input"
              type="text"
              placeholder="e.g. Auto-archive newsletters"
              value={name.value}
              onInput$={(e) => {
                name.value = (e.currentTarget as HTMLInputElement).value;
              }}
            />
          </div>
          <div class="field">
            <label class="label">Prompt (plain English)</label>
            <textarea
              class="textarea"
              placeholder="e.g. If the email looks like a newsletter, archive it and mark as done."
              value={prompt.value}
              onInput$={(e) => {
                prompt.value = (e.currentTarget as HTMLTextAreaElement).value;
              }}
            />
          </div>
          <div class="field">
            <label class="label">Actions JSON</label>
            <input
              class="input"
              type="text"
              placeholder='[{"action":"archive"}]'
              value={actionsJson.value}
              onInput$={(e) => {
                actionsJson.value = (e.currentTarget as HTMLInputElement).value;
              }}
            />
          </div>
          <button
            class="btn-add"
            onClick$={() => {
              if (!prompt.value.trim()) return;
              props.onAdd$({
                name: name.value,
                prompt: prompt.value,
                actionsJson: actionsJson.value || "[]",
              });
              name.value = "";
              prompt.value = "";
              actionsJson.value = "[]";
            }}
          >
            Add Rule
          </button>
        </div>
      </div>
    </SlideOver>
  );
});


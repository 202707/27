// src/routes/dashboard/inbox/rules/index.tsx
//
// WHAT: Inbox Rules management page — list, enable/disable, create, delete.
// HOW:  Pure Qwik SSG. All data in useVisibleTask$, module-level cache.
//       safeInvoke (1500ms) on all IPC. CSS-only hover via data-* attrs.
// RULES: No server$, no routeLoader$, no routeAction$. Tracks ctx.activeProfileId.
//        Design tokens: var(--surface), var(--surface-2), var(--surface-3),
//                       var(--border), var(--accent), var(--text-primary), var(--text-secondary).

import {
  component$, useSignal, useVisibleTask$, useStyles$, $,
} from "@builder.io/qwik";
import type { InboxRule } from "~/lib/types";
import {
  inboxListRules, inboxCreateRule, inboxUpdateRule, inboxDeleteRule,
} from "~/lib/ipc";
import { useAppContext } from "~/lib/app-context";

// ── Module-level session cache ─────────────────────────────────────────────────
const rulesSessionCache: { data: InboxRule[] | null; profileId: string | null } = {
  data: null,
  profileId: "",
};

async function safeInvoke<T>(fn: () => Promise<T>, _timeout = 1500): Promise<T | null> {
  try { return await Promise.race([fn(), new Promise<null>((_, rj) => setTimeout(() => rj(new Error("timeout")), _timeout))]) as T; }
  catch { return null; }
}

const CSS = `
.rul-page { padding: 1.5rem; display: flex; flex-direction: column; gap: 1.5rem; }
.rul-header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
.rul-title { font-size: 1.125rem; font-weight: 600; color: var(--text-primary); margin: 0; }
.rul-btn-add { padding: 0.375rem 1rem; border-radius: 0.5rem; font-size: 0.8125rem; font-weight: 500; background: var(--accent); color: #fff; border: none; cursor: pointer; transition: opacity 0.15s; }
.rul-btn-add:hover { opacity: 0.85; }
.rul-list { display: flex; flex-direction: column; gap: 0.75rem; }
.rul-card { background: var(--surface); border: 1px solid var(--border); border-radius: 0.75rem; padding: 1rem; display: flex; align-items: flex-start; gap: 1rem; }
.rul-card[data-hover]:hover { background: var(--surface-3); }
.rul-drag { color: var(--text-secondary); cursor: grab; font-size: 1rem; }
.rul-info { flex: 1; min-width: 0; }
.rul-name { font-size: 0.9375rem; font-weight: 600; color: var(--text-primary); margin: 0 0 0.25rem; }
.rul-prompt { font-size: 0.8125rem; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 60ch; }
.rul-actions { display: flex; gap: 0.375rem; align-items: center; flex-shrink: 0; }
.rul-btn { padding: 0.25rem 0.625rem; border-radius: 0.375rem; font-size: 0.75rem; font-weight: 500; border: 1px solid var(--border); background: var(--surface-2); color: var(--text-primary); cursor: pointer; transition: background 0.15s; }
.rul-btn:hover { background: var(--surface-3); }
.rul-btn-danger { border-color: #ef4444; color: #ef4444; }
.rul-btn-danger:hover { background: #fef2f2; }
.rul-toggle { width: 2.25rem; height: 1.25rem; border-radius: 999px; border: none; cursor: pointer; transition: background 0.2s; position: relative; flex-shrink: 0; }
.rul-toggle-on { background: var(--accent); }
.rul-toggle-off { background: var(--border); }
.rul-form { background: var(--surface); border: 1px solid var(--border); border-radius: 0.75rem; padding: 1.25rem; display: flex; flex-direction: column; gap: 0.75rem; }
.rul-form-title { font-size: 0.9375rem; font-weight: 600; color: var(--text-primary); margin: 0; }
.rul-label { font-size: 0.8125rem; font-weight: 500; color: var(--text-secondary); }
.rul-input { width: 100%; padding: 0.5rem 0.75rem; border-radius: 0.5rem; border: 1px solid var(--border); background: var(--surface-2); color: var(--text-primary); font-size: 0.875rem; box-sizing: border-box; }
.rul-textarea { min-height: 4rem; resize: vertical; }
.rul-form-actions { display: flex; gap: 0.5rem; justify-content: flex-end; }
.rul-empty { padding: 3rem; text-align: center; color: var(--text-secondary); font-size: 0.875rem; }
@media (max-width: 768px) { .rul-card { flex-direction: column; } }
`;

export default component$(() => {
  useStyles$(CSS);
  const ctx = useAppContext();
  const rules = useSignal<InboxRule[]>([]);
  const loading = useSignal(true);
  const error = useSignal("");
  const showForm = useSignal(false);
  const newName = useSignal("");
  const newPrompt = useSignal("");
  const saving = useSignal(false);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const pid = track(() => ctx.activeProfileId.value);
    if (!pid) return;
    if (rulesSessionCache.data && rulesSessionCache.profileId === pid) {
      rules.value = rulesSessionCache.data;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = "";
    const result = await safeInvoke(inboxListRules);
    if (result) {
      rulesSessionCache.data = result;
      rulesSessionCache.profileId = pid;
      rules.value = result;
    } else {
      error.value = "Failed to load rules.";
    }
    loading.value = false;
  });

  const handleToggle = $(async (rule: InboxRule) => {
    const updated = await safeInvoke(() =>
      inboxUpdateRule(rule.id, { isEnabled: rule.is_enabled ? 0 : 1 })
    );
    if (updated) {
      rulesSessionCache.data = null;
      rules.value = rules.value.map(r => r.id === rule.id ? updated : r);
    }
  });

  const handleDelete = $(async (id: string) => {
    if (!confirm("Delete this rule?")) return;
    const r = await safeInvoke(() => inboxDeleteRule(id));
    if (r !== null) {
      rulesSessionCache.data = null;
      rules.value = rules.value.filter(r => r.id !== id);
    }
  });

  const handleCreate = $(async () => {
    if (!newPrompt.value.trim()) return;
    saving.value = true;
    const r = await safeInvoke(() => inboxCreateRule({
      name: newName.value.trim() || undefined,
      prompt: newPrompt.value.trim(),
      actionsJson: "[]",
      mailboxId: undefined,
    }));
    saving.value = false;
    if (r) {
      rulesSessionCache.data = null;
      rules.value = [...rules.value, r];
      showForm.value = false;
      newName.value = "";
      newPrompt.value = "";
    }
  });

  return (
    <div class="rul-page">
      <div class="rul-header">
        <h1 class="rul-title">Rules</h1>
        <button class="rul-btn-add" onClick$={() => { showForm.value = !showForm.value; }}>
          {showForm.value ? "Cancel" : "+ New Rule"}
        </button>
      </div>

      {showForm.value && (
        <div class="rul-form">
          <p class="rul-form-title">New Rule</p>
          <label class="rul-label">Name (optional)</label>
          <input
            class="rul-input"
            placeholder="e.g. Auto-label newsletters"
            value={newName.value}
            onInput$={(e) => { newName.value = (e.target as HTMLInputElement).value; }}
          />
          <label class="rul-label">Prompt (describe what the rule should do)</label>
          <textarea
            class="rul-input rul-textarea"
            placeholder="If the email is a newsletter, label it Newsletter and mark as read."
            value={newPrompt.value}
            onInput$={(e) => { newPrompt.value = (e.target as HTMLTextAreaElement).value; }}
          />
          <div class="rul-form-actions">
            <button class="rul-btn" onClick$={() => { showForm.value = false; }}>Cancel</button>
            <button
              class="rul-btn-add"
              onClick$={handleCreate}
              disabled={saving.value || !newPrompt.value.trim()}
            >
              {saving.value ? "Saving…" : "Create Rule"}
            </button>
          </div>
        </div>
      )}

      {loading.value && <div class="rul-empty">Loading rules…</div>}
      {error.value && <div class="rul-empty" style="color:#ef4444">{error.value}</div>}

      {!loading.value && !error.value && (
        <div class="rul-list">
          {rules.value.length === 0
            ? <div class="rul-empty">No rules yet. Create one to automate triage.</div>
            : rules.value.map(rule => (
              <div key={rule.id} class="rul-card" data-hover>
                <span class="rul-drag">⠿</span>
                <div class="rul-info">
                  <p class="rul-name">{rule.name ?? "Unnamed Rule"}</p>
                  <p class="rul-prompt">{rule.prompt}</p>
                </div>
                <div class="rul-actions">
                  <button
                    class={`rul-toggle ${rule.is_enabled ? "rul-toggle-on" : "rul-toggle-off"}`}
                    title={rule.is_enabled ? "Enabled — click to disable" : "Disabled — click to enable"}
                    onClick$={() => handleToggle(rule)}
                  />
                  <button
                    class="rul-btn rul-btn-danger"
                    onClick$={() => handleDelete(rule.id)}
                  >Delete</button>
                </div>
              </div>
            ))
          }
        </div>
      )}
    </div>
  );
});

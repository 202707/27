// src/routes/dashboard/inbox/address-rules/index.tsx
//
// WHAT: Address Rules management page — allow/block list by pattern, direction, action.
// HOW:  Pure Qwik SSG. All data in useVisibleTask$, module-level cache.
//       safeInvoke (1500ms) on all IPC. CSS-only hover via data-* attrs.
// RULES: No server$, no routeLoader$, no routeAction$. Tracks ctx.activeProfileId.
//        Design tokens: var(--surface-1), var(--surface-2), var(--surface-3),
//                       var(--border), var(--accent), var(--text-primary), var(--text-secondary).

import {
  component$, useSignal, useVisibleTask$, useStyles$, $,
} from "@builder.io/qwik";
import type { InboxAddressRule } from "~/lib/types";
import {
  inboxListAddressRules, inboxAddAddressRule, inboxRemoveAddressRule,
} from "~/lib/ipc";
import { useAppContext } from "~/lib/app-context";

// ── Module-level session cache ─────────────────────────────────────────────────
const addrRulesCache: { data: InboxAddressRule[] | null; profileId: string | null } = {
  data: null,
  profileId: "",
};

async function safeInvoke<T>(fn: () => Promise<T>, _timeout = 1500): Promise<T | null> {
  try { return await Promise.race([fn(), new Promise<null>((_, rj) => setTimeout(() => rj(new Error("timeout")), _timeout))]) as T; }
  catch { return null; }
}

const ACTION_COLOR: Record<string, string> = {
  allow: "#059669", block: "#ef4444",
};
const DIR_LABEL: Record<string, string> = { in: "Inbound", out: "Outbound" };

const CSS = `
.adr-page { padding: 1.5rem; display: flex; flex-direction: column; gap: 1.5rem; }
.adr-header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
.adr-title { font-size: 1.125rem; font-weight: 600; color: var(--text-primary); margin: 0; }
.adr-btn-add { padding: 0.375rem 1rem; border-radius: 0.5rem; font-size: 0.8125rem; font-weight: 500; background: var(--accent); color: #fff; border: none; cursor: pointer; transition: opacity 0.15s; }
.adr-btn-add:hover { opacity: 0.85; }
.adr-table { background: var(--surface-1); border: 1px solid var(--border); border-radius: 0.75rem; overflow: hidden; }
.adr-thead { display: grid; grid-template-columns: 2fr 6rem 6rem 7rem 7rem 3rem; padding: 0 1rem; border-bottom: 1px solid var(--border); height: 36px; align-items: center; gap: 0.5rem; font-size: 0.75rem; color: var(--text-secondary); font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; }
.adr-row { display: grid; grid-template-columns: 2fr 6rem 6rem 7rem 7rem 3rem; padding: 0.75rem 1rem; border-bottom: 1px solid var(--border); align-items: center; gap: 0.5rem; }
.adr-row:last-child { border-bottom: none; }
.adr-row[data-hover]:hover { background: var(--surface-3); }
.adr-pattern { font-size: 0.875rem; font-weight: 500; color: var(--text-primary); font-family: monospace; word-break: break-all; }
.adr-cell { font-size: 0.8125rem; color: var(--text-secondary); }
.adr-badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 0.6875rem; font-weight: 600; color: #fff; text-transform: uppercase; }
.adr-del { padding: 0.25rem 0.5rem; border-radius: 0.375rem; font-size: 0.75rem; border: 1px solid #ef4444; color: #ef4444; background: transparent; cursor: pointer; transition: background 0.15s; }
.adr-del:hover { background: #fef2f2; }
.adr-form { background: var(--surface-1); border: 1px solid var(--border); border-radius: 0.75rem; padding: 1.25rem; display: flex; flex-direction: column; gap: 0.75rem; }
.adr-form-title { font-size: 0.9375rem; font-weight: 600; color: var(--text-primary); margin: 0; }
.adr-label { font-size: 0.8125rem; font-weight: 500; color: var(--text-secondary); }
.adr-input { width: 100%; padding: 0.5rem 0.75rem; border-radius: 0.5rem; border: 1px solid var(--border); background: var(--surface-2); color: var(--text-primary); font-size: 0.875rem; box-sizing: border-box; }
.adr-select { appearance: none; }
.adr-row-form { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 0.75rem; }
.adr-form-actions { display: flex; gap: 0.5rem; justify-content: flex-end; }
.adr-empty { padding: 3rem; text-align: center; color: var(--text-secondary); font-size: 0.875rem; }
@media (max-width: 768px) {
  .adr-thead { display: none; }
  .adr-row { grid-template-columns: 1fr; gap: 0.25rem; }
  .adr-row-form { grid-template-columns: 1fr; }
}
`;

export default component$(() => {
  useStyles$(CSS);
  const ctx = useAppContext();
  const rules = useSignal<InboxAddressRule[]>([]);
  const loading = useSignal(true);
  const error = useSignal("");
  const showForm = useSignal(false);
  const saving = useSignal(false);

  // Form state
  const fPattern = useSignal("");
  const fDirection = useSignal<"in" | "out">("in");
  const fAction = useSignal<"allow" | "block">("block");
  const fReason = useSignal<"manual" | "policy" | "bounce" | "complaint">("manual");

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const pid = track(() => ctx.activeProfileId.value);
    if (!pid) return;
    if (addrRulesCache.data && addrRulesCache.profileId === pid) {
      rules.value = addrRulesCache.data;
      loading.value = false;
      return;
    }
    loading.value = true;
    error.value = "";
    const result = await safeInvoke(inboxListAddressRules);
    if (result) {
      addrRulesCache.data = result;
      addrRulesCache.profileId = pid;
      rules.value = result;
    } else {
      error.value = "Failed to load address rules.";
    }
    loading.value = false;
  });

  const handleDelete = $(async (id: string) => {
    if (!confirm("Remove this address rule?")) return;
    const r = await safeInvoke(() => inboxRemoveAddressRule(id));
    if (r !== null) {
      addrRulesCache.data = null;
      rules.value = rules.value.filter(x => x.id !== id);
    }
  });

  const handleCreate = $(async () => {
    if (!fPattern.value.trim()) return;
    saving.value = true;
    const r = await safeInvoke(() => inboxAddAddressRule({
      pattern: fPattern.value.trim(),
      direction: fDirection.value,
      action: fAction.value,
      reason: fReason.value,
      source: "manual",
      mailboxId: undefined,
    }));
    saving.value = false;
    if (r) {
      addrRulesCache.data = null;
      rules.value = [...rules.value, r];
      showForm.value = false;
      fPattern.value = "";
    }
  });

  return (
    <div class="adr-page">
      <div class="adr-header">
        <h1 class="adr-title">Address Rules</h1>
        <button class="adr-btn-add" onClick$={() => { showForm.value = !showForm.value; }}>
          {showForm.value ? "Cancel" : "+ Add Rule"}
        </button>
      </div>

      {showForm.value && (
        <div class="adr-form">
          <p class="adr-form-title">New Address Rule</p>
          <label class="adr-label">Pattern (email, domain, or wildcard e.g. *@spam.com)</label>
          <input
            class="adr-input"
            placeholder="e.g. noreply@example.com or *@newsletter.com"
            value={fPattern.value}
            onInput$={(e) => { fPattern.value = (e.target as HTMLInputElement).value; }}
          />
          <div class="adr-row-form">
            <div>
              <label class="adr-label">Direction</label>
              <select
                class="adr-input adr-select"
                value={fDirection.value}
                onChange$={(e) => { fDirection.value = (e.target as HTMLSelectElement).value as "in" | "out"; }}
              >
                <option value="in">Inbound</option>
                <option value="out">Outbound</option>
              </select>
            </div>
            <div>
              <label class="adr-label">Action</label>
              <select
                class="adr-input adr-select"
                value={fAction.value}
                onChange$={(e) => { fAction.value = (e.target as HTMLSelectElement).value as "allow" | "block"; }}
              >
                <option value="block">Block</option>
                <option value="allow">Allow</option>
              </select>
            </div>
            <div>
              <label class="adr-label">Reason</label>
              <select
                class="adr-input adr-select"
                value={fReason.value}
                onChange$={(e) => { fReason.value = (e.target as HTMLSelectElement).value as "manual" | "policy" | "bounce" | "complaint"; }}
              >
                <option value="manual">Manual</option>
                <option value="policy">Policy</option>
                <option value="bounce">Bounce</option>
                <option value="complaint">Complaint</option>
              </select>
            </div>
          </div>
          <div class="adr-form-actions">
            <button class="adr-input" style="width:auto" onClick$={() => { showForm.value = false; }}>Cancel</button>
            <button
              class="adr-btn-add"
              onClick$={handleCreate}
              disabled={saving.value || !fPattern.value.trim()}
            >
              {saving.value ? "Saving…" : "Add Rule"}
            </button>
          </div>
        </div>
      )}

      {loading.value && <div class="adr-empty">Loading address rules…</div>}
      {error.value && <div class="adr-empty" style="color:#ef4444">{error.value}</div>}

      {!loading.value && !error.value && (
        <div class="adr-table">
          <div class="adr-thead">
            <span>Pattern</span>
            <span>Direction</span>
            <span>Action</span>
            <span>Reason</span>
            <span>Source</span>
            <span></span>
          </div>
          {rules.value.length === 0
            ? <div class="adr-empty">No address rules. Add one to allow or block senders.</div>
            : rules.value.map(rule => (
              <div key={rule.id} class="adr-row" data-hover>
                <div class="adr-pattern">{rule.pattern}</div>
                <div class="adr-cell">{DIR_LABEL[rule.direction] ?? rule.direction}</div>
                <div class="adr-cell">
                  <span
                    class="adr-badge"
                    style={`background: ${ACTION_COLOR[rule.action] ?? "#6B7280"}`}
                  >{rule.action}</span>
                </div>
                <div class="adr-cell">{rule.reason}</div>
                <div class="adr-cell">{rule.source}</div>
                <div>
                  <button class="adr-del" onClick$={() => handleDelete(rule.id)}>✕</button>
                </div>
              </div>
            ))
          }
        </div>
      )}
    </div>
  );
});

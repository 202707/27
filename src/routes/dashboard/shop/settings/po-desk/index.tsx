// src/routes/dashboard/shop/settings/po-desk/index.tsx
//
// PO Desk Settings — styled identically to Shop Inventory (inventory/index.tsx).
// Controls:
//   - po_desk_flags (enable Purchasing + Intake Desk, purchase accounting toggle)
//   - doc_policy (matching mode, tolerances, credit limit, approver != creator)
//   - Chunked purchase journal backfill for historical goods receipts / vendor bills

import { component$, useSignal, useVisibleTask$, useContext, useStylesScoped$, $ } from "@builder.io/qwik";
import { LuRefreshCw, LuSave, LuPlay, LuChevronDown } from "@qwikest/icons/lucide";
import { AppContext } from "~/lib/app-context";
import { ThemedNumberInput } from "~/components/shop/ThemedNumberInput";
import {
  shopGetPoDeskFlags,
  shopSetPoDeskFlags,
  shopGetDocPolicy,
  shopSetDocPolicy,
  shopBackfillPurchaseJournals,
} from "~/lib/ipc";
import type { DocPolicy, PoDeskFlags } from "~/lib/types";

const STYLES = `
  .inv-stats-wrapper { width: 100%; display: flex; flex-direction: column; gap: 0.5rem; margin-bottom: 1rem; box-sizing: border-box; }
  .inv-stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 0.75rem; width: 100%; box-sizing: border-box; align-items: stretch; }
  .inv-stat-card { background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; padding: 0.75rem 1rem; display: flex; flex-direction: column; justify-content: space-between; transition: all 0.15s ease; box-sizing: border-box; }
  .inv-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 0.625rem; margin-bottom: 1rem; flex-wrap: wrap; }
  .inv-actions { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
  .inv-btn { display: inline-flex; align-items: center; justify-content: center; gap: 0.4rem; height: 2.25rem; padding: 0 0.875rem; border-radius: 0.375rem; font-size: 0.875rem; cursor: pointer; box-sizing: border-box; white-space: nowrap; transition: all 0.15s ease; }
  .inv-btn-primary { background: var(--button-primary-bg); color: var(--button-primary-text); border: none; font-weight: 600; }
  .inv-btn-secondary { background: var(--surface-2); color: var(--text-secondary); border: 1px solid var(--border); font-weight: 500; }
  .inv-btn-secondary:hover:not(:disabled) { background: var(--surface-3); color: var(--text-primary); }
  .inv-btn:disabled { opacity: 0.55; cursor: not-allowed; }
  @keyframes pb-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
  .pb-refresh-btn { height: 2.25rem; width: 2.25rem; padding: 0; border-radius: 0.375rem; background: var(--surface-2); border: 1px solid var(--border); color: var(--text-secondary); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: all 0.15s ease; flex-shrink: 0; }
  .pb-refresh-btn:hover:not(:disabled) { background: var(--surface-3); color: var(--text-primary); }
  .pb-refresh-spinning { animation: pb-spin 0.75s linear infinite; }
  .ps-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 0.75rem; }
  .ps-card { background: var(--surface-2); border: 1px solid var(--border); border-radius: 0.5rem; overflow: hidden; }
  .ps-card-head { background: var(--surface-3); border-bottom: 1px solid var(--border); padding: 0.625rem 1rem; font-size: 0.75rem; font-weight: 600; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.04em; }
  .ps-card-body { padding: 0.25rem 1rem; }
  .ps-row { display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 0.75rem 0; border-bottom: 1px solid var(--border); }
  .ps-row:last-child { border-bottom: none; }
  .ps-label { font-size: 0.875rem; font-weight: 500; color: var(--text-primary); }
  .ps-hint { font-size: 0.75rem; color: var(--text-secondary); margin-top: 0.15rem; }
  .ps-inp { width: 195px; height: 2.125rem; padding: 0 0.65rem; background: var(--field-fill); border: 1px solid var(--border); border-radius: 0.5rem; color: var(--text-primary); font-size: 0.8125rem; box-sizing: border-box; flex-shrink: 0; }
  .ps-inp:focus { outline: none; border-color: var(--accent, #3b82f6); }
  .pb-filter-btn { position: relative; display: inline-flex; flex-direction: row; align-items: center; justify-content: space-between; flex-wrap: nowrap; width: 195px; height: 2.125rem; padding: 0 0.65rem; border-radius: 0.5rem; font-size: 0.8125rem; font-weight: 500; cursor: pointer; box-sizing: border-box; white-space: nowrap; transition: all 0.15s ease; background: var(--field-fill); color: var(--text-primary); border: 1px solid var(--border); gap: 0.35rem; flex-shrink: 0; overflow: hidden; }
  .pb-filter-btn:hover { border-color: var(--border-hover, var(--accent, #3b82f6)); }
  .pb-filter-btn-label { display: inline-block; font-size: 0.8125rem; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; line-height: 1.2; }
  .pb-filter-chevron { margin-left: 0.15rem; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; color: var(--text-secondary); line-height: 1; }
  .pb-filter-overlay-select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; z-index: 2; }
  .ps-switch { position: relative; display: inline-flex; align-items: center; cursor: pointer; flex-shrink: 0; }
  .ps-switch input { width: 1rem; height: 1rem; accent-color: var(--accent, #3b82f6); cursor: pointer; }
  .ps-banner-ok { margin-bottom: 0.75rem; padding: 0.625rem 0.875rem; border-radius: 0.5rem; background: rgba(16,185,129,0.12); color: #10b981; border: 1px solid rgba(16,185,129,0.3); font-size: 0.8125rem; font-weight: 500; }
  .ps-banner-err { margin-bottom: 0.75rem; padding: 0.625rem 0.875rem; border-radius: 0.5rem; background: rgba(239,68,68,0.12); color: #ef4444; border: 1px solid rgba(239,68,68,0.3); font-size: 0.8125rem; font-weight: 500; }
  @media (max-width: 640px) {
    .inv-stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .ps-grid { grid-template-columns: 1fr; }
    .ps-row { flex-direction: column; align-items: stretch; gap: 0.4rem; }
    .ps-inp, .pb-filter-btn { width: 100%; }
  }
`;

const matchModeLabel = (m?: string) =>
  m === "three_way" ? "3-way" : m === "two_way" ? "2-way" : m === "none" ? "Direct" : "—";

export default component$(() => {
  useStylesScoped$(STYLES);

  const ctx = useContext(AppContext);
  const flags = useSignal<PoDeskFlags>({ enabled: false, purchase_accounting_enabled: false });
  const policy = useSignal<DocPolicy | null>(null);
  const msg = useSignal("");
  const err = useSignal("");
  const busy = useSignal(false);
  const refreshing = useSignal(false);

  const loadSettings = $(async () => {
    refreshing.value = true;
    try {
      const [f, p] = await Promise.all([shopGetPoDeskFlags(), shopGetDocPolicy()]);
      flags.value = f;
      policy.value = p;
    } finally {
      setTimeout(() => { refreshing.value = false; }, 300);
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const pid = track(() => ctx.activeProfileId.value);
    if (!pid) return;
    await loadSettings();
  });

  const saveAll = $(async () => {
    busy.value = true;
    msg.value = "";
    err.value = "";
    try {
      flags.value = await shopSetPoDeskFlags(flags.value);
      if (policy.value) {
        policy.value = await shopSetDocPolicy(policy.value);
      }
      msg.value = "PO Desk settings saved.";
    } catch (e: any) {
      err.value = String(e?.message ?? e);
    } finally {
      busy.value = false;
    }
  });

  const runBackfill = $(async () => {
    busy.value = true;
    msg.value = "";
    err.value = "";
    try {
      const r = await shopBackfillPurchaseJournals(50);
      msg.value = `Backfilled ${r.posted} receipt/bill journal(s). Failed: ${r.failed}. Remaining: ${r.remaining}.`;
    } catch (e: any) {
      err.value = String(e?.message ?? e);
    } finally {
      busy.value = false;
    }
  });

  return (
    <>
      {/* ── 1. Summary stat cards ────────────────────────────────────────── */}
      <div class="inv-stats-wrapper">
        <div class="inv-stats-grid">
          <div class="inv-stat-card">
            <div style={{ fontSize: "1.25rem", fontWeight: "700", color: flags.value.enabled ? "#10b981" : "var(--text-secondary)", lineHeight: 1.2 }}>
              {flags.value.enabled ? "Enabled" : "Hidden"}
            </div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>PO Desk UI</div>
          </div>
          <div class="inv-stat-card">
            <div style={{ fontSize: "1.25rem", fontWeight: "700", color: flags.value.purchase_accounting_enabled ? "#10b981" : "var(--text-secondary)", lineHeight: 1.2 }}>
              {flags.value.purchase_accounting_enabled ? "Auto-Post" : "Manual"}
            </div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Purchase Accounting</div>
          </div>
          <div class="inv-stat-card">
            <div style={{ fontSize: "1.25rem", fontWeight: "700", color: "var(--text-primary)", lineHeight: 1.2 }}>
              {matchModeLabel(policy.value?.matching.mode)}
            </div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Bill Match Mode</div>
          </div>
          <div class="inv-stat-card">
            <div style={{ fontSize: "1.25rem", fontWeight: "700", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums", lineHeight: 1.2 }}>
              {`${policy.value?.matching.price_tol_pct ?? 0}% / ${policy.value?.matching.qty_tol_pct ?? 0}%`}
            </div>
            <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem" }}>Price / Qty Tolerance</div>
          </div>
        </div>
      </div>

      {/* ── 2. Toolbar ───────────────────────────────────────────────────── */}
      <div class="inv-toolbar">
        <div>
          <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--text-primary)" }}>PO Desk Settings</div>
          <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Approvals, 2-way/3-way matching tolerances, credit limits, and purchase accounting.</div>
        </div>
        <div class="inv-actions">
          <button type="button" class="inv-btn inv-btn-secondary" disabled={busy.value} onClick$={runBackfill}>
            <LuPlay style={{ width: "0.875rem", height: "0.875rem" }} />
            Post Past Bills (50)
          </button>
          <button type="button" class="inv-btn inv-btn-primary" disabled={busy.value} onClick$={saveAll}>
            <LuSave style={{ width: "0.875rem", height: "0.875rem" }} />
            Save Settings
          </button>
          <button type="button" class="pb-refresh-btn" disabled={refreshing.value} title="Refresh settings" onClick$={loadSettings}>
            <LuRefreshCw class={refreshing.value ? "pb-refresh-spinning" : ""} style={{ width: "0.875rem", height: "0.875rem" }} />
          </button>
        </div>
      </div>

      {msg.value && <div class="ps-banner-ok">{msg.value}</div>}
      {err.value && <div class="ps-banner-err">{err.value}</div>}

      {/* ── 3. Settings cards ────────────────────────────────────────────── */}
      <div class="ps-grid">
        <div class="ps-card">
          <div class="ps-card-head">Feature Flags & Accounting</div>
          <div class="ps-card-body">
            <div class="ps-row">
              <div>
                <div class="ps-label">Enable Purchasing & Intake Desk UI</div>
                <div class="ps-hint">Show PO Desk sub-cards and route AI purchase invoices through Desk review.</div>
              </div>
              <label class="ps-switch">
                <input
                  type="checkbox"
                  checked={flags.value.enabled}
                  onChange$={(e) => {
                    flags.value = { ...flags.value, enabled: (e.currentTarget as HTMLInputElement).checked };
                  }}
                />
              </label>
            </div>
            <div class="ps-row">
              <div>
                <div class="ps-label">Auto-post Receipts & Bills to Accounts</div>
                <div class="ps-hint">Posts balanced DR Inventory (1200) / CR GR/IR (2050) or AP (2001) entries automatically.</div>
              </div>
              <label class="ps-switch">
                <input
                  type="checkbox"
                  checked={flags.value.purchase_accounting_enabled}
                  onChange$={(e) => {
                    flags.value = { ...flags.value, purchase_accounting_enabled: (e.currentTarget as HTMLInputElement).checked };
                  }}
                />
              </label>
            </div>
            <div class="ps-row">
              <div>
                <div class="ps-label">Historical Purchase Backfill</div>
                <div class="ps-hint">Idempotently posts up to 50 older goods receipts & vendor bills missing journal entries.</div>
              </div>
              <button type="button" class="inv-btn inv-btn-secondary" style={{ height: "2rem", fontSize: "0.75rem" }} disabled={busy.value} onClick$={runBackfill}>
                Run Batch of 50
              </button>
            </div>
          </div>
        </div>

        {policy.value && (
          <div class="ps-card">
            <div class="ps-card-head">Matching & Controls</div>
            <div class="ps-card-body">
              <div class="ps-row">
                <div>
                  <div class="ps-label">Match Mode</div>
                  <div class="ps-hint">Controls validation before posting a vendor bill.</div>
                </div>
                <div class="pb-filter-btn">
                  <span class="pb-filter-btn-label">
                    {policy.value.matching.mode === "three_way"
                      ? "3-way (PO / Receipt / Bill)"
                      : policy.value.matching.mode === "two_way"
                        ? "2-way (PO / Bill)"
                        : "None (direct purchase)"}
                  </span>
                  <span class="pb-filter-chevron">
                    <LuChevronDown style={{ width: "0.8rem", height: "0.8rem" }} />
                  </span>
                  <select
                    aria-label="Match Mode"
                    class="pb-filter-overlay-select"
                    value={policy.value.matching.mode}
                    onChange$={(e) => {
                      const mode = (e.currentTarget as HTMLSelectElement).value as "none" | "two_way" | "three_way";
                      policy.value = { ...policy.value!, matching: { ...policy.value!.matching, mode } };
                    }}
                  >
                    <option value="three_way">3-way (PO / Receipt / Bill)</option>
                    <option value="two_way">2-way (PO / Bill)</option>
                    <option value="none">None (direct purchase)</option>
                  </select>
                </div>
              </div>
              <div class="ps-row">
                <div>
                  <div class="ps-label">Price Tolerance (%)</div>
                  <div class="ps-hint">Variance allowed between bill unit price and PO price.</div>
                </div>
                <ThemedNumberInput
                  width="195px"
                  value={String(policy.value.matching.price_tol_pct)}
                  onValueChange$={$((val: string) => {
                    const v = Number(val) || 0;
                    policy.value = { ...policy.value!, matching: { ...policy.value!.matching, price_tol_pct: v } };
                  })}
                />
              </div>
              <div class="ps-row">
                <div>
                  <div class="ps-label">Quantity Tolerance (%)</div>
                  <div class="ps-hint">Over-receipt tolerance allowed against open PO lines.</div>
                </div>
                <ThemedNumberInput
                  width="195px"
                  value={String(policy.value.matching.qty_tol_pct)}
                  onValueChange$={$((val: string) => {
                    const v = Number(val) || 0;
                    policy.value = { ...policy.value!, matching: { ...policy.value!.matching, qty_tol_pct: v } };
                  })}
                />
              </div>
              <div class="ps-row">
                <div>
                  <div class="ps-label">Customer Credit Limit Check</div>
                  <div class="ps-hint">Action when confirming a sales order above credit limit.</div>
                </div>
                <div class="pb-filter-btn">
                  <span class="pb-filter-btn-label">
                    {policy.value.credit_limit === "warn" ? "Warn" : policy.value.credit_limit === "block" ? "Block" : "Off"}
                  </span>
                  <span class="pb-filter-chevron">
                    <LuChevronDown style={{ width: "0.8rem", height: "0.8rem" }} />
                  </span>
                  <select
                    aria-label="Customer Credit Limit Check"
                    class="pb-filter-overlay-select"
                    value={policy.value.credit_limit}
                    onChange$={(e) => {
                      const v = (e.currentTarget as HTMLSelectElement).value as "warn" | "block" | "off";
                      policy.value = { ...policy.value!, credit_limit: v };
                    }}
                  >
                    <option value="warn">Warn</option>
                    <option value="block">Block</option>
                    <option value="off">Off</option>
                  </select>
                </div>
              </div>
              <div class="ps-row">
                <div>
                  <div class="ps-label">Require Approver ≠ Creator</div>
                  <div class="ps-hint">Enforces separation of duties on PO approvals.</div>
                </div>
                <label class="ps-switch">
                  <input
                    type="checkbox"
                    checked={policy.value.approval.require_different_approver}
                    onChange$={(e) => {
                      policy.value = {
                        ...policy.value!,
                        approval: {
                          ...policy.value!.approval,
                          require_different_approver: (e.currentTarget as HTMLInputElement).checked,
                        },
                      };
                    }}
                  />
                </label>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
});

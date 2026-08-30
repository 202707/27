// src/routes/dashboard/shop/products/reorder/index.tsx
//
// Phase 2 — Reorder / Low Stock Alerts
//
// How shop_reorder_rules works:
//   One rule per (item_id, warehouse_id) pair (UNIQUE index).
//   When stock (SUM qty_in - SUM qty_out from ledger) ≤ min_qty,
//   the item is flagged here. reorder_qty is just a reminder—nothing automatic.
//   shop_set_reorder_rule uses ON CONFLICT DO UPDATE so editing overwrites.
//
// IPC: shop_get_low_stock_items, shop_set_reorder_rule (via SetReorderAlertSlideOver)

import {
  component$,
  useSignal,
  useContext,
  useVisibleTask$,
  $,
} from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { SetReorderAlertSlideOver } from "~/components/shop/SetReorderAlertSlideOver";
import { ProductsCtx, type LowStockItem } from "../layout";

const fmt = (n: number) => (n % 1 === 0 ? String(n) : n.toFixed(2));

const smallInp = {
  height: "1.875rem",
  width: "5.5rem",
  padding: "0 0.5rem",
  background: "var(--field-fill)",
  border: "1px solid var(--border)",
  borderRadius: "0.25rem",
  color: "var(--text-primary)",
  fontSize: "0.8125rem",
  outline: "none",
  boxSizing: "border-box" as const,
};

export default component$(() => {
  const store = useContext(ProductsCtx);
  const items   = useSignal<LowStockItem[]>(store.lowStockItems);
  const loading = useSignal(store.loading && store.lowStockItems.length === 0);
  const showAlert = useSignal(false);

  // Sync with store
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const sItems = track(() => store.lowStockItems);
    const sLoad = track(() => store.loading);
    if (sItems.length > 0) {
      items.value = sItems;
      loading.value = false;
    }
    if (!sLoad) {
      loading.value = false;
    }
  });

  // Inline edit state
  const editingKey  = useSignal<string | null>(null);
  const editMin     = useSignal("0");
  const editReorder = useSignal("0");
  const editSaving  = useSignal(false);

  const load = $(async () => {
    if (items.value.length === 0) loading.value = true;
    try {
      const res = await invoke<LowStockItem[]>("shop_get_low_stock_items", {});
      items.value = res;
      store.lowStockItems = res;
    } catch (e) {
      console.error("[Reorder] load failed:", e);
    } finally {
      loading.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    if (items.value.length === 0) await load();
  });

  const startEdit = $((item: LowStockItem) => {
    editingKey.value  = `${item.item_id}::${item.warehouse_id}`;
    editMin.value     = String(item.min_qty);
    editReorder.value = String(item.reorder_qty);
  });

  const saveEdit = $(async (item: LowStockItem) => {
    editSaving.value = true;
    try {
      await invoke("shop_set_reorder_rule", {
        data: {
          item_id:      item.item_id,
          warehouse_id: item.warehouse_id,
          min_qty:      parseFloat(editMin.value)    || 0,
          reorder_qty:  parseFloat(editReorder.value) || 0,
        },
      });
      editingKey.value = null;
      await load();
      store.refresh();
    } catch (e) {
      console.error("[Reorder] inline save failed:", e);
    } finally {
      editSaving.value = false;
    }
  });

  return (
    <>
      {/* ── SetReorderAlert panel ─────────────────────────────────────────── */}
      <SetReorderAlertSlideOver
        open={showAlert}
        onSaved$={load}
      />

      {/* ── Page header ──────────────────────────────────────────────────── */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.25rem" }}>
        <div>
          <h2 style={{ fontSize: "1rem", fontWeight: "600", color: "var(--text-primary)", margin: 0 }}>Reorder Alerts</h2>
          <p style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", margin: "0.25rem 0 0" }}>
            Items flagged when stock falls at or below their minimum.
          </p>
        </div>
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button type="button" onClick$={load}
            style={{ display: "flex", alignItems: "center", gap: "0.35rem", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.375rem", padding: "0 0.75rem", height: "2.25rem", fontSize: "0.8125rem", color: "var(--text-secondary)", cursor: "pointer" }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 4v6h-6"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
            Refresh
          </button>
          <button type="button" onClick$={() => { showAlert.value = true; }}
            style={{ display: "flex", alignItems: "center", gap: "0.4rem", background: "var(--button-primary-bg)", color: "var(--button-primary-text)", border: "none", borderRadius: "0.375rem", padding: "0 0.875rem", height: "2.25rem", fontSize: "0.875rem", fontWeight: "600", cursor: "pointer" }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Set Alert
          </button>
        </div>
      </div>

      {/* ── Content ──────────────────────────────────────────────────────── */}
      {loading.value ? (
        <div style={{ textAlign: "center", padding: "3rem 0", color: "var(--text-secondary)", fontSize: "0.875rem" }}>
          Checking stock levels…
        </div>
      ) : items.value.length === 0 ? (
        <div style={{ textAlign: "center", padding: "4rem 0" }}>
          <div style={{ fontSize: "2.5rem", marginBottom: "0.75rem" }}>🔔</div>
          <div style={{ fontSize: "0.9375rem", fontWeight: "600", color: "var(--text-primary)", marginBottom: "0.375rem" }}>
            No alerts triggered
          </div>
          <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", marginBottom: "1.5rem", maxWidth: "22rem", margin: "0 auto 1.5rem" }}>
            All items are above their reorder minimums, or no alerts have been set yet.
          </div>
          <button type="button" onClick$={() => { showAlert.value = true; }}
            style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", background: "var(--button-primary-bg)", color: "var(--button-primary-text)", border: "none", borderRadius: "0.375rem", padding: "0 1.25rem", height: "2.5rem", fontSize: "0.9375rem", fontWeight: "600", cursor: "pointer" }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Set your first alert
          </button>
        </div>
      ) : (
        <div style={{ overflowX: "auto", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.5rem" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
            <thead>
              <tr style={{ background: "var(--surface-3)", borderBottom: "1px solid var(--border)" }}>
                {["Item", "Warehouse", "On Hand", "Min Qty", "Reorder Qty", ""].map(h => (
                  <th key={h} style={{ padding: "0.625rem 0.875rem", textAlign: "left", fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.75rem", textTransform: "uppercase", letterSpacing: "0.04em", whiteSpace: "nowrap" }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.value.map(item => {
                const key      = `${item.item_id}::${item.warehouse_id}`;
                const isEditing = editingKey.value === key;
                const isZero   = item.qty_on_hand <= 0;
                return (
                  <tr key={key} style={{ borderBottom: "1px solid var(--border)" }}>
                    {/* Item name + LOW badge */}
                    <td style={{ padding: "0.625rem 0.875rem" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                        <span style={{ fontWeight: "500", color: "var(--text-primary)" }}>{item.item_name}</span>
                        <span style={{ fontSize: "0.68rem", fontWeight: "700", background: isZero ? "rgba(239,68,68,0.12)" : "rgba(245,158,11,0.12)", color: isZero ? "var(--error)" : "#f59e0b", border: `1px solid ${isZero ? "rgba(239,68,68,0.3)" : "rgba(245,158,11,0.3)"}`, borderRadius: "0.2rem", padding: "0.05rem 0.35rem", letterSpacing: "0.04em" }}>
                          {isZero ? "OUT" : "LOW"}
                        </span>
                      </div>
                      {item.sku && <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontFamily: "monospace", marginTop: "0.1rem" }}>{item.sku}</div>}
                    </td>

                    <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)" }}>{item.warehouse_name}</td>

                    {/* On hand — colored by severity */}
                    <td style={{ padding: "0.625rem 0.875rem" }}>
                      <span style={{ fontWeight: "700", color: isZero ? "var(--error)" : "#f59e0b", fontVariantNumeric: "tabular-nums" }}>
                        {fmt(item.qty_on_hand)}
                      </span>
                    </td>

                    {/* Editable min / reorder */}
                    {isEditing ? (
                      <>
                        <td style={{ padding: "0.5rem 0.875rem" }}>
                          <input type="number" min="0" step="1" value={editMin.value}
                            onInput$={(e) => { editMin.value = (e.target as HTMLInputElement).value; }}
                            style={smallInp} />
                        </td>
                        <td style={{ padding: "0.5rem 0.875rem" }}>
                          <input type="number" min="0" step="1" value={editReorder.value}
                            onInput$={(e) => { editReorder.value = (e.target as HTMLInputElement).value; }}
                            style={smallInp} />
                        </td>
                        <td style={{ padding: "0.5rem 0.875rem" }}>
                          <div style={{ display: "flex", gap: "0.375rem" }}>
                            <button type="button" disabled={editSaving.value}
                              onClick$={$(() => saveEdit(item))}
                              style={{ height: "1.875rem", padding: "0 0.625rem", background: "var(--button-primary-bg)", color: "var(--button-primary-text)", border: "none", borderRadius: "0.25rem", fontSize: "0.8125rem", fontWeight: "600", cursor: "pointer" }}>
                              {editSaving.value ? "…" : "Save"}
                            </button>
                            <button type="button" onClick$={() => { editingKey.value = null; }}
                              style={{ height: "1.875rem", padding: "0 0.5rem", background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border)", borderRadius: "0.25rem", fontSize: "0.8125rem", cursor: "pointer" }}>
                              ✕
                            </button>
                          </div>
                        </td>
                      </>
                    ) : (
                      <>
                        <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>{fmt(item.min_qty)}</td>
                        <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>{fmt(item.reorder_qty)}</td>
                        <td style={{ padding: "0.625rem 0.875rem" }}>
                          <button type="button" onClick$={$(() => startEdit(item))}
                            style={{ height: "1.875rem", padding: "0 0.625rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.25rem", fontSize: "0.75rem", color: "var(--text-secondary)", cursor: "pointer" }}>
                            Edit
                          </button>
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
});

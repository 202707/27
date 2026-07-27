// src/components/shop/ReceiveStockSlideOver.tsx
//
// WHAT: Slide-over panel for receiving goods from a vendor.
//       Uses VendorLookupSlideOver to pick a vendor.
//
// IPC: shop_list_items, shop_list_warehouses, shop_receive_stock

import {
  component$,
  useSignal,
  useVisibleTask$,
  $,
  type Signal,
  type PropFunction,
} from "@builder.io/qwik";
import { LuPlus, LuTrash2, LuLoader } from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import { invoke } from "@tauri-apps/api/core";
import { VendorLookupSlideOver, type VendorBasic } from "~/components/shop/VendorLookupSlideOver";

interface ShopItem { id: string; name: string; price: number; cost_price: number; sku?: string; }
interface Warehouse { id: string; name: string; is_default: number; }

export interface ReceiveStockSlideOverProps {
  open: Signal<boolean>;
  onSaved$: PropFunction<() => void>;
}

interface ReceiveLine {
  item_id: string;
  item_name: string;
  qty: number;
  cost: number;
}

const inputStyle = {
  width: "100%",
  height: "2.25rem",
  padding: "0 0.75rem",
  background: "var(--field-fill)",
  border: "1px solid var(--border)",
  borderRadius: "0.375rem",
  color: "var(--text-primary)",
  fontSize: "0.875rem",
  outline: "none",
  boxSizing: "border-box" as const,
};

const labelStyle = {
  display: "block",
  fontSize: "0.8125rem",
  fontWeight: "500" as const,
  color: "var(--text-secondary)",
  marginBottom: "0.375rem",
};

export const ReceiveStockSlideOver = component$<ReceiveStockSlideOverProps>(({ open, onSaved$ }) => {
  const items       = useSignal<ShopItem[]>([]);
  const warehouses  = useSignal<Warehouse[]>([]);
  const lines       = useSignal<ReceiveLine[]>([{ item_id: "", item_name: "", qty: 1, cost: 0 }]);
  const pickedVendor = useSignal<VendorBasic | null>(null);
  const showVendorPicker = useSignal(false);
  const warehouseId = useSignal("");
  const notes       = useSignal("");
  const saving      = useSignal(false);
  const error       = useSignal<string | null>(null);
  const loaded      = useSignal(false);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const isOpen = track(() => open.value);
    if (!isOpen || loaded.value) return;
    try {
      const [its, whs] = await Promise.all([
        invoke<ShopItem[]>("shop_list_items", {}),
        invoke<Warehouse[]>("shop_list_warehouses", {}),
      ]);
      items.value = its;
      warehouses.value = whs;
      warehouseId.value = whs.find(w => w.is_default)?.id ?? whs[0]?.id ?? "";
      loaded.value = true;
    } catch (e) {
      console.error("[ReceiveStock] load failed:", e);
    }
  });

  const reset = $(() => {
    lines.value = [{ item_id: "", item_name: "", qty: 1, cost: 0 }];
    pickedVendor.value = null;
    notes.value = "";
    error.value = null;
  });

  const addLine = $(() => {
    lines.value = [...lines.value, { item_id: "", item_name: "", qty: 1, cost: 0 }];
  });

  const removeLine = $((idx: number) => {
    lines.value = lines.value.filter((_, i) => i !== idx);
  });

  const handleSave = $(async () => {
    const validLines = lines.value.filter(l => l.item_id && l.qty > 0);
    if (!validLines.length) { error.value = "Add at least one item with a quantity."; return; }
    saving.value = true;
    error.value = null;
    try {
      await invoke("shop_receive_stock", {
        data: {
          warehouse_id: warehouseId.value || null,
          vendor_id:    pickedVendor.value?.id   ?? null,
          vendor_name:  pickedVendor.value?.name ?? null,
          lines: validLines,
          notes: notes.value.trim() || null,
        },
      });
      open.value = false;
      reset();
      await onSaved$();
    } catch (e) {
      error.value = String(e);
    } finally {
      saving.value = false;
    }
  });

  return (
    <>
      <VendorLookupSlideOver
        open={showVendorPicker}
        onPicked$={$((v: VendorBasic) => { pickedVendor.value = v; })}
      />
      <SlideOver open={open} title="Receive Stock" subtitle="Record goods received from a vendor." width="520px">
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          {error.value && (
            <div style={{ padding: "0.75rem 1rem", background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)", borderRadius: "0.375rem", color: "var(--error)", fontSize: "0.8125rem" }}>
              {error.value}
            </div>
          )}

          {/* Vendor + Warehouse row */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <div>
              <label style={labelStyle}>Vendor / Supplier</label>
              {pickedVendor.value ? (
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", height: "2.25rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.375rem", padding: "0 0.5rem 0 0.75rem" }}>
                  <span style={{ flex: 1, fontWeight: "500", color: "var(--text-primary)", fontSize: "0.875rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {pickedVendor.value.name}
                  </span>
                  <button type="button" onClick$={() => { pickedVendor.value = null; }}
                    style={{ background: "transparent", border: "none", color: "var(--text-secondary)", cursor: "pointer", fontSize: "1rem", lineHeight: 1, padding: "0.1rem" }}>✕</button>
                </div>
              ) : (
                <button type="button" onClick$={() => { showVendorPicker.value = true; }}
                  style={{ width: "100%", height: "2.25rem", background: "var(--field-fill)", border: "1px dashed var(--border)", borderRadius: "0.375rem", color: "var(--text-secondary)", fontSize: "0.875rem", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.4rem", padding: "0 0.75rem" }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                  Pick vendor
                </button>
              )}
            </div>
            {/* Warehouse column */}
            <div>
              <label style={labelStyle}>Warehouse</label>
              <select value={warehouseId.value}
                onChange$={(e) => { warehouseId.value = (e.target as HTMLSelectElement).value; }}
                style={{ ...inputStyle, cursor: "pointer" }}>
                {warehouses.value.map(w => (
                  <option key={w.id} value={w.id}>{`${w.name}${w.is_default ? " (default)" : ""}`}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Line items */}
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.625rem" }}>
              <label style={{ ...labelStyle, marginBottom: 0 }}>Items Received</label>
              <button type="button" onClick$={addLine}
                style={{ display: "flex", alignItems: "center", gap: "0.25rem", background: "transparent", border: "none", color: "var(--accent)", fontSize: "0.8125rem", cursor: "pointer", fontWeight: "500" }}>
                <LuPlus style="width:0.875rem;height:0.875rem;" /> Add row
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {/* Header */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 5rem 6rem 2rem", gap: "0.5rem" }}>
                {["Item", "Qty", "Cost/unit", ""].map(h => (
                  <span key={h} style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontWeight: "500" }}>{h}</span>
                ))}
              </div>

              {lines.value.map((line, idx) => (
                <div key={idx} style={{ display: "grid", gridTemplateColumns: "1fr 5rem 6rem 2rem", gap: "0.5rem", alignItems: "center" }}>
                  <select
                    value={line.item_id}
                    onChange$={(e) => {
                      const sel = (e.target as HTMLSelectElement).value;
                      const item = items.value.find(i => i.id === sel);
                      lines.value = lines.value.map((l, i) =>
                        i === idx ? { ...l, item_id: sel, item_name: item?.name ?? "", cost: item?.cost_price ?? 0 } : l
                      );
                    }}
                    style={{ ...inputStyle, height: "2.125rem" }}>
                    <option value="">— pick item —</option>
                    {items.value.map(i => (
                      <option key={i.id} value={i.id}>{`${i.name}${i.sku ? ` (${i.sku})` : ""}`}</option>
                    ))}
                  </select>
                  <input type="number" min="0.01" step="0.01" value={String(line.qty)}
                    onInput$={(e) => {
                      const v = parseFloat((e.target as HTMLInputElement).value) || 0;
                      lines.value = lines.value.map((l, i) => i === idx ? { ...l, qty: v } : l);
                    }}
                    style={{ ...inputStyle, height: "2.125rem" }} />
                  <input type="number" min="0" step="0.01" value={String(line.cost)}
                    onInput$={(e) => {
                      const v = parseFloat((e.target as HTMLInputElement).value) || 0;
                      lines.value = lines.value.map((l, i) => i === idx ? { ...l, cost: v } : l);
                    }}
                    style={{ ...inputStyle, height: "2.125rem" }} />
                  {lines.value.length > 1 ? (
                    <button type="button" onClick$={$(() => removeLine(idx))}
                      style={{ background: "transparent", border: "none", color: "var(--text-secondary)", cursor: "pointer", display: "flex", alignItems: "center" }}>
                      <LuTrash2 style="width:0.875rem;height:0.875rem;" />
                    </button>
                  ) : <span />}
                </div>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label style={labelStyle}>Notes</label>
            <textarea value={notes.value}
              onInput$={(e) => { notes.value = (e.target as HTMLTextAreaElement).value; }}
              placeholder="Batch number, invoice number, anything useful…"
              style={{ ...inputStyle, height: "4rem", paddingTop: "0.5rem", resize: "vertical" as const }} />
          </div>

          {/* Footer */}
          <div style={{ position: "sticky", bottom: "-1.5rem", margin: "0 -1.5rem -1.5rem", padding: "1rem 1.5rem", background: "var(--surface-2)", borderTop: "1px solid var(--border)" }}>
            <button type="button" disabled={saving.value} onClick$={handleSave}
              style={{ width: "100%", height: "2.5rem", background: saving.value ? "var(--muted)" : "var(--button-primary-bg)", color: saving.value ? "var(--text-secondary)" : "var(--button-primary-text)", border: "none", borderRadius: "0.375rem", fontSize: "0.9375rem", fontWeight: "600", cursor: saving.value ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem" }}>
              {saving.value ? <><LuLoader style="width:1rem;height:1rem;" /> Saving…</> : "Save Receipt"}
            </button>
          </div>
        </div>
      </SlideOver>
    </>
  );
});

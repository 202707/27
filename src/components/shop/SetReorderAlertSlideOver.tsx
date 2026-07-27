// src/components/shop/SetReorderAlertSlideOver.tsx
//
// WHAT: Slide-over panel to create or update a reorder alert (shop_reorder_rules).
//       Explains how the rule works, lets you pick item + warehouse,
//       set Min Qty and Reorder Qty, then saves via shop_set_reorder_rule.
//
// PROPS:
//   open         — Signal<boolean> controls visibility
//   onSaved$     — called after a successful save (parent reloads list)
//   prefillItem  — optional { item_id, item_name } to pre-select
//
// IPC: shop_list_items, shop_list_warehouses, shop_set_reorder_rule

import {
  component$,
  useSignal,
  useVisibleTask$,
  useComputed$,
  $,
  type Signal,
  type PropFunction,
} from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import { SlideOver } from "~/components/SlideOver";

// ── Types ─────────────────────────────────────────────────────────────────────

interface ShopItem { id: string; name: string; sku?: string | null; }
interface Warehouse { id: string; name: string; is_default: number; }

export interface SetReorderAlertSlideOverProps {
  open: Signal<boolean>;
  onSaved$: PropFunction<() => void>;
  prefillItemId?: string;
}

// ── Style atoms ───────────────────────────────────────────────────────────────

const inp = {
  height: "2.375rem",
  width: "100%",
  padding: "0 0.75rem",
  background: "var(--field-fill)",
  border: "1px solid var(--border)",
  borderRadius: "0.375rem",
  color: "var(--text-primary)",
  fontSize: "0.875rem",
  outline: "none",
  boxSizing: "border-box" as const,
  fontFamily: "inherit",
};

const lbl = {
  display: "block",
  fontSize: "0.8125rem",
  fontWeight: "500" as const,
  color: "var(--text-secondary)",
  marginBottom: "0.375rem",
};

// ── Component ─────────────────────────────────────────────────────────────────

export const SetReorderAlertSlideOver = component$<SetReorderAlertSlideOverProps>(
  ({ open, onSaved$, prefillItemId }) => {
    const shopItems = useSignal<ShopItem[]>([]);
    const warehouses = useSignal<Warehouse[]>([]);
    const loading = useSignal(false);
    const saving = useSignal(false);
    const error = useSignal<string | null>(null);

    // Form state
    const itemId = useSignal(prefillItemId ?? "");
    const wareId = useSignal("");
    const minQty = useSignal("5");
    const reorderQty = useSignal("20");
    const search = useSignal("");

    // Load items + warehouses when panel opens
    // eslint-disable-next-line qwik/no-use-visible-task
    useVisibleTask$(async ({ track }) => {
      const isOpen = track(() => open.value);
      if (!isOpen) {
        error.value = null;
        search.value = "";
        return;
      }
      loading.value = true;
      try {
        const [its, whs] = await Promise.all([
          invoke<ShopItem[]>("shop_list_items", {}).catch(() => [] as ShopItem[]),
          invoke<Warehouse[]>("shop_list_warehouses", {}).catch(() => [] as Warehouse[]),
        ]);
        shopItems.value = its;
        warehouses.value = whs;
        // Default selections
        if (!itemId.value && its.length > 0) itemId.value = prefillItemId ?? its[0].id;
        wareId.value = whs.find(w => w.is_default)?.id ?? whs[0]?.id ?? "";
      } catch (e) {
        error.value = String(e);
      } finally {
        loading.value = false;
      }
    });

    const filtered = useComputed$(() => {
      const q = search.value.toLowerCase().trim();
      if (!q) return shopItems.value;
      return shopItems.value.filter(i =>
        i.name.toLowerCase().includes(q) ||
        (i.sku ?? "").toLowerCase().includes(q)
      );
    });

    const selectedItem = useComputed$(() =>
      shopItems.value.find(i => i.id === itemId.value) ?? null
    );

    const handleSave = $(async () => {
      if (!itemId.value) { error.value = "Pick an item."; return; }
      if (!wareId.value) { error.value = "Pick a warehouse."; return; }
      saving.value = true;
      error.value = null;
      try {
        await invoke("shop_set_reorder_rule", {
          data: {
            item_id: itemId.value,
            warehouse_id: wareId.value,
            min_qty: parseFloat(minQty.value) || 0,
            reorder_qty: parseFloat(reorderQty.value) || 0,
          },
        });
        open.value = false;
        await onSaved$();
      } catch (e) {
        error.value = String(e);
      } finally {
        saving.value = false;
      }
    });

    return (
      <SlideOver
        open={open}
        title="Set Reorder Alert"
        subtitle="Get flagged when stock drops."
        width="420px"
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>

          {/* ── How it works callout ─────────────────────────────────────── */}
          <div style={{
            display: "flex", gap: "0.75rem", alignItems: "flex-start",
            padding: "0.875rem 1rem",
            background: "linear-gradient(135deg, rgba(var(--accent-rgb,99,102,241),0.06) 0%, rgba(var(--accent-rgb,99,102,241),0.02) 100%)",
            border: "1px solid rgba(var(--accent-rgb,99,102,241),0.18)",
            borderRadius: "0.5rem",
          }}>
            <div style={{ fontSize: "1.25rem", lineHeight: 1, marginTop: "0.05rem" }}>🔔</div>
            <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", lineHeight: "1.65" }}>
              <strong style={{ color: "var(--text-primary)", display: "block", marginBottom: "0.2rem" }}>How this works</strong>
              When <em>stock on hand ≤ Min Qty</em>, the item shows up as flagged on the Reorder page.
              <em> Reorder Qty</em> is just the suggested order amount — nothing happens automatically.
              Same item+warehouse always overwrites the existing rule.
            </div>
          </div>

          {/* ── Error ───────────────────────────────────────────────────── */}
          {error.value && (
            <div style={{ padding: "0.625rem 0.875rem", background: "rgba(239,68,68,0.07)", border: "1px solid rgba(239,68,68,0.22)", borderRadius: "0.375rem", color: "var(--error)", fontSize: "0.8125rem" }}>
              {error.value}
            </div>
          )}

          {/* ── Item picker ─────────────────────────────────────────────── */}
          <div>
            <label style={lbl}>Item *</label>

            {/* Selected chip */}
            {selectedItem.value && (
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem", padding: "0.5rem 0.75rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.375rem" }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style={{ color: "var(--accent)", flexShrink: 0 }}><path d="M20 7H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2Z" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></svg>
                <span style={{ flex: 1, fontWeight: "500", fontSize: "0.875rem", color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {selectedItem.value.name}
                  {selectedItem.value.sku && <span style={{ color: "var(--text-secondary)", fontWeight: "400", marginLeft: "0.375rem", fontFamily: "monospace", fontSize: "0.8rem" }}>({selectedItem.value.sku})</span>}
                </span>
                <button type="button" onClick$={() => { itemId.value = ""; search.value = ""; }}
                  style={{ background: "transparent", border: "none", color: "var(--text-secondary)", cursor: "pointer", fontSize: "1rem", lineHeight: 1, padding: "0.1rem" }}>✕</button>
              </div>
            )}

            {/* Search + list */}
            {!selectedItem.value && (
              <div style={{ border: "1px solid var(--border)", borderRadius: "0.5rem", overflow: "hidden" }}>
                <div style={{ padding: "0.5rem", borderBottom: "1px solid var(--border)", background: "var(--surface-2)" }}>
                  <div style={{ position: "relative" }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                      style={{ position: "absolute", left: "0.6rem", top: "50%", transform: "translateY(-50%)", color: "var(--text-secondary)", pointerEvents: "none" }}>
                      <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
                    </svg>
                    <input type="search" placeholder="Search items…" value={search.value}
                      onInput$={(e) => { search.value = (e.target as HTMLInputElement).value; }}
                      style={{ ...inp, paddingLeft: "2rem", height: "2rem", fontSize: "0.8125rem" }}
                      autoFocus
                    />
                  </div>
                </div>
                <div style={{ maxHeight: "12rem", overflowY: "auto", background: "var(--surface-1)" }}>
                  {loading.value ? (
                    <div style={{ padding: "1.25rem", textAlign: "center", color: "var(--text-secondary)", fontSize: "0.8125rem" }}>Loading…</div>
                  ) : filtered.value.length === 0 ? (
                    <div style={{ padding: "1.25rem", textAlign: "center", color: "var(--text-secondary)", fontSize: "0.8125rem" }}>No items found</div>
                  ) : filtered.value.map(item => (
                    <button key={item.id} type="button"
                      onClick$={$(() => { itemId.value = item.id; search.value = ""; })}
                      style={{ display: "flex", alignItems: "center", gap: "0.5rem", width: "100%", padding: "0.6rem 0.875rem", background: "transparent", border: "none", borderBottom: "1px solid var(--border)", cursor: "pointer", textAlign: "left", transition: "background 0.1s" }}>
                      <span style={{ flex: 1, fontWeight: "500", fontSize: "0.875rem", color: "var(--text-primary)" }}>{item.name}</span>
                      {item.sku && <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontFamily: "monospace" }}>{item.sku}</span>}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ── Warehouse ────────────────────────────────────────────────── */}
          <div>
            <label style={lbl}>Warehouse *</label>
            <select value={wareId.value}
              onChange$={(e) => { wareId.value = (e.target as HTMLSelectElement).value; }}
              style={{ ...inp, cursor: "pointer" }}>
              <option value="">— pick warehouse —</option>
              {warehouses.value.map(w => (
                <option key={w.id} value={w.id}>{`${w.name}${w.is_default ? " (default)" : ""}`}</option>
              ))}
            </select>
          </div>

          {/* ── Qty fields ───────────────────────────────────────────────── */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.875rem" }}>
            <div>
              <label style={lbl}>Min Qty</label>
              <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginBottom: "0.4rem" }}>Alert when stock ≤ this</div>
              <input type="number" min="0" step="1" value={minQty.value}
                onInput$={(e) => { minQty.value = (e.target as HTMLInputElement).value; }}
                style={inp} />
            </div>
            <div>
              <label style={lbl}>Reorder Qty</label>
              <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginBottom: "0.4rem" }}>Suggested purchase qty</div>
              <input type="number" min="0" step="1" value={reorderQty.value}
                onInput$={(e) => { reorderQty.value = (e.target as HTMLInputElement).value; }}
                style={inp} />
            </div>
          </div>

          {/* ── Preview pill ─────────────────────────────────────────────── */}
          {selectedItem.value && (
            <div style={{ padding: "0.625rem 0.875rem", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.375rem", fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
              Alert when <strong style={{ color: "var(--text-primary)" }}>{selectedItem.value.name}</strong> stock drops to{" "}
              <strong style={{ color: "var(--error)" }}>{minQty.value || "0"}</strong> or below.
              Suggest ordering <strong style={{ color: "var(--text-primary)" }}>{reorderQty.value || "0"}</strong> units.
            </div>
          )}

          {/* ── Footer ───────────────────────────────────────────────────── */}
          <div style={{ position: "sticky", bottom: "-1.5rem", margin: "0 -1.5rem -1.5rem", padding: "1rem 1.5rem", background: "var(--surface-2)", borderTop: "1px solid var(--border)" }}>
            <button type="button" disabled={saving.value} onClick$={handleSave}
              style={{
                width: "100%", height: "2.625rem",
                background: saving.value ? "var(--muted)" : "var(--button-primary-bg)",
                color: saving.value ? "var(--text-secondary)" : "var(--button-primary-text)",
                border: "none", borderRadius: "0.375rem",
                fontSize: "0.9375rem", fontWeight: "600",
                cursor: saving.value ? "not-allowed" : "pointer",
                display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem",
                transition: "background 150ms ease",
              }}>
              {saving.value ? "Saving…" : "Set Alert"}
            </button>
          </div>
        </div>
      </SlideOver>
    );
  }
);

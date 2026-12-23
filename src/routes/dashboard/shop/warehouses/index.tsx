// src/routes/dashboard/shop/warehouses/index.tsx
//
// Shop › Warehouses page
// Lists shop_warehouses with type, address, default flag, and CRUD SlideOver.
//
// IPC: shop_list_warehouses, shop_create_warehouse, shop_update_warehouse, shop_delete_warehouse

import {
  component$,
  useSignal,
  useVisibleTask$,
  $,
} from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import {
  LuPlus,
  LuPencil,
  LuTrash2,
  LuWarehouse,
  LuLoader,
  LuStar,
  LuMapPin,
  LuRefreshCw,
} from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import { markSwrStale } from "~/lib/app-swr-cache";

interface ShopWarehouse {
  id: string;
  profile_id: string;
  name: string;
  warehouse_type: string;
  address?: string | null;
  is_default: number;
  is_active: number;
}

const WAREHOUSE_TYPES = [
  { value: "store", label: "Store / Counter" },
  { value: "warehouse", label: "Warehouse / Hub" },
  { value: "godown", label: "Godown / Storage" },
  { value: "showroom", label: "Showroom" },
  { value: "cold_storage", label: "Cold Storage" },
];

const TYPE_LABEL: Record<string, string> = Object.fromEntries(
  WAREHOUSE_TYPES.map((t) => [t.value, t.label])
);

const labelStyle = {
  display: "block",
  fontSize: "0.8125rem",
  fontWeight: "500" as const,
  color: "var(--text-secondary)",
  marginBottom: "0.375rem",
};

const inputStyle = {
  width: "100%",
  height: "2.375rem",
  padding: "0 0.75rem",
  background: "var(--field-fill)",
  border: "1px solid var(--border)",
  borderRadius: "0.375rem",
  color: "var(--text-primary)",
  fontSize: "0.875rem",
  outline: "none",
  boxSizing: "border-box" as const,
};

export default component$(() => {
  const warehouses = useSignal<ShopWarehouse[]>([]);
  const loading = useSignal(true);
  const refreshing = useSignal(false);
  const panelOpen = useSignal(false);
  const editing = useSignal<ShopWarehouse | null>(null);
  const saving = useSignal(false);
  const error = useSignal<string | null>(null);

  // form
  const fName = useSignal("");
  const fType = useSignal("store");
  const fAddress = useSignal("");
  const fDefault = useSignal(false);

  const loadWarehouses = $(async (showSpin = false) => {
    if (showSpin) refreshing.value = true;
    try {
      warehouses.value = await invoke<ShopWarehouse[]>("shop_list_warehouses", {});
    } catch (e) {
      console.error("[Warehouses] load failed:", e);
    } finally {
      loading.value = false;
      if (showSpin) {
        setTimeout(() => { refreshing.value = false; }, 250);
      }
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    await loadWarehouses(false);
  });

  const openAdd = $(() => {
    editing.value = null;
    fName.value = "";
    fType.value = "warehouse";
    fAddress.value = "";
    fDefault.value = warehouses.value.length === 0;
    error.value = null;
    panelOpen.value = true;
  });

  const openEdit = $((wh: ShopWarehouse) => {
    editing.value = wh;
    fName.value = wh.name;
    fType.value = wh.warehouse_type || "store";
    fAddress.value = wh.address ?? "";
    fDefault.value = wh.is_default === 1;
    error.value = null;
    panelOpen.value = true;
  });

  const handleSave = $(async () => {
    if (!fName.value.trim()) {
      error.value = "Warehouse name is required";
      return;
    }
    saving.value = true;
    error.value = null;
    try {
      const data = {
        name: fName.value.trim(),
        warehouse_type: fType.value || "store",
        address: fAddress.value.trim() || null,
        is_default: fDefault.value ? 1 : 0,
      };
      if (editing.value) {
        await invoke<ShopWarehouse>("shop_update_warehouse", {
          warehouseId: editing.value.id,
          data,
        });
      } else {
        await invoke<ShopWarehouse>("shop_create_warehouse", { data });
      }
      await loadWarehouses(false);
      markSwrStale("shop");
      panelOpen.value = false;
    } catch (e) {
      error.value = String(e);
    } finally {
      saving.value = false;
    }
  });

  const handleSetDefault = $(async (wh: ShopWarehouse) => {
    if (wh.is_default === 1) return;
    try {
      await invoke<ShopWarehouse>("shop_update_warehouse", {
        warehouseId: wh.id,
        data: {
          name: wh.name,
          warehouse_type: wh.warehouse_type || "store",
          address: wh.address ?? null,
          is_default: 1,
        },
      });
      await loadWarehouses(false);
      markSwrStale("shop");
    } catch (e) {
      alert(String(e));
    }
  });

  const handleDelete = $(async (wh: ShopWarehouse) => {
    if (warehouses.value.length <= 1) return;
    if (!window.confirm(`Delete "${wh.name}"? Existing stock ledger entries will still retain their history.`)) {
      return;
    }
    try {
      await invoke("shop_delete_warehouse", { warehouseId: wh.id });
      await loadWarehouses(false);
      markSwrStale("shop");
    } catch (e) {
      alert(String(e));
    }
  });

  return (
    <>
      <SlideOver
        open={panelOpen}
        title={editing.value ? "Edit Warehouse" : "New Warehouse"}
        subtitle="Configure storage locations, stores, or godowns for stock tracking."
        width="420px"
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "1.125rem" }}>
          {error.value && (
            <div style={{ padding: "0.75rem 1rem", background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)", borderRadius: "0.375rem", color: "var(--error)", fontSize: "0.8125rem" }}>
              {error.value}
            </div>
          )}

          <div>
            <label style={labelStyle}>Warehouse Name *</label>
            <input
              type="text"
              placeholder="e.g. Main Store, Godown #2"
              value={fName.value}
              onInput$={(e) => { fName.value = (e.target as HTMLInputElement).value; }}
              style={inputStyle}
              onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
              onBlur$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
            />
          </div>

          <div>
            <label style={labelStyle}>Location Type</label>
            <select
              value={fType.value}
              onChange$={(e) => { fType.value = (e.target as HTMLSelectElement).value; }}
              style={{ ...inputStyle, cursor: "pointer" }}
            >
              {WAREHOUSE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label style={labelStyle}>Address (Optional)</label>
            <textarea
              rows={3}
              placeholder="Street, city, landmark, or shelf notes…"
              value={fAddress.value}
              onInput$={(e) => { fAddress.value = (e.target as HTMLTextAreaElement).value; }}
              style={{
                width: "100%",
                padding: "0.6rem 0.75rem",
                background: "var(--field-fill)",
                border: "1px solid var(--border)",
                borderRadius: "0.375rem",
                color: "var(--text-primary)",
                fontSize: "0.875rem",
                outline: "none",
                resize: "vertical",
                fontFamily: "inherit",
                boxSizing: "border-box",
              }}
              onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
              onBlur$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
            />
          </div>

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.625rem",
              padding: "0.75rem 0.875rem",
              background: "var(--surface-2)",
              border: "1px solid var(--border)",
              borderRadius: "0.5rem",
              cursor: "pointer",
              userSelect: "none",
            }}
          >
            <input
              type="checkbox"
              checked={fDefault.value}
              onChange$={(e) => { fDefault.value = (e.target as HTMLInputElement).checked; }}
              style={{ width: "1rem", height: "1rem", accentColor: "var(--accent)", cursor: "pointer" }}
            />
            <div>
              <div style={{ fontSize: "0.8125rem", fontWeight: "600", color: "var(--text-primary)" }}>
                Set as Default Warehouse
              </div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                Used automatically for new purchases, sales bills, and adjustments.
              </div>
            </div>
          </label>

          {/* Sticky footer */}
          <div style={{ position: "sticky", bottom: "-1.5rem", margin: "0.5rem -1.5rem -1.5rem", padding: "1rem 1.5rem", background: "var(--surface-2)", borderTop: "1px solid var(--border)", display: "flex", gap: "0.75rem" }}>
            <button
              type="button"
              disabled={saving.value}
              onClick$={handleSave}
              style={{
                flex: 1,
                height: "2.375rem",
                background: "var(--button-primary-bg)",
                color: "var(--button-primary-text)",
                border: "none",
                borderRadius: "0.375rem",
                fontSize: "0.9rem",
                fontWeight: "600",
                cursor: saving.value ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.5rem",
              }}
            >
              {saving.value ? <><LuLoader style="width:1rem;height:1rem;" /> Saving…</> : "Save Warehouse"}
            </button>
            <button
              type="button"
              onClick$={() => { panelOpen.value = false; }}
              style={{ height: "2.375rem", padding: "0 1.25rem", background: "transparent", border: "1px solid var(--border)", borderRadius: "0.375rem", color: "var(--text-secondary)", fontSize: "0.9rem", cursor: "pointer" }}
            >
              Cancel
            </button>
          </div>
        </div>
      </SlideOver>

      {/* ── Page header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1.5rem", flexWrap: "wrap", gap: "0.75rem" }}>
        <div>
          <h1 style={{ fontSize: "1.125rem", fontWeight: "600", color: "var(--text-primary)" }}>Warehouses</h1>
          <p style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", marginTop: "0.15rem" }}>
            Manage stores, godowns, and storage locations for your inventory.
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <button
            type="button"
            onClick$={() => loadWarehouses(true)}
            disabled={refreshing.value}
            style={{
              width: "2.25rem",
              height: "2.25rem",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              background: "var(--surface-2)",
              border: "1px solid var(--border)",
              borderRadius: "0.375rem",
              color: "var(--text-secondary)",
              cursor: refreshing.value ? "wait" : "pointer",
            }}
            title="Refresh warehouses"
            aria-label="Refresh warehouses"
          >
            <LuRefreshCw style={{ width: "0.9375rem", height: "0.9375rem", animation: refreshing.value ? "spin 0.75s linear infinite" : undefined }} />
          </button>
          <button
            type="button"
            onClick$={openAdd}
            style={{ display: "flex", alignItems: "center", gap: "0.4rem", background: "var(--button-primary-bg)", color: "var(--button-primary-text)", border: "none", borderRadius: "0.375rem", padding: "0 1rem", height: "2.25rem", fontSize: "0.875rem", fontWeight: "500", cursor: "pointer" }}
          >
            <LuPlus style="width:1rem;height:1rem;" /> New Warehouse
          </button>
        </div>
      </div>

      {loading.value ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {[1, 2].map((i) => (
            <div key={i} style={{ height: "4rem", background: "var(--surface-2)", borderRadius: "0.5rem", animation: "pulse 2s infinite" }} />
          ))}
        </div>
      ) : warehouses.value.length === 0 ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "4rem 2rem", textAlign: "center", gap: "1rem" }}>
          <div style={{ width: "3.5rem", height: "3.5rem", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-secondary)" }}>
            <LuWarehouse style="width:1.75rem;height:1.75rem;" />
          </div>
          <div style={{ fontSize: "0.9375rem", fontWeight: "600", color: "var(--text-primary)" }}>No warehouses yet</div>
          <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
            Add a store or storage warehouse to track inventory per location.
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
          {warehouses.value.map((wh) => (
            <div
              key={wh.id}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0.875rem 1rem",
                background: "var(--surface-2)",
                border: "1px solid var(--border)",
                borderRadius: "0.5rem",
                gap: "0.75rem",
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", minWidth: 0, flex: "1 1 220px" }}>
                <div style={{ width: "2.5rem", height: "2.5rem", borderRadius: "0.375rem", background: "var(--surface-3)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", color: wh.is_default === 1 ? "var(--accent)" : "var(--text-secondary)", flexShrink: 0 }}>
                  <LuWarehouse style="width:1.25rem;height:1.25rem;" />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                    <span style={{ fontWeight: "600", fontSize: "0.9rem", color: "var(--text-primary)" }}>
                      {wh.name}
                    </span>
                    {wh.is_default === 1 && (
                      <span style={{ fontSize: "0.6875rem", fontWeight: "700", background: "rgba(34,197,94,0.12)", color: "#22c55e", borderRadius: "999px", padding: "0.1rem 0.5rem" }}>
                        Default
                      </span>
                    )}
                    <span style={{ fontSize: "0.6875rem", fontWeight: "600", background: "var(--surface-3)", color: "var(--text-secondary)", border: "1px solid var(--border)", borderRadius: "0.25rem", padding: "0.08rem 0.45rem" }}>
                      {TYPE_LABEL[wh.warehouse_type] || wh.warehouse_type}
                    </span>
                  </div>
                  {wh.address && (
                    <div style={{ display: "flex", alignItems: "center", gap: "0.3rem", fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>
                      <LuMapPin style="width:0.75rem;height:0.75rem;flex-shrink:0;" />
                      <span>{wh.address}</span>
                    </div>
                  )}
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "0.375rem" }}>
                {wh.is_default !== 1 && (
                  <button
                    type="button"
                    onClick$={() => handleSetDefault(wh)}
                    style={{
                      height: "2rem",
                      padding: "0 0.625rem",
                      background: "var(--surface-3)",
                      border: "1px solid var(--border)",
                      borderRadius: "0.375rem",
                      fontSize: "0.75rem",
                      fontWeight: "500",
                      color: "var(--text-primary)",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.3rem",
                    }}
                    title="Set as default warehouse"
                  >
                    <LuStar style="width:0.75rem;height:0.75rem;" />
                    Set Default
                  </button>
                )}
                <button
                  type="button"
                  onClick$={() => openEdit(wh)}
                  style={{ padding: "0.4rem 0.55rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.375rem", cursor: "pointer", display: "flex", color: "var(--text-secondary)" }}
                  title="Edit warehouse"
                >
                  <LuPencil style="width:0.875rem;height:0.875rem;" />
                </button>
                <button
                  type="button"
                  disabled={warehouses.value.length <= 1}
                  onClick$={() => handleDelete(wh)}
                  style={{
                    padding: "0.4rem 0.55rem",
                    background: "transparent",
                    border: "1px solid transparent",
                    borderRadius: "0.375rem",
                    cursor: warehouses.value.length <= 1 ? "not-allowed" : "pointer",
                    opacity: warehouses.value.length <= 1 ? 0.35 : 1,
                    display: "flex",
                    color: "var(--error)",
                  }}
                  title={warehouses.value.length <= 1 ? "Cannot delete the only active warehouse" : "Delete warehouse"}
                >
                  <LuTrash2 style="width:0.875rem;height:0.875rem;" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
});

export const head: DocumentHead = { title: "Warehouses — Shop" };

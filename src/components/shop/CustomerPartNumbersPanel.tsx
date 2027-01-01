// src/components/shop/CustomerPartNumbersPanel.tsx
//
// PO Desk Phase 3 — Inline panel inside CustomerDetailSlideOver for mapping
// customer-specific part numbers (shop_customer_items) to internal catalog items.
//
// IPC: shop_list_customer_items, shop_upsert_customer_item, shop_delete_customer_item

import { component$, useSignal, useVisibleTask$, $ } from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import {
  shopListCustomerItems,
  shopUpsertCustomerItem,
  shopDeleteCustomerItem,
} from "~/lib/ipc";
import type { CustomerItemMapping } from "~/lib/types";
import { LuPlus, LuTrash2 } from "@qwikest/icons/lucide";

interface ItemOpt {
  id: string;
  name: string;
  sku?: string | null;
}

export const CustomerPartNumbersPanel = component$<{ customerId: string }>(
  ({ customerId }) => {
    const mappings = useSignal<CustomerItemMapping[]>([]);
    const items = useSignal<ItemOpt[]>([]);
    const showAdd = useSignal(false);
    const selectedItemId = useSignal("");
    const customerSku = useSignal("");
    const agreedPrice = useSignal("");
    const busy = useSignal(false);
    const err = useSignal("");

    const reload = $(async (cid: string) => {
      if (!cid) return;
      mappings.value = await shopListCustomerItems(cid);
    });

    // eslint-disable-next-line qwik/no-use-visible-task
    useVisibleTask$(async ({ track }) => {
      const cid = track(() => customerId);
      if (!cid) return;
      await reload(cid);
    });

    const openAdd = $(async () => {
      if (items.value.length === 0) {
        try {
          items.value = await invoke<ItemOpt[]>("shop_list_items", { limit: 200 });
        } catch {
          items.value = [];
        }
      }
      showAdd.value = !showAdd.value;
    });

    const saveMapping = $(async () => {
      err.value = "";
      if (!selectedItemId.value || !customerSku.value.trim()) {
        err.value = "Select an item and enter customer part #";
        return;
      }
      busy.value = true;
      try {
        await shopUpsertCustomerItem({
          customer_id: customerId,
          item_id: selectedItemId.value,
          customer_sku: customerSku.value.trim(),
          agreed_price: agreedPrice.value.trim() ? Number(agreedPrice.value) : null,
        });
        customerSku.value = "";
        agreedPrice.value = "";
        selectedItemId.value = "";
        showAdd.value = false;
        await reload(customerId);
      } catch (e: any) {
        err.value = String(e?.message ?? e);
      } finally {
        busy.value = false;
      }
    });

    return (
      <div
        style={{
          marginTop: "1rem",
          padding: "0.875rem",
          borderRadius: "0.75rem",
          border: "1px solid var(--border)",
          background: "var(--surface)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "0.5rem",
          }}
        >
          <div style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--text-primary)" }}>
            Customer Part Numbers ({mappings.value.length})
          </div>
          <button
            type="button"
            onClick$={openAdd}
            style={{
              height: "1.75rem",
              padding: "0 0.6rem",
              borderRadius: "0.375rem",
              border: "1px solid var(--border)",
              background: "var(--field-fill)",
              color: "var(--text-primary)",
              fontSize: "0.75rem",
              fontWeight: 600,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "0.25rem",
            }}
          >
            <LuPlus width={12} height={12} /> Map SKU
          </button>
        </div>

        {showAdd.value && (
          <div style={{ display: "grid", gap: "0.4rem", marginBottom: "0.6rem" }}>
            <select
              value={selectedItemId.value}
              onChange$={(e) => {
                selectedItemId.value = (e.currentTarget as HTMLSelectElement).value;
              }}
              style={{
                height: "2rem",
                padding: "0 0.5rem",
                borderRadius: "0.375rem",
                border: "1px solid var(--border)",
                background: "var(--field-fill)",
                color: "var(--text-primary)",
                fontSize: "0.75rem",
              }}
            >
              <option value="">Select catalog item…</option>
              {items.value.map((it) => (
                <option key={it.id} value={it.id}>
                  {`${it.name}${it.sku ? ` (${it.sku})` : ""}`}
                </option>
              ))}
            </select>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 110px auto", gap: "0.4rem" }}>
              <input
                placeholder="Customer part #"
                value={customerSku.value}
                onInput$={(e) => {
                  customerSku.value = (e.currentTarget as HTMLInputElement).value;
                }}
                style={{
                  height: "2rem",
                  padding: "0 0.5rem",
                  borderRadius: "0.375rem",
                  border: "1px solid var(--border)",
                  background: "var(--field-fill)",
                  color: "var(--text-primary)",
                  fontSize: "0.75rem",
                }}
              />
              <input
                type="number"
                step="any"
                placeholder="Agreed price"
                value={agreedPrice.value}
                onInput$={(e) => {
                  agreedPrice.value = (e.currentTarget as HTMLInputElement).value;
                }}
                style={{
                  height: "2rem",
                  padding: "0 0.5rem",
                  borderRadius: "0.375rem",
                  border: "1px solid var(--border)",
                  background: "var(--field-fill)",
                  color: "var(--text-primary)",
                  fontSize: "0.75rem",
                }}
              />
              <button
                type="button"
                disabled={busy.value}
                onClick$={saveMapping}
                style={{
                  height: "2rem",
                  padding: "0 0.7rem",
                  borderRadius: "0.375rem",
                  border: "none",
                  background: "var(--accent, #F97316)",
                  color: "#fff",
                  fontSize: "0.75rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Save
              </button>
            </div>
            {err.value && (
              <div style={{ fontSize: "0.75rem", color: "#dc2626" }}>{err.value}</div>
            )}
          </div>
        )}

        {mappings.value.length === 0 ? (
          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
            No customer part numbers mapped yet.
          </div>
        ) : (
          <div style={{ display: "grid", gap: "0.35rem" }}>
            {mappings.value.map((m) => (
              <div
                key={m.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: "0.75rem",
                  padding: "0.35rem 0.5rem",
                  borderRadius: "0.375rem",
                  background: "var(--field-fill)",
                }}
              >
                <div>
                  <strong>{m.customer_sku}</strong>
                  <span style={{ color: "var(--text-muted)" }}>
                    {` → ${m.item_name || m.item_id}${m.agreed_price != null ? ` @ ${m.agreed_price}` : ""}`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick$={async () => {
                    await shopDeleteCustomerItem(m.id);
                    await reload(customerId);
                  }}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "#dc2626",
                    cursor: "pointer",
                    padding: "0.15rem",
                  }}
                >
                  <LuTrash2 width={12} height={12} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }
);

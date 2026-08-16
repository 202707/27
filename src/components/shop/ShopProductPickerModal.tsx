// src/components/shop/ShopProductPickerModal.tsx
//
// WHAT: Product Picker Modal for selecting a Parent Product (e.g. for multi-item sets, tops/shorts/lowers).
//       Displays searchable list of shop items with product name, SKU, price, and selection state.

import {
  component$,
  useSignal,
  useComputed$,
  useVisibleTask$,
  $,
  type Signal,
  type PropFunction,
} from "@builder.io/qwik";
import {
  LuSearch,
  LuCheck,
  LuLoader,
  LuPackage,
  LuX,
} from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import { invoke } from "@tauri-apps/api/core";
import { type ShopItem } from "~/components/shop/ShopProductTable";

export interface ShopProductPickerModalProps {
  open: Signal<boolean>;
  selectedParentId?: string;
  excludeItemId?: string; // Exclude self when editing to avoid circular references
  systemCategoryId?: string; // System vertical category (cat_6, cat_29, cat_30)
  shopCategoryId?: string; // User store category from dropdown
  onSelect$: PropFunction<(item: ShopItem | null) => void>;
}

export const ShopProductPickerModal = component$<ShopProductPickerModalProps>(({
  open,
  selectedParentId,
  excludeItemId,
  systemCategoryId,
  shopCategoryId,
  onSelect$,
}) => {
  const items = useSignal<ShopItem[]>([]);
  const loading = useSignal(false);
  const search = useSignal("");

  const loadItems = $(async () => {
    loading.value = true;
    try {
      const list = await invoke<ShopItem[]>("shop_list_items");
      items.value = list;
    } catch {
      items.value = [];
    } finally {
      loading.value = false;
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const isOpen = track(() => open.value);
    if (isOpen) {
      loadItems();
    }
  });

  const filteredItems = useComputed$(() => {
    const query = search.value.toLowerCase().trim();
    return items.value.filter((item) => {
      if (excludeItemId && item.id === excludeItemId) return false;
      if (systemCategoryId) {
        if (item.category_id && item.category_id !== systemCategoryId) return false;
      }
      if (shopCategoryId) {
        if (item.shop_category_id && item.shop_category_id !== shopCategoryId) return false;
      }
      if (!query) return true;
      return (
        item.name.toLowerCase().includes(query) ||
        (item.sku && item.sku.toLowerCase().includes(query))
      );
    });
  });

  return (
    <SlideOver open={open} title="Select Parent Product" subtitle="Group items (e.g., outfit set)." width="520px">
      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        {/* Search & Clear option */}
        <div style={{ display: "flex", gap: "0.5rem" }}>
          <div style={{ position: "relative", flex: 1 }}>
            <LuSearch
              style={{
                position: "absolute",
                left: "0.75rem",
                top: "50%",
                transform: "translateY(-50%)",
                width: "1rem",
                height: "1rem",
                color: "var(--text-tertiary)",
              }}
            />
            <input
              type="text"
              placeholder="Search products by name or SKU..."
              value={search.value}
              onInput$={(e) => {
                search.value = (e.target as HTMLInputElement).value;
              }}
              style={{
                width: "100%",
                height: "2.375rem",
                paddingLeft: "2.25rem",
                paddingRight: "0.75rem",
                background: "var(--field-fill)",
                border: "1px solid var(--border)",
                borderRadius: "0.375rem",
                color: "var(--text-primary)",
                fontSize: "0.875rem",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
          </div>
          {selectedParentId && (
            <button
              type="button"
              onClick$={() => {
                onSelect$(null);
                open.value = false;
              }}
              style={{
                height: "2.375rem",
                padding: "0 0.875rem",
                background: "transparent",
                border: "1px solid var(--border)",
                borderRadius: "0.375rem",
                color: "var(--text-secondary)",
                fontSize: "0.8125rem",
                fontWeight: "500",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "0.375rem",
                whiteSpace: "nowrap",
              }}
            >
              <LuX style={{ width: "0.875rem", height: "0.875rem" }} />
              Clear Parent
            </button>
          )}
        </div>

        {/* Product List */}
        {loading.value ? (
          <div style={{ padding: "3rem 0", textAlign: "center", color: "var(--text-tertiary)", display: "flex", justifyContent: "center", alignItems: "center", gap: "0.5rem" }}>
            <LuLoader style={{ width: "1.25rem", height: "1.25rem", animation: "spin 1s linear infinite" }} />
            <span>Loading products...</span>
          </div>
        ) : filteredItems.value.length === 0 ? (
          <div style={{ padding: "3rem 1rem", textAlign: "center", border: "1px dashed var(--border)", borderRadius: "0.5rem", color: "var(--text-secondary)" }}>
            <LuPackage style={{ width: "2rem", height: "2rem", margin: "0 auto 0.5rem", opacity: 0.5 }} />
            <p style={{ margin: 0, fontSize: "0.875rem", fontWeight: "500" }}>No products found</p>
            <p style={{ margin: "0.25rem 0 0", fontSize: "0.75rem", color: "var(--text-tertiary)" }}>
              {search.value ? "Try adjusting your search query." : "No available parent products."}
            </p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", maxHeight: "calc(100vh - 180px)", overflowY: "auto" }}>
            {filteredItems.value.map((item) => {
              const isSelected = item.id === selectedParentId;
              return (
                <div
                  key={item.id}
                  onClick$={() => {
                    onSelect$(item);
                    open.value = false;
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "0.75rem 1rem",
                    background: isSelected ? "var(--surface-2)" : "var(--field-fill)",
                    border: `1px solid ${isSelected ? "var(--accent)" : "var(--border)"}`,
                    borderRadius: "0.5rem",
                    cursor: "pointer",
                    transition: "all 150ms ease",
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.125rem" }}>
                    <span style={{ fontSize: "0.875rem", fontWeight: "600", color: "var(--text-primary)" }}>
                      {item.name}
                    </span>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.625rem", fontSize: "0.75rem", color: "var(--text-tertiary)" }}>
                      {item.sku && <span>SKU: {item.sku}</span>}
                      <span>₹{item.price.toFixed(2)}</span>
                    </div>
                  </div>

                  {isSelected && (
                    <div
                      style={{
                        width: "1.5rem",
                        height: "1.5rem",
                        borderRadius: "50%",
                        background: "var(--button-primary-bg, var(--accent))",
                        color: "var(--button-primary-text, #ffffff)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <LuCheck style={{ width: "1rem", height: "1rem", strokeWidth: 3 }} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </SlideOver>
  );
});

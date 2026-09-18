// src/routes/dashboard/shop/products/index.tsx
//
// Shop Products page — Phase 1
//
// Uses the proper AddProductModal component from ~/components/shop/AddProductModal
// instead of an inline slideout. Table + empty state only in this file.

import {
  component$, useSignal, useContext, useComputed$, $, type PropFunction,
} from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import { LuPlus, LuPackage } from "@qwikest/icons/lucide";
import { AddProductModal } from "~/components/shop/AddProductModal";
import { ShopProductTable } from "~/components/shop/ShopProductTable";
import type { ShopItem } from "~/components/shop/ShopProductTable";
import { SingleItemBillingAnalytics } from "~/components/shop/SingleItemBillingAnalytics";
import { ProductsCtx } from "./layout";

export default component$(() => {
  const store = useContext(ProductsCtx);
  const search = useSignal("");

  // SlideOver control
  const showModal    = useSignal(false);
  const editing      = useSignal<ShopItem | null>(null);
  const insightItem  = useSignal<ShopItem | null>(null);

  // Filter products for category cat_6 (or shop_category_id === 'cat_6')
  const cat6Items = useComputed$(() => {
    return store.items.filter(i => i.category_id === "cat_6" || i.shop_category_id === "cat_6" || (!i.category_id && (!i.item_type || i.item_type === "physical")));
  });

  const itemsSignal = useComputed$(() => cat6Items.value);
  const categoriesSignal = useComputed$(() => store.categories);
  const collectionsSignal = useComputed$(() => store.collections);
  const unitsSignal = useComputed$(() => store.units);

  const openAdd = $(() => {
    editing.value   = null;
    showModal.value = true;
  });

  const openEdit: PropFunction<(item: ShopItem) => void> = $((item: ShopItem) => {
    editing.value   = item;
    showModal.value = true;
  });

  const openInsight: PropFunction<(item: ShopItem) => void> = $((item: ShopItem) => {
    insightItem.value = item;
  });

  const handleSaved = $(async (saved: ShopItem) => {
    const exists = store.items.find(i => i.id === saved.id);
    if (exists) {
      store.items = store.items.map(i => i.id === saved.id ? saved : i);
    } else {
      store.items = [saved, ...store.items];
    }
    // Background refresh
    store.refresh();
  });

  const handleDelete = $(async (id: string) => {
    try {
      await invoke("shop_delete_item", { itemId: id });
      store.items = store.items.filter(i => i.id !== id);
    } catch (e) {
      console.error("[shop/products] delete failed:", e);
    }
  });

  const handleTogglePublished = $(async (id: string, published: boolean) => {
    try {
      await invoke("shop_update_item", {
        itemId: id,
        data: { published: published ? 1 : 0 },
      });
      store.items = store.items.map(i => i.id === id ? { ...i, published: published ? 1 : 0 } : i);
    } catch (e) {
      console.error("[shop/products] toggle published failed:", e);
      store.refresh();
    }
  });

  return (
    <>
      {/* ── Modal ───────────────────────────────────────────────────────── */}
      <AddProductModal
        open={showModal}
        editingItem={editing}
        categories={categoriesSignal}
        collections={collectionsSignal}
        units={unitsSignal}
        defaultCategoryId="cat_6"
        onSaved$={handleSaved}
      />

      {/* ── Billing Insights SlideOver ─────────────────────────────── */}
      {insightItem.value && (
        <SingleItemBillingAnalytics
          itemId={insightItem.value.id}
          itemName={insightItem.value.name}
          onClose$={$(() => { insightItem.value = null; })}
        />
      )}

      {/* ── Toolbar: search + add ─────────────────────────────────────── */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.625rem",
          marginBottom: "1rem",
        }}
      >
        {/* Search */}
        <div style={{ position: "relative", flex: "1", maxWidth: "22rem" }}>
          <span style={{ position: "absolute", left: "0.65rem", top: "50%", transform: "translateY(-50%)", color: "var(--text-secondary)", pointerEvents: "none", display: "flex" }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          </span>
          <input
            type="search"
            placeholder="Search products…"
            value={search.value}
            onInput$={(e) => { search.value = (e.target as HTMLInputElement).value; }}
            style={{
              width: "100%",
              height: "2.25rem",
              paddingLeft: "2rem",
              paddingRight: "0.75rem",
              background: "var(--field-fill)",
              border: "1px solid var(--border)",
              borderRadius: "0.375rem",
              color: "var(--text-primary)",
              fontSize: "0.875rem",
              outline: "none",
              boxSizing: "border-box" as const,
            }}
          />
        </div>

        {/* Add Product — pinned to right */}
        <button
          type="button"
          onClick$={openAdd}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.4rem",
            background: "var(--button-primary-bg)",
            color: "var(--button-primary-text)",
            border: "none",
            borderRadius: "0.375rem",
            padding: "0 1rem",
            height: "2.25rem",
            fontSize: "0.875rem",
            fontWeight: "500",
            cursor: "pointer",
            flexShrink: 0,
            marginLeft: "auto",
          }}
        >
          <LuPlus style="width:1rem;height:1rem;" />
          Add Product
        </button>
      </div>

      {/* ── Content ─────────────────────────────────────────────────────── */}
      {store.loading ? (
        /* Skeleton rows */
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          {[1, 2, 3].map(i => (
            <div
              key={i}
              style={{
                height: "3rem",
                background: "var(--surface-2)",
                borderRadius: "0.375rem",
                animation: "pulse 2s cubic-bezier(0.4,0,0.6,1) infinite",
                animationDelay: `${(i - 1) * 150}ms`,
              }}
            />
          ))}
        </div>
      ) : itemsSignal.value.length === 0 ? (
        /* Empty state */
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "5rem 2rem",
            textAlign: "center",
            gap: "1rem",
          }}
        >
          <div
            style={{
              width: "3.5rem",
              height: "3.5rem",
              background: "var(--surface-2)",
              border: "1px solid var(--border)",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "var(--text-secondary)",
            }}
          >
            <LuPackage style="width:1.75rem;height:1.75rem;" />
          </div>
          <div style={{ fontSize: "1rem", fontWeight: "600", color: "var(--text-primary)" }}>
            No products yet
          </div>
          <div style={{ fontSize: "0.875rem", color: "var(--text-secondary)" }}>
            Add your first product to start billing.
          </div>
          <button
            type="button"
            onClick$={openAdd}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.4rem",
              background: "var(--button-primary-bg)",
              color: "var(--button-primary-text)",
              border: "none",
              borderRadius: "0.375rem",
              padding: "0 1.25rem",
              height: "2.25rem",
              fontSize: "0.875rem",
              fontWeight: "500",
              cursor: "pointer",
              marginTop: "0.25rem",
            }}
          >
            <LuPlus style="width:1rem;height:1rem;" />
            Add Product
          </button>
        </div>
      ) : (
        <ShopProductTable
          items={itemsSignal}
          units={unitsSignal}
          categories={categoriesSignal}
          search={search}
          onEdit$={openEdit}
          onDelete$={handleDelete}
          onInsight$={openInsight}
          onTogglePublished$={handleTogglePublished}
        />
      )}
    </>
  );
});

export const head: DocumentHead = { title: "Products — Shop" };

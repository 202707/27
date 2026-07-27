// src/components/shop/CategorySelect.tsx
//
// WHAT: Dropdown that lists shop_categories + an inline "Create new" row
//       that inserts a category on the fly without leaving the form.
//
// USAGE:
//   <CategorySelect
//     value={form.category_id}
//     onChange$={(id) => { form.category_id = id; }}
//     categories={categories}          ← Signal<ShopCategory[]>
//     onCreated$={(newCat) => { categories.value = [...categories.value, newCat]; }}
//   />

import {
  component$,
  useSignal,
  useTask$,
  $,
  type Signal,
  type PropFunction,
} from "@builder.io/qwik";
import { LuPlus, LuLoader } from "@qwikest/icons/lucide";
import { invoke } from "@tauri-apps/api/core";
import type { ShopCategory } from "~/components/shop/AddProductModal";


export interface CategorySelectProps {
  value: string;
  onChange$: PropFunction<(id: string) => void>;
  categories: Signal<ShopCategory[]>;
  onCreated$?: PropFunction<(cat: ShopCategory) => void>;
}

const SELECT_ARROW = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E")`;

export const CategorySelect = component$<CategorySelectProps>(({
  value, onChange$, categories, onCreated$,
}) => {
  const showNew     = useSignal(false);
  const newName     = useSignal("");
  const saving      = useSignal(false);
  const nameError   = useSignal("");

  // Reset new-form when toggled off
  useTask$(({ track }) => {
    const open = track(() => showNew.value);
    if (!open) { newName.value = ""; nameError.value = ""; }
  });

  const createCategory = $(async () => {
    const name = newName.value.trim();
    if (!name) { nameError.value = "Name is required"; return; }
    saving.value = true;
    nameError.value = "";
    try {
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const cat = await invoke<ShopCategory>("shop_create_category", {
        data: { name, slug },
      });
      categories.value = [...categories.value, cat].sort((a, b) => a.name.localeCompare(b.name));
      await onChange$(cat.id);
      if (onCreated$) await onCreated$(cat);
      showNew.value = false;
    } catch (e) {
      nameError.value = String(e);
    } finally {
      saving.value = false;
    }
  });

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

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
      {/* Main select */}
      <select
        value={value}
        onChange$={(e) => onChange$((e.target as HTMLSelectElement).value)}
        style={{
          ...inputStyle,
          cursor: "pointer",
          appearance: "none",
          backgroundImage: SELECT_ARROW,
          backgroundRepeat: "no-repeat",
          backgroundPosition: "right 0.75rem center",
          paddingRight: "2.25rem",
        }}
        onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
        onBlur$={(e)  => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
      >
        <option value="" disabled>Select category…</option>
        {categories.value.map(cat => (
          <option key={cat.id} value={cat.id}>{cat.name}</option>
        ))}
      </select>

      {/* "Create new" toggle */}
      {!showNew.value ? (
        <button
          type="button"
          onClick$={() => { showNew.value = true; }}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.3rem",
            background: "transparent",
            border: "none",
            color: "var(--accent)",
            fontSize: "0.75rem",
            fontWeight: "500",
            cursor: "pointer",
            padding: "0",
            width: "fit-content",
          }}
        >
          <LuPlus style="width:0.75rem;height:0.75rem;" />
          Create new category
        </button>
      ) : (
        /* Inline create form */
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
            padding: "0.75rem",
            background: "var(--surface-3)",
            border: "1px solid var(--border)",
            borderRadius: "0.375rem",
          }}
        >
          <div style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)" }}>
            New Category
          </div>
          <input
            type="text"
            placeholder="e.g. Medicines, Grocery…"
            value={newName.value}
            onInput$={(e) => { newName.value = (e.target as HTMLInputElement).value; }}
            autoFocus
            style={inputStyle}
            onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
            onBlur$={(e)  => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
          />
          {nameError.value && (
            <div style={{ fontSize: "0.75rem", color: "var(--error)" }}>{nameError.value}</div>
          )}
          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              type="button"
              disabled={saving.value}
              onClick$={createCategory}
              style={{
                flex: 1,
                height: "2rem",
                background: "var(--button-primary-bg)",
                color: "var(--button-primary-text)",
                border: "none",
                borderRadius: "0.375rem",
                fontSize: "0.8125rem",
                fontWeight: "600",
                cursor: saving.value ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.35rem",
              }}
            >
              {saving.value
                ? <><LuLoader style="width:0.75rem;height:0.75rem;" /> Saving…</>
                : <><LuPlus style="width:0.75rem;height:0.75rem;" /> Add</>
              }
            </button>
            <button
              type="button"
              onClick$={() => { showNew.value = false; }}
              style={{
                height: "2rem",
                padding: "0 0.875rem",
                background: "transparent",
                border: "1px solid var(--border)",
                borderRadius: "0.375rem",
                fontSize: "0.8125rem",
                color: "var(--text-secondary)",
                cursor: "pointer",
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
});

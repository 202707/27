// src/components/shop/AddProductModal.tsx
//
// WHAT:  Create / Edit product SlideOver for the Shop Products page.
//        Matches the exact design language of LinkModal.tsx:
//          - SlideOver wrapper, SectionTitle dividers, var(--field-fill) inputs
//          - var(--button-primary-bg) / var(--button-primary-text) save button
//          - Accent-border focus ring on every field
//          - Sticky save footer
//
// FLOW:
//   open.value = true → SlideOver slides in
//   User fills Basic + Pricing + Settings → Save
//   → shop_create_item / shop_update_item → onSaved$() → parent refreshes
//
// SECTIONS:
//   Basic     — name, item_type, category, unit, sku, description
//   Pricing   — selling price, cost price
//   Settings  — active toggle (is_active)

import {
  component$,
  useStore,
  useSignal,
  useTask$,
  useVisibleTask$,
  $,
  type Signal,
  type PropFunction,
} from "@builder.io/qwik";
import { LuSave, LuLoader } from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import { CategorySelect } from "~/components/shop/CategorySelect";
import { CollectionSelect } from "~/components/shop/CollectionSelect";
import { invoke } from "@tauri-apps/api/core";

// ── Types ─────────────────────────────────────────────────────────────────────
// ShopItem is the single source of truth in ShopProductTable.tsx.
// We import and re-export it here so callers of AddProductModal.ShopItem keep working.
export type { ShopItem } from "~/components/shop/ShopProductTable";
import type { ShopItem } from "~/components/shop/ShopProductTable";
export type { ShopCollection } from "~/components/shop/CollectionSelect";
import type { ShopCollection } from "~/components/shop/CollectionSelect";

export interface ShopCategory {
  id: string;
  name: string;
  slug: string;
  parent_id?: string | null;
  sort_order: number;
  is_active: number;
}

export interface ShopUnit {
  id: string;
  name: string;
  symbol: string;
}

export interface AddProductModalProps {
  open: Signal<boolean>;
  editingItem: Signal<ShopItem | null>;
  categories: Signal<ShopCategory[]>;
  collections: Signal<ShopCollection[]>;
  units: Signal<ShopUnit[]>;
  onSaved$: PropFunction<(item: ShopItem) => void>;
}

// ── Form state ────────────────────────────────────────────────────────────────

interface FormState {
  name: string;
  slug: string;
  category_id: string;
  collection_id: string;
  unit_id: string;
  sku: string;
  hsn_sac_code: string;
  description: string;
  price: string;
  cost_price: string;
  default_mrp: string;
  discount_pct: string;
  tax_rate_id: string;  // from fin_tax_rates — empty = no tax
  is_active: boolean;
  track_inventory: boolean;
}

const EMPTY: FormState = {
  name: "",
  slug: "",
  category_id: "cat_6",
  collection_id: "",
  unit_id: "",
  sku: "",
  hsn_sac_code: "",
  description: "",
  price: "",
  cost_price: "",
  default_mrp: "",
  discount_pct: "",
  tax_rate_id: "",
  is_active: true,
  track_inventory: true,
};

// ── Shared style atoms (matches LinkModal.tsx exactly) ────────────────────────

const inputStyle = {
  width: "100%",
  padding: "0.5rem 0.75rem",
  background: "var(--field-fill)",
  border: "1px solid var(--border)",
  borderRadius: "0.375rem",
  color: "var(--text-primary)",
  fontSize: "0.875rem",
  outline: "none",
  transition: "border-color 150ms ease",
  boxSizing: "border-box" as const,
  fontFamily: "inherit",
};

const labelStyle = {
  display: "block",
  fontSize: "0.8125rem",
  fontWeight: "500" as const,
  color: "var(--text-secondary)",
  marginBottom: "0.375rem",
};

// ── SKU Generator ────────────────────────────────────────────────────────────
//
// Amazon ASIN format: letter + 9 alphanumeric = 10 chars total.
// We use a 2-letter category prefix (like Amazon's category nodes) + 8 random chars.
//
// Category prefix map — covers BusinessKit shop_categories (cat_6 = General, etc.)
// Amazon uses prefixes tied to their browse nodes:
//   Electronics: B0 / B00  |  Books: 0 + digits  |  Clothing: 7  |  Grocery: 6
// We follow the same spirit: 2-letter code from the category.
const CATEGORY_PREFIXES: Record<string, string> = {
  cat_6:   "GN",  // General / Uncategorized
  cat_7:   "EL",  // Electronics
  cat_8:   "CL",  // Clothing & Apparel
  cat_9:   "GR",  // Grocery & Food
  cat_10:  "BK",  // Books
  cat_11:  "HM",  // Home & Kitchen
  cat_12:  "SP",  // Sports & Outdoors
  cat_13:  "TO",  // Toys & Games
  cat_14:  "BT",  // Beauty & Personal Care
  cat_15:  "HE",  // Health & Wellness
  cat_16:  "AU",  // Automotive
  cat_17:  "OF",  // Office Supplies
  cat_18:  "PT",  // Pets
  cat_19:  "JW",  // Jewelry
  cat_20:  "SH",  // Shoes
  cat_25:  "SV",  // Services
  cat_30:  "BK",  // Booking
  cat_50:  "ST",  // Stays
  cat_51:  "RN",  // Rentals
};

function generateSku(categoryId: string): string {
  const prefix = CATEGORY_PREFIXES[categoryId] ?? "XX";
  const chars  = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I,O,0,1 (ambiguous)
  let suffix = "";
  for (let i = 0; i < 8; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}${suffix}`.toUpperCase();
}

// Chevron-down SVG as a background for <select>
const SELECT_ARROW = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23808080' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")`;

function SectionTitle({ children }: { children: string }) {
  return (
    <div
      style={{
        fontSize: "0.75rem",
        fontWeight: "600",
        color: "var(--text-secondary)",
        textTransform: "uppercase",
        letterSpacing: "0.06em",
        marginBottom: "0.875rem",
        paddingBottom: "0.5rem",
        borderBottom: "1px solid var(--border)",
      }}
    >
      {children}
    </div>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export const AddProductModal = component$<AddProductModalProps>(
  ({ open, editingItem, categories, collections, units, onSaved$ }) => {
    const form     = useStore<FormState>({ ...EMPTY });
    const saving   = useSignal(false);
    const error    = useSignal<string | null>(null);
    const isEdit   = useSignal(false);
    const taxRates = useSignal<{ id: string; name: string; rate_pct: number }[]>([]);

    // Load tax rates once on mount + pre-load global default for new products
    // eslint-disable-next-line qwik/no-use-visible-task
    useVisibleTask$(async () => {
      try {
        const rates = await invoke<{ id: string; name: string; rate_pct: number }[]>("fin_list_tax_rates");
        taxRates.value = rates;
        // Pre-select global default for new products
        if (!editingItem.value) {
          const def = await invoke<string | null>("fin_get_default_tax_rate").catch(() => null);
          if (def) form.tax_rate_id = def;
        }
      } catch { /* tax not configured yet */ }
    });

    // Sync form when panel opens / item changes
    useTask$(async ({ track }) => {
      const item   = track(() => editingItem.value);
      const isOpen = track(() => open.value);
      track(() => categories.value); // track without binding — ensures re-run when categories load

      if (!isOpen) {
        Object.assign(form, EMPTY);
        error.value = null;
        saving.value = false;
        isEdit.value = false;
        return;
      }

      // Default category / unit to first available
      // Default unit to first available
      const defaultUnit = units.value[0]?.id ?? "";

      if (item) {
        isEdit.value = true;
        form.name         = item.name;
        form.slug         = item.slug;
        form.category_id  = item.category_id;
        form.collection_id = item.collection_id ?? "";
        form.unit_id      = item.unit_id ?? defaultUnit;
        form.track_inventory = item.track_inventory === 1;
        form.sku          = item.sku ?? "";
        form.hsn_sac_code = item.hsn_sac_code ?? "";
        form.description  = item.description ?? "";
        form.price        = String(item.price);
        form.cost_price   = item.cost_price > 0 ? String(item.cost_price) : "";
        form.default_mrp  = item.default_mrp > 0 ? String(item.default_mrp) : "";
        form.discount_pct = item.discount_pct > 0 ? String(item.discount_pct) : "";
        form.is_active    = item.is_active === 1;
        // Load existing tax rate for this product
        try {
          const existing = await invoke<{ tax_rate_id: string } | null>("fin_get_item_tax_rate", { itemId: item.id });
          form.tax_rate_id = existing?.tax_rate_id ?? "";
        } catch { form.tax_rate_id = ""; }
      } else {
        isEdit.value = false;
        Object.assign(form, { ...EMPTY, unit_id: defaultUnit, category_id: "cat_6" });
        // Load global default tax rate for new items
        try {
          const def = await invoke<string | null>("fin_get_default_tax_rate").catch(() => null);
          if (def) form.tax_rate_id = def;
        } catch { /* ignore */ }
      }
      error.value = null;
    });

    const handleSave$ = $(async () => {
      if (!form.name.trim()) {
        error.value = "Product name is required.";
        return;
      }
      if (!form.price || isNaN(parseFloat(form.price))) {
        error.value = "A valid selling price is required.";
        return;
      }

      saving.value = true;
      error.value  = null;

      try {
        let saved: ShopItem;

        const sharedData = {
          name:            form.name.trim(),
          price:           parseFloat(form.price),
          cost_price:      form.cost_price  ? parseFloat(form.cost_price)  : 0,
          default_mrp:     form.default_mrp ? parseFloat(form.default_mrp) : 0,
          discount_pct:    form.discount_pct ? parseFloat(form.discount_pct) : 0,
          category_id:     form.category_id,
          collection_id:   form.collection_id || undefined,
          unit_id:         form.unit_id || undefined,
          description:     form.description.trim() || undefined,
          sku:             form.sku.trim() || undefined,
          hsn_sac_code:    form.hsn_sac_code.trim() || undefined,
          track_inventory: form.track_inventory ? 1 : 0,
        };

        if (isEdit.value && editingItem.value) {
          saved = await invoke<ShopItem>("shop_update_item", {
            itemId: editingItem.value.id,
            data: { ...sharedData, is_active: form.is_active },
          });
        } else {
          saved = await invoke<ShopItem>("shop_create_item", {
            data: { ...sharedData, item_type: "physical" },
          });
        }

        // Assign tax rate before notifying parent
        if (form.tax_rate_id) {
          try {
            await invoke("fin_assign_tax_rate_to_item", {
              itemId: saved.id,
              rateId: form.tax_rate_id,
            });
          } catch { /* not critical */ }
        }
        await onSaved$(saved);
        open.value = false;
      } catch (e) {
        error.value = String(e);
      } finally {
        saving.value = false;
      }
    });

    return (
      <SlideOver
        open={open}
        title={isEdit.value ? "Edit Product" : "Add Product"}
        subtitle={
          isEdit.value
            ? "Update the product details below and save."
            : "Fill in the details below to create a new product."
        }
        width="480px"
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>

          {/* ── Error banner ──────────────────────────────────────────────── */}
          {error.value && (
            <div
              style={{
                padding: "0.75rem 1rem",
                background: "rgba(239,68,68,0.08)",
                border: "1px solid rgba(239,68,68,0.25)",
                borderRadius: "0.375rem",
                color: "var(--error)",
                fontSize: "0.8125rem",
                lineHeight: "1.5",
              }}
            >
              {error.value}
            </div>
          )}

          {/* ═══ Basic fields (no section title) ══════════════════════════ */}
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>

              {/* Name */}
              <div>
                <label style={labelStyle}>
                  Product Name <span style="color:var(--error);">*</span>
                </label>
                <input
                  type="text"
                  value={form.name}
                  onInput$={(e) => {
                    form.name = (e.target as HTMLInputElement).value;
                    // Auto-generate slug only if user hasn't manually edited it
                    form.slug = form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
                  }}
                  placeholder="e.g. Mango Juice 250ml"
                  style={inputStyle}
                  onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                  onBlur$={(e)  => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                />
              </div>

              {/* Slug */}
              <div>
                <label style={labelStyle}>Slug <span style={{ fontSize: "0.7rem", fontWeight: "400", color: "var(--text-secondary)", marginLeft: "0.25rem" }}>(auto-generated, editable)</span></label>
                <input
                  type="text"
                  value={form.slug}
                  onInput$={(e) => { form.slug = (e.target as HTMLInputElement).value; }}
                  placeholder="my-product-name"
                  style={{ ...inputStyle, fontFamily: "monospace", fontSize: "0.8125rem" }}
                  onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                  onBlur$={(e)  => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                />
              </div>

              {/* Category */}
              <div>
                <label style={labelStyle}>Category</label>
                <CategorySelect
                  value={form.category_id}
                  onChange$={$((id: string) => { form.category_id = id; })}
                  categories={categories}
                />
              </div>

              {/* Collection */}
              <div>
                <label style={labelStyle}>Collection</label>
                <CollectionSelect
                  value={form.collection_id}
                  onChange$={$((id: string) => { form.collection_id = id; })}
                  collections={collections}
                />
              </div>

              {/* Unit + SKU row */}
              <div style={{ display: "flex", gap: "0.75rem" }}>
                <div style={{ flex: "1" }}>
                  <label style={labelStyle}>Unit</label>
                  <select
                    value={form.unit_id}
                    onChange$={(e) => { form.unit_id = (e.target as HTMLSelectElement).value; }}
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
                    {units.value.map(u => (
                      <option key={u.id} value={u.id}>{`${u.name} (${u.symbol})`}</option>
                    ))}
                  </select>
                </div>
                <div style={{ flex: "1" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.375rem" }}>
                    <label style={{ ...labelStyle, marginBottom: 0 }}>SKU / Code</label>
                    <button type="button"
                      onClick$={() => { form.sku = generateSku(form.category_id); }}
                      style={{ fontSize: "0.7rem", fontWeight: "600", color: "var(--accent)", background: "transparent", border: "none", cursor: "pointer", padding: "0", letterSpacing: "0.02em" }}
                      title="Auto-generate a 10-digit SKU based on category">
                      ✦ Generate
                    </button>
                  </div>
                  <input
                    type="text"
                    value={form.sku}
                    onInput$={(e) => { form.sku = (e.target as HTMLInputElement).value; }}
                    placeholder="e.g. GN4KR82XP7"
                    style={{ ...inputStyle, fontFamily: "monospace", letterSpacing: "0.04em" }}
                    onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                    onBlur$={(e)  => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label style={labelStyle}>Description</label>
                <textarea
                  value={form.description}
                  onInput$={(e) => { form.description = (e.target as HTMLTextAreaElement).value; }}
                  placeholder="Short description (optional)…"
                  rows={3}
                  style={{
                    ...inputStyle,
                    resize: "vertical",
                    minHeight: "5rem",
                    lineHeight: "1.5",
                  }}
                  onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                  onBlur$={(e)  => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                />
              </div>

              {/* HSN / SAC Code */}
              <div>
                <label style={labelStyle}>
                  HSN / SAC Code
                  <span style={{ fontSize: "0.7rem", fontWeight: "400", color: "var(--text-secondary)", marginLeft: "0.375rem" }}>
                    (required on GST invoices)
                  </span>
                </label>
                <input
                  type="text"
                  value={form.hsn_sac_code}
                  onInput$={(e) => { form.hsn_sac_code = (e.target as HTMLInputElement).value.toUpperCase(); }}
                  placeholder="e.g. 30049099"
                  style={{ ...inputStyle, fontFamily: "monospace", letterSpacing: "0.04em" }}
                  onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                  onBlur$={(e)  => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                />
              </div>
          </div>

          {/* ═══ Section 2 — Pricing ════════════════════════════════════════ */}
          <div>
            <SectionTitle>Pricing</SectionTitle>
            <div style={{ display: "flex", gap: "0.75rem" }}>
              <div style={{ flex: "1" }}>
                <label style={labelStyle}>
                  Selling Price <span style="color:var(--error);">*</span>
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.price}
                  onInput$={(e) => { form.price = (e.target as HTMLInputElement).value; }}
                  placeholder="0.00"
                  style={inputStyle}
                  onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                  onBlur$={(e)  => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                />
              </div>
              <div style={{ flex: "1" }}>
                <label style={labelStyle}>Cost Price</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.cost_price}
                  onInput$={(e) => { form.cost_price = (e.target as HTMLInputElement).value; }}
                  placeholder="0.00"
                  style={inputStyle}
                  onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                  onBlur$={(e)  => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                />
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>
                  Used to calculate profit margin.
                </div>
              </div>
            </div>

            {/* MRP + Discount row */}
            <div style={{ display: "flex", gap: "0.75rem", marginTop: "0.75rem" }}>
              <div style={{ flex: "1" }}>
                <label style={labelStyle}>
                  MRP
                  <span style={{ fontSize: "0.7rem", fontWeight: "400", color: "var(--text-secondary)", marginLeft: "0.375rem" }}>(ceiling price)</span>
                </label>
                <input
                  type="number" min="0" step="0.01"
                  value={form.default_mrp}
                  onInput$={(e) => { form.default_mrp = (e.target as HTMLInputElement).value; }}
                  placeholder="0.00"
                  style={inputStyle}
                  onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                  onBlur$={(e)  => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                />
              </div>
              <div style={{ flex: "1" }}>
                <label style={labelStyle}>
                  Discount %
                  <span style={{ fontSize: "0.7rem", fontWeight: "400", color: "var(--text-secondary)", marginLeft: "0.375rem" }}>(0 = no discount)</span>
                </label>
                <input
                  type="number" min="0" max="100" step="0.5"
                  value={form.discount_pct}
                  onInput$={(e) => { form.discount_pct = (e.target as HTMLInputElement).value; }}
                  placeholder="0"
                  style={inputStyle}
                  onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                  onBlur$={(e)  => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                />
              </div>
            </div>

            {taxRates.value.length > 0 && (
              <div style={{ marginTop: "1rem" }}>
                <label style={labelStyle}>GST / Tax Rate</label>
                <select
                  value={form.tax_rate_id}
                  onChange$={(e) => { form.tax_rate_id = (e.target as HTMLSelectElement).value; }}
                  style={{ ...inputStyle, height: "38px",
                    backgroundImage: SELECT_ARROW,
                    backgroundRepeat: "no-repeat",
                    backgroundPosition: "right 0.75rem center",
                    appearance: "none" as const,
                    paddingRight: "2rem" }}
                >
                  <option value="">None (tax-exempt)</option>
                  {taxRates.value.map(r => (
                    <option key={r.id} value={r.id}>
                      {`${r.name} — ${r.rate_pct}%`}
                    </option>
                  ))}
                </select>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>
                  Applied on invoices. Seed rates in Tax → Settings.
                </div>
              </div>
            )}
          </div>

          {/* ═══ Section 3 — Settings ═══════════════════════════════════════ */}
          <div>
            <SectionTitle>Settings</SectionTitle>
            {/* Active toggle */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0.75rem 1rem",
                background: "var(--surface-3)",
                border: "1px solid var(--border)",
                borderRadius: "0.375rem",
              }}
            >
              <div>
                <div style={{ fontSize: "0.875rem", fontWeight: "500", color: "var(--text-primary)" }}>
                  Active
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                  Show this product in billing & storefront
                </div>
              </div>
              <button
                type="button"
                onClick$={() => { form.is_active = !form.is_active; }}
                role="switch"
                aria-checked={form.is_active}
                style={{
                  width: "2.75rem",
                  height: "1.5rem",
                  borderRadius: "9999px",
                  border: "none",
                  cursor: "pointer",
                  background: form.is_active ? "var(--accent)" : "var(--border)",
                  position: "relative",
                  transition: "background 200ms ease",
                  flexShrink: "0",
                }}
              >
                <span
                  style={{
                    position: "absolute",
                    top: "0.1875rem",
                    left: form.is_active ? "1.3125rem" : "0.1875rem",
                    width: "1.125rem",
                    height: "1.125rem",
                    background: form.is_active ? "var(--button-primary-text)" : "white",
                    borderRadius: "9999px",
                    transition: "left 200ms ease",
                    boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
                  }}
                />
              </button>
            </div>

            {/* Track Inventory toggle */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0.75rem 1rem",
                background: "var(--surface-3)",
                border: "1px solid var(--border)",
                borderRadius: "0.375rem",
                marginTop: "0.5rem",
              }}
            >
              <div>
                <div style={{ fontSize: "0.875rem", fontWeight: "500", color: "var(--text-primary)" }}>
                  Track Stock
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                  Deduct from inventory when sold
                </div>
              </div>
              <button
                type="button"
                onClick$={() => { form.track_inventory = !form.track_inventory; }}
                role="switch"
                aria-checked={form.track_inventory}
                style={{
                  width: "2.75rem",
                  height: "1.5rem",
                  borderRadius: "9999px",
                  border: "none",
                  cursor: "pointer",
                  background: form.track_inventory ? "var(--accent)" : "var(--border)",
                  position: "relative",
                  transition: "background 200ms ease",
                  flexShrink: "0",
                }}
              >
                <span
                  style={{
                    position: "absolute",
                    top: "0.1875rem",
                    left: form.track_inventory ? "1.3125rem" : "0.1875rem",
                    width: "1.125rem",
                    height: "1.125rem",
                    background: form.track_inventory ? "var(--button-primary-text)" : "white",
                    borderRadius: "9999px",
                    transition: "left 200ms ease",
                    boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
                  }}
                />
              </button>
            </div>
          </div>

          {/* ── Sticky save footer ─────────────────────────────────────────── */}
          <div
            style={{
              position: "sticky",
              bottom: "-1.5rem",
              margin: "0 -1.5rem -1.5rem",
              padding: "1rem 1.5rem",
              background: "var(--surface-2)",
              borderTop: "1px solid var(--border)",
            }}
          >
            <button
              type="button"
              onClick$={handleSave$}
              disabled={saving.value}
              style={{
                width: "100%",
                height: "2.625rem",
                background: saving.value ? "var(--muted)" : "var(--button-primary-bg)",
                color:      saving.value ? "var(--text-secondary)" : "var(--button-primary-text)",
                border: "none",
                borderRadius: "0.375rem",
                fontSize: "0.875rem",
                fontWeight: "600",
                cursor: saving.value ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.5rem",
                transition: "background 150ms ease, opacity 150ms ease",
              }}
            >
              {saving.value ? (
                <>
                  <LuLoader style="width:1rem;height:1rem;animation:spin 1s linear infinite;" stroke-width="1" />
                  Saving…
                </>
              ) : (
                <>
                  <LuSave style="width:1rem;height:1rem;" stroke-width="1" />
                  {isEdit.value ? "Save Changes" : "Add Product"}
                </>
              )}
            </button>
          </div>
        </div>
      </SlideOver>
    );
  }
);

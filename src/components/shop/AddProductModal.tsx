// src/components/shop/AddProductModal.tsx
//
// WHAT:  Create / Edit product SlideOver for the Shop Products page.
//        Matches the exact design language of LinkModal.tsx:
//          - SlideOver wrapper, SectionTitle dividers, var(--field-fill) inputs
//          - var(--button-primary-bg) / var(--button-primary-text) save button
//          - Accent-border focus ring on every field
//          - Sticky save footer
//
// SECTIONS:
//   Basic     — name, item_type, category, collection, brand, unit, sku, description
//   Media     — main product image (MediaPicker / MediaModal), slider_id, video_url (Shorts/YouTube/Direct), video_media_id
//   Pricing   — selling price, cost price, MRP, discount, GST tax rate
//   Settings  — active toggle (is_active), track inventory toggle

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
import { LuSave, LuLoader, LuImage, LuVideo, LuPlus, LuPackage, LuCheck } from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import { CategorySelect } from "~/components/shop/CategorySelect";
import { CollectionSelect } from "~/components/shop/CollectionSelect";
import { ShopProductPickerModal } from "~/components/shop/ShopProductPickerModal";
import { MediaPickerModal, type MediaItem as PickerMediaItem } from "~/components/media/MediaPickerModal";
import { MediaModal } from "~/components/media/MediaModal";
import { SliderPickerModal, type Slider as PickerSlider } from "~/components/media/SliderPickerModal";
import { SliderModal } from "~/components/media/SliderModal";
import { LuSliders } from "@qwikest/icons/lucide";
import { invoke } from "@tauri-apps/api/core";
import { useAppContext } from "~/lib/app-context";

import { CountryCurrencySelect } from "~/components/common/CountryCurrency";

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
  defaultCategoryId?: string;
  defaultItemType?: string;
  onSaved$: PropFunction<(item: ShopItem) => void>;
}

// ── Form state ────────────────────────────────────────────────────────────────

interface FormState {
  name: string;
  slug: string;
  category_id: string;
  shop_category_id: string;
  parent_id: string;
  collection_id: string;
  brand_id: string;
  unit_id: string;
  sku: string;
  hsn_sac_code: string;
  description: string;
  media_id: string;
  media_url: string;
  seo_og_image: string;
  slider_id: string;
  video_url: string;
  video_media_id: string;
  price: string;
  cost_price: string;
  compare_price: string;
  default_mrp: string;
  discount_pct: string;
  currency: string;
  tax_rate_id: string;
  tax_inclusive: boolean;
  is_active: boolean;
  track_inventory: boolean;
}

const EMPTY: FormState = {
  name: "",
  slug: "",
  category_id: "cat_6",
  shop_category_id: "",
  parent_id: "",
  collection_id: "",
  brand_id: "",
  unit_id: "",
  sku: "",
  hsn_sac_code: "",
  description: "",
  media_id: "",
  media_url: "",
  seo_og_image: "",
  slider_id: "",
  video_url: "",
  video_media_id: "",
  price: "",
  cost_price: "",
  compare_price: "",
  default_mrp: "",
  discount_pct: "",
  currency: "INR",
  tax_rate_id: "",
  tax_inclusive: false,
  is_active: true,
  track_inventory: true,
};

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

const CATEGORY_PREFIXES: Record<string, string> = {
  cat_6: "GN",
  cat_7: "EL",
  cat_8: "CL",
  cat_9: "GR",
  cat_10: "BK",
  cat_11: "HM",
  cat_12: "SP",
  cat_13: "TO",
  cat_14: "BT",
  cat_15: "HE",
  cat_16: "AU",
  cat_17: "OF",
  cat_18: "PT",
  cat_19: "JW",
  cat_20: "SH",
  cat_25: "SV",
  cat_30: "BK",
  cat_50: "ST",
  cat_51: "RN",
};

function generateSku(categoryId: string): string {
  const prefix = CATEGORY_PREFIXES[categoryId] ?? "XX";
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 8; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}${suffix}`.toUpperCase();
}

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

export const AddProductModal = component$<AddProductModalProps>(
  ({ open, editingItem, categories, collections, units, defaultCategoryId, defaultItemType, onSaved$ }) => {
    const app = useAppContext();
    const form = useStore<FormState>({ ...EMPTY });
    const saving = useSignal(false);
    const error = useSignal<string | null>(null);
    const isEdit = useSignal(false);
    const taxRates = useSignal<{ id: string; name: string; rate_pct: number }[]>([]);
    const brands = useSignal<{ id: string; name: string }[]>([]);
    const supportedCurrencies = useSignal<string[]>(["INR", "USD", "EUR", "GBP"]);

    // Media & Slider Modal Signals
    const mediaPickerOpen = useSignal(false);
    const mediaModalOpen = useSignal(false);
    const mediaPickerFilter = useSignal<"all" | "image" | "video" | "document">("image");
    const pickerTarget = useSignal<"main_image" | "video">("main_image");

    const sliderPickerOpen = useSignal(false);
    const sliderModalOpen = useSignal(false);
    const selectedSlider = useSignal<PickerSlider | null>(null);

    const parentPickerOpen = useSignal(false);
    const parentProductName = useSignal("");

    // eslint-disable-next-line qwik/no-use-visible-task
    useVisibleTask$(async () => {
      try {
        const rates = await invoke<{ id: string; name: string; rate_pct: number }[]>("fin_list_tax_rates");
        taxRates.value = rates;
        if (!editingItem.value) {
          const def = await invoke<string | null>("fin_get_default_tax_rate").catch(() => null);
          if (def) form.tax_rate_id = def;
        }
      } catch { /* tax not configured */ }

      try {
        const b = await invoke<{ id: string; name: string }[]>("shop_list_brands");
        brands.value = b;
      } catch { /* brands not loaded */ }

      try {
        const s: any = await invoke("get_settings");
        if (s?.currency && !editingItem.value) {
          form.currency = s.currency;
        }
        if (s?.supported_currencies) {
          const parsed = JSON.parse(s.supported_currencies);
          if (Array.isArray(parsed) && parsed.length > 0) {
            supportedCurrencies.value = parsed;
          }
        }
      } catch { /* settings load ignore */ }
    });

    useTask$(({ track }) => {
      const item = track(() => editingItem.value);
      const isOpen = track(() => open.value);
      track(() => categories.value);

      if (!isOpen) {
        Object.assign(form, EMPTY);
        error.value = null;
        saving.value = false;
        isEdit.value = false;
        selectedSlider.value = null;
        return;
      }

      const defaultUnit = units.value[0]?.id ?? "";

      if (item) {
        isEdit.value = true;
        form.name = item.name;
        form.slug = item.slug;
        form.category_id = item.category_id || "cat_6";
        form.shop_category_id = item.shop_category_id ?? "";
        form.parent_id = item.parent_id ?? "";
        form.collection_id = item.collection_id ?? "";
        form.brand_id = item.brand_id ?? "";
        form.unit_id = item.unit_id ?? defaultUnit;
        form.track_inventory = item.track_inventory === 1;
        form.sku = item.sku ?? "";
        form.hsn_sac_code = item.hsn_sac_code ?? "";
        form.description = item.description ?? "";
        form.media_id = item.media_id ?? "";
        form.seo_og_image = item.seo_og_image ?? "";
        form.slider_id = item.slider_id ?? "";
        form.video_url = item.video_url ?? "";
        form.video_media_id = item.video_media_id ?? "";
        form.price = String(item.price);
        form.cost_price = item.cost_price > 0 ? String(item.cost_price) : "";
        form.compare_price = item.compare_price && item.compare_price > 0 ? String(item.compare_price) : "";
        form.default_mrp = item.default_mrp > 0 ? String(item.default_mrp) : "";
        form.discount_pct = item.discount_pct > 0 ? String(item.discount_pct) : "";
        form.currency = item.currency ?? "INR";
        form.is_active = item.is_active === 1;
        form.tax_inclusive = item.tax_inclusive === 1;

        // Async fetches run in background, NOT blocking synchronous modal popup render
        (async () => {
          if (item.slider_id) {
            try {
              const s = await invoke<PickerSlider>("sliders_get", { sliderId: item.slider_id });
              selectedSlider.value = s;
            } catch { selectedSlider.value = null; }
          } else {
            selectedSlider.value = null;
          }

          if (item.media_id) {
            try {
              const mediaList = await invoke<PickerMediaItem[]>("media_list", { fileType: "all" });
              const found = mediaList.find((m) => m.id === item.media_id);
              if (found) {
                form.media_url = found.url;
                if (!form.seo_og_image) form.seo_og_image = found.url;
              }
            } catch { /* media fetch ignore */ }
          }

          if (item.parent_id) {
            try {
              const p = await invoke<ShopItem>("shop_get_item", { itemId: item.parent_id });
              parentProductName.value = p?.name ?? "";
            } catch { parentProductName.value = ""; }
          } else {
            parentProductName.value = "";
          }

          try {
            const existing = await invoke<{ tax_rate_id: string } | null>("fin_get_item_tax_rate", { itemId: item.id });
            form.tax_rate_id = existing?.tax_rate_id ?? "";
          } catch { form.tax_rate_id = ""; }
        })();
      } else {
        isEdit.value = false;
        selectedSlider.value = null;
        parentProductName.value = "";
        const defaultShopCat = categories.value[0]?.id || "";
        const initialCatId = defaultCategoryId || "cat_6";
        Object.assign(form, { ...EMPTY, unit_id: defaultUnit, category_id: initialCatId, shop_category_id: defaultShopCat });

        (async () => {
          try {
            const def = await invoke<string | null>("fin_get_default_tax_rate").catch(() => null);
            if (def) form.tax_rate_id = def;
          } catch { /* ignore */ }
        })();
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
      error.value = null;

      try {
        let saved: ShopItem;

        const activeProfile = app.profiles.value.find((p: { id: string; user_id?: string }) => p.id === app.activeProfileId.value);

        const sharedData = {
          name: form.name.trim(),
          price: parseFloat(form.price),
          user_id: activeProfile?.user_id || undefined,
          updated_by: activeProfile?.user_id || undefined,
          cost_price: form.cost_price ? parseFloat(form.cost_price) : 0,
          compare_price: form.compare_price ? parseFloat(form.compare_price) : undefined,
          default_mrp: form.default_mrp ? parseFloat(form.default_mrp) : 0,
          discount_pct: form.discount_pct ? parseFloat(form.discount_pct) : 0,
          category_id: form.category_id || "cat_6",
          shop_category_id: form.shop_category_id || undefined,
          parent_id: form.parent_id || undefined,
          collection_id: form.collection_id || undefined,
          brand_id: form.brand_id || undefined,
          unit_id: form.unit_id || undefined,
          description: form.description.trim() || undefined,
          sku: form.sku.trim() || undefined,
          hsn_sac_code: form.hsn_sac_code.trim() || undefined,
          media_id: form.media_id || undefined,
          seo_og_image: form.seo_og_image.trim() || form.media_url.trim() || undefined,
          slider_id: form.slider_id.trim() || undefined,
          video_url: form.video_url.trim() || undefined,
          video_media_id: form.video_media_id || undefined,
          currency: form.currency,
          tax_inclusive: form.tax_inclusive,
          track_inventory: form.track_inventory ? 1 : 0,
        };

        if (isEdit.value && editingItem.value) {
          saved = await invoke<ShopItem>("shop_update_item", {
            itemId: editingItem.value.id,
            data: { ...sharedData, is_active: form.is_active },
          });
        } else {
          saved = await invoke<ShopItem>("shop_create_item", {
            data: { ...sharedData, item_type: defaultItemType || "physical" },
          });
        }

        await invoke("fin_assign_tax_rate_to_item", {
          itemId: saved.id,
          rateId: form.tax_rate_id || null,
        }).catch((e) => console.warn("[AddProductModal] assign tax rate failed:", e));

        await onSaved$(saved);
        open.value = false;
      } catch (err) {
        error.value = String(err);
      } finally {
        saving.value = false;
      }
    });

    return (
      <>
        <SlideOver
          open={open}
          title={isEdit.value ? "Edit Product" : "Add New Product"}
          subtitle="Manage product details, pricing, and tax settings."
          width="540px"
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
            {error.value && (
              <div
                style={{
                  padding: "0.75rem 1rem",
                  background: "rgba(239, 68, 68, 0.1)",
                  border: "1px solid rgba(239, 68, 68, 0.3)",
                  borderRadius: "0.375rem",
                  color: "var(--error)",
                  fontSize: "0.8125rem",
                }}
              >
                {error.value}
              </div>
            )}

            {/* ═══ Section 1 — Basic Info ════════════════════════════════════ */}
            <div>
              <SectionTitle>Basic Information</SectionTitle>

              <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
                <div>
                  <label style={labelStyle}>
                    Product Name <span style="color:var(--error);">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onInput$={(e) => {
                      form.name = (e.target as HTMLInputElement).value;
                      if (!isEdit.value && form.category_id && !form.sku) {
                        form.sku = generateSku(form.category_id);
                      }
                    }}
                    placeholder="e.g. Premium Cotton T-Shirt"
                    style={inputStyle}
                    onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                    onBlur$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Category</label>
                  <CategorySelect
                    value={form.shop_category_id}
                    onChange$={$((id: string) => { form.shop_category_id = id; })}
                    categories={categories}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Collection</label>
                  <CollectionSelect
                    value={form.collection_id}
                    onChange$={$((id: string) => { form.collection_id = id; })}
                    collections={collections}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Parent Product (Outfit Set / Multi-item)</label>
                  <button
                    type="button"
                    onClick$={() => { parentPickerOpen.value = true; }}
                    style={{
                      ...inputStyle,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      cursor: "pointer",
                      textAlign: "left",
                      borderColor: form.parent_id ? "var(--accent)" : "var(--border)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", overflow: "hidden" }}>
                      {form.parent_id && (
                        <div
                          style={{
                            width: "1.125rem",
                            height: "1.125rem",
                            borderRadius: "50%",
                            background: "var(--button-primary-bg, var(--accent))",
                            color: "var(--button-primary-text, #ffffff)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          <LuCheck style={{ width: "0.75rem", height: "0.75rem", strokeWidth: 3 }} />
                        </div>
                      )}
                      <span style={{ color: form.parent_id ? "var(--text-primary)" : "var(--text-tertiary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {parentProductName.value || (form.parent_id ? "Selected Parent Item" : "None (Root / Standalone Product)")}
                      </span>
                    </div>
                    <LuPackage style={{ width: "1rem", height: "1rem", color: form.parent_id ? "var(--accent)" : "var(--text-tertiary)", flexShrink: 0 }} />
                  </button>
                </div>

                <div>
                  <label style={labelStyle}>Brand</label>
                  <select
                    value={form.brand_id}
                    onChange$={(e) => { form.brand_id = (e.target as HTMLSelectElement).value; }}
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
                    onBlur$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                  >
                    <option value="">No Brand</option>
                    {brands.value.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>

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
                      onBlur$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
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
                        title="Auto-generate SKU">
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
                      onBlur$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                    />
                  </div>
                </div>

                <div>
                  <label style={labelStyle}>Description</label>
                  <textarea
                    value={form.description}
                    onInput$={(e) => { form.description = (e.target as HTMLTextAreaElement).value; }}
                    placeholder="Short description..."
                    rows={3}
                    style={{
                      ...inputStyle,
                      resize: "vertical",
                      minHeight: "4.5rem",
                      lineHeight: "1.5",
                    }}
                    onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                    onBlur$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                  />
                </div>

                <div>
                  <label style={labelStyle}>
                    HSN / SAC Code
                    <span style={{ fontSize: "0.7rem", fontWeight: "400", color: "var(--text-secondary)", marginLeft: "0.375rem" }}>
                      (GST invoice code)
                    </span>
                  </label>
                  <input
                    type="text"
                    value={form.hsn_sac_code}
                    onInput$={(e) => { form.hsn_sac_code = (e.target as HTMLInputElement).value.toUpperCase(); }}
                    placeholder="e.g. 30049099"
                    style={{ ...inputStyle, fontFamily: "monospace", letterSpacing: "0.04em" }}
                    onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                    onBlur$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                  />
                </div>
              </div>
            </div>

            {/* ═══ Section 2 — Pricing & Taxes ═══════════════════════════════ */}
            <div style={{ marginBottom: "1.5rem" }}>
              <SectionTitle>Pricing & Taxes</SectionTitle>

              <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
                {/* Row 1: Currency | Discounts */}
                <div style={{ display: "flex", gap: "0.75rem" }}>
                  <div style={{ flex: "1" }}>
                    <label style={labelStyle}>Currency</label>
                    <CountryCurrencySelect
                      allowedCodes={supportedCurrencies.value}
                      value={form.currency}
                      onChange$={(val) => { form.currency = val; }}
                      style={{
                        ...inputStyle,
                        height: "38px",
                        appearance: "none" as const,
                        paddingRight: "2rem",
                        backgroundImage: SELECT_ARROW,
                        backgroundRepeat: "no-repeat",
                        backgroundPosition: "right 0.75rem center",
                      }}
                    />
                  </div>
                  <div style={{ flex: "1" }}>
                    <label style={labelStyle}>Discounts (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      value={form.discount_pct}
                      onInput$={(e) => { form.discount_pct = (e.target as HTMLInputElement).value; }}
                      placeholder="0"
                      style={inputStyle}
                      onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                      onBlur$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                    />
                  </div>
                </div>

                {/* Row 2: Selling Price | Compare At Price */}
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
                      onBlur$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                    />
                  </div>
                  <div style={{ flex: "1" }}>
                    <label style={labelStyle}>Compare At Price (Was / Original)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.compare_price}
                      onInput$={(e) => { form.compare_price = (e.target as HTMLInputElement).value; }}
                      placeholder="0.00 (Original price)"
                      style={inputStyle}
                      onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                      onBlur$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                    />
                  </div>
                </div>

                {/* Row 3: Cost Price | MRP */}
                <div style={{ display: "flex", gap: "0.75rem" }}>
                  <div style={{ flex: "1" }}>
                    <label style={labelStyle}>Cost Price</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.cost_price}
                      onInput$={(e) => { form.cost_price = (e.target as HTMLInputElement).value; }}
                      placeholder="0.00 (Purchase / Mfg cost)"
                      style={inputStyle}
                      onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                      onBlur$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                    />
                  </div>
                  <div style={{ flex: "1" }}>
                    <label style={labelStyle}>Default MRP (Ceiling Price)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.default_mrp}
                      onInput$={(e) => { form.default_mrp = (e.target as HTMLInputElement).value; }}
                      placeholder="0.00 (Max retail price)"
                      style={inputStyle}
                      onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                      onBlur$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                    />
                  </div>
                </div>

                {/* Row 4: GST / Tax Rate */}
                {taxRates.value.length > 0 && (
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.375rem" }}>
                      <label style={{ ...labelStyle, marginBottom: 0 }}>GST / Tax Rate</label>
                      {form.tax_inclusive && (
                        <span
                          style={{
                            fontSize: "0.7rem",
                            fontWeight: "600",
                            color: "var(--accent)",
                            background: "rgba(59, 130, 246, 0.12)",
                            border: "1px solid var(--accent)",
                            borderRadius: "0.25rem",
                            padding: "0.1rem 0.4rem",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "0.25rem",
                          }}
                        >
                          <LuCheck style={{ width: "0.75rem", height: "0.75rem", strokeWidth: 3 }} />
                          Tax Inclusive
                        </span>
                      )}
                    </div>
                    <select
                      value={form.tax_rate_id}
                      onChange$={(e) => { form.tax_rate_id = (e.target as HTMLSelectElement).value; }}
                      style={{
                        ...inputStyle,
                        height: "38px",
                        backgroundImage: SELECT_ARROW,
                        backgroundRepeat: "no-repeat",
                        backgroundPosition: "right 0.75rem center",
                        appearance: "none" as const,
                        paddingRight: "2rem",
                        borderColor: form.tax_inclusive ? "var(--accent)" : "var(--border)",
                      }}
                    >
                      <option value="">None (tax-exempt)</option>
                      {taxRates.value.map(r => (
                        <option key={r.id} value={r.id}>
                          {`${r.name} — ${r.rate_pct}%`}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Row 5: Tax Inclusive Checkbox Container */}
                <div
                  style={{
                    padding: "0.625rem 0.875rem",
                    borderRadius: "0.5rem",
                    border: form.tax_inclusive ? "1px solid var(--accent)" : "1px solid var(--border)",
                    background: form.tax_inclusive ? "rgba(59, 130, 246, 0.08)" : "var(--surface-2)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    cursor: "pointer",
                    userSelect: "none",
                  }}
                  onClick$={() => { form.tax_inclusive = !form.tax_inclusive; }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.625rem" }}>
                    <div
                      style={{
                        width: "1.125rem",
                        height: "1.125rem",
                        borderRadius: "0.25rem",
                        border: form.tax_inclusive ? "1.5px solid #3b82f6" : "1.5px solid var(--text-secondary)",
                        background: form.tax_inclusive ? "#3b82f6" : "transparent",
                        color: "#ffffff",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      {form.tax_inclusive && (
                        <LuCheck style={{ width: "0.75rem", height: "0.75rem", strokeWidth: 3 }} />
                      )}
                    </div>
                    <span style={{ fontSize: "0.875rem", fontWeight: "500", color: form.tax_inclusive ? "var(--text-primary)" : "var(--text-secondary)" }}>
                      Selling price includes tax (Tax Inclusive)
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* ═══ Section 3 — Media & Video ═════════════════════════════════ */}
            <div style={{ marginBottom: "1.5rem" }}>
              <SectionTitle>Product Media & Video</SectionTitle>

              {/* Primary Product Image */}
              <div style={{ marginBottom: "1rem" }}>
                <label style={labelStyle}>Primary Product Image</label>
                <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
                  {form.media_url ? (
                    <div style={{ position: "relative", width: "4.5rem", height: "4.5rem", borderRadius: "0.5rem", border: "1px solid var(--border)", overflow: "hidden", background: "var(--surface-3)" }}>
                      <img src={form.media_url} alt="Product preview" width="72" height="72" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      <button
                        type="button"
                        onClick$={() => { form.media_id = ""; form.media_url = ""; }}
                        style={{ position: "absolute", top: "2px", right: "2px", background: "rgba(0,0,0,0.6)", color: "#fff", border: "none", borderRadius: "50%", width: "1.25rem", height: "1.25rem", fontSize: "0.7rem", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <div style={{ width: "4.5rem", height: "4.5rem", borderRadius: "0.5rem", border: "1px dashed var(--border)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "var(--field-fill)", color: "var(--text-secondary)", fontSize: "0.7rem" }}>
                      <LuImage style={{ width: "1.25rem", height: "1.25rem", marginBottom: "2px" }} />
                      No Image
                    </div>
                  )}

                  <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
                    <button
                      type="button"
                      onClick$={() => { pickerTarget.value = "main_image"; mediaPickerFilter.value = "image"; mediaPickerOpen.value = true; }}
                      style={{ padding: "0.4rem 0.75rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.375rem", fontSize: "0.8125rem", fontWeight: "600", color: "var(--text-primary)", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.375rem" }}
                    >
                      <LuImage style={{ width: "0.875rem", height: "0.875rem" }} />
                      Select from Media Library
                    </button>
                    <button
                      type="button"
                      onClick$={() => { pickerTarget.value = "main_image"; mediaModalOpen.value = true; }}
                      style={{ padding: "0.4rem 0.75rem", background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.25)", borderRadius: "0.375rem", fontSize: "0.8125rem", fontWeight: "600", color: "#3b82f6", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.375rem" }}
                    >
                      <LuPlus style={{ width: "0.875rem", height: "0.875rem" }} />
                      Upload New Image (R2 / Webflow)
                    </button>
                  </div>
                </div>
              </div>

              {/* Multiple Image Gallery Slider */}
              <div style={{ marginBottom: "1rem" }}>
                <label style={labelStyle}>Gallery Image Slider (Product Carousel)</label>

                {form.slider_id ? (
                  /* Selected Slider Card with Thumbnail Strip Preview */
                  <div
                    style={{
                      padding: "0.875rem",
                      borderRadius: "0.5rem",
                      background: "var(--surface-2)",
                      border: "1px solid var(--border)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "0.625rem",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <span style={{ fontSize: "0.9375rem", fontWeight: "600", color: "var(--text-primary)" }}>
                          {selectedSlider.value?.title || `Slider: ${form.slider_id}`}
                        </span>
                        {selectedSlider.value && (
                          <span style={{ padding: "0.15rem 0.4rem", borderRadius: "0.25rem", background: "var(--surface-3)", color: "var(--text-secondary)", fontSize: "0.7rem", fontWeight: "600" }}>
                            {selectedSlider.value.items.length} {selectedSlider.value.items.length === 1 ? "image" : "images"}
                          </span>
                        )}
                      </div>

                      <div style={{ display: "flex", gap: "0.375rem" }}>
                        <button
                          type="button"
                          onClick$={() => { sliderPickerOpen.value = true; }}
                          style={{ padding: "0.3rem 0.6rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.25rem", fontSize: "0.75rem", fontWeight: "600", color: "var(--text-primary)", cursor: "pointer" }}
                        >
                          Change
                        </button>
                        <button
                          type="button"
                          onClick$={() => { form.slider_id = ""; selectedSlider.value = null; }}
                          style={{ padding: "0.3rem 0.6rem", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: "0.25rem", fontSize: "0.75rem", fontWeight: "600", color: "var(--error)", cursor: "pointer" }}
                        >
                          Remove
                        </button>
                      </div>
                    </div>

                    {/* Image Thumbnails Strip */}
                    <div style={{ display: "flex", gap: "0.5rem", overflowX: "auto", paddingBottom: "0.25rem" }}>
                      {!selectedSlider.value || selectedSlider.value.items.length === 0 ? (
                        <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", fontStyle: "italic" }}>
                          No images in this slider
                        </div>
                      ) : (
                        selectedSlider.value.items.map((item, idx) => (
                          <div
                            key={item.id || idx}
                            style={{
                              width: "3.5rem",
                              height: "3.5rem",
                              borderRadius: "0.375rem",
                              border: "1px solid var(--border)",
                              overflow: "hidden",
                              background: "var(--surface-3)",
                              flexShrink: 0,
                            }}
                          >
                            {item.media_url ? (
                              <img src={item.media_url} alt="Slide preview" width="48" height="48" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                            ) : (
                              <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-secondary)" }}>
                                <LuImage style={{ width: "1rem", height: "1rem" }} />
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ) : (
                  /* Action Buttons when no slider is selected */
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button
                      type="button"
                      onClick$={() => { sliderPickerOpen.value = true; }}
                      style={{ padding: "0.5rem 0.875rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.375rem", fontSize: "0.8125rem", fontWeight: "600", color: "var(--text-primary)", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.375rem" }}
                    >
                      <LuSliders style={{ width: "0.875rem", height: "0.875rem" }} />
                      Select Gallery Slider
                    </button>

                    <button
                      type="button"
                      onClick$={() => { sliderModalOpen.value = true; }}
                      style={{ padding: "0.5rem 0.875rem", background: "var(--button-primary-bg)", color: "var(--button-primary-text)", border: "none", borderRadius: "0.375rem", fontSize: "0.8125rem", fontWeight: "600", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.375rem" }}
                    >
                      <LuPlus style={{ width: "0.875rem", height: "0.875rem" }} />
                      Create New Slider
                    </button>
                  </div>
                )}
              </div>

              {/* Video Feed / YouTube Shorts */}
              <div>
                <label style={labelStyle}>Product Video / Shorts Feed URL (Optional)</label>
                <div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.375rem" }}>
                  <input
                    type="text"
                    placeholder="https://youtube.com/shorts/... or video URL"
                    value={form.video_url}
                    onInput$={(e) => { form.video_url = (e.target as HTMLInputElement).value; }}
                    style={{ ...inputStyle, flex: 1 }}
                    onFocus$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--accent)"; }}
                    onBlur$={(e) => { (e.target as HTMLElement).style.borderColor = "var(--border)"; }}
                  />
                  <button
                    type="button"
                    onClick$={() => { pickerTarget.value = "video"; mediaPickerFilter.value = "video"; mediaPickerOpen.value = true; }}
                    style={{ padding: "0.4rem 0.65rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.375rem", fontSize: "0.75rem", fontWeight: "600", color: "var(--text-primary)", cursor: "pointer", whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: "0.25rem" }}
                  >
                    <LuVideo style={{ width: "0.875rem", height: "0.875rem" }} />
                    Pick Video
                  </button>
                  <button
                    type="button"
                    onClick$={() => { pickerTarget.value = "video"; mediaModalOpen.value = true; }}
                    style={{ padding: "0.4rem 0.65rem", background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.25)", borderRadius: "0.375rem", fontSize: "0.75rem", fontWeight: "600", color: "#3b82f6", cursor: "pointer", whiteSpace: "nowrap", display: "flex", alignItems: "center", gap: "0.25rem" }}
                  >
                    + Upload
                  </button>
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                  Supports YouTube link, Shorts-style video feed URL, or uploaded video media file.
                </div>
              </div>
            </div>

            {/* ═══ Section 4 — Settings ═══════════════════════════════════════ */}
            <div>
              <SectionTitle>Settings</SectionTitle>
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
                  color: saving.value ? "var(--text-secondary)" : "var(--button-primary-text)",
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

        {/* Media Picker Modal */}
        <MediaPickerModal
          open={mediaPickerOpen}
          filterType={mediaPickerFilter.value}
          onSelected$={$((media: PickerMediaItem) => {
            if (pickerTarget.value === "main_image") {
              const currentOg = form.seo_og_image;
              const prevUrl = form.media_url;
              const shouldUpdateOg = !currentOg || currentOg === prevUrl;
              form.media_id = media.id;
              form.media_url = media.url;
              if (shouldUpdateOg) form.seo_og_image = media.url;
            } else if (pickerTarget.value === "video") {
              form.video_media_id = media.id;
              if (!form.video_url) form.video_url = media.url;
            }
            mediaPickerOpen.value = false;
          })}
        />

        {/* Media Modal (Upload to R2 / Webflow) */}
        <MediaModal
          open={mediaModalOpen}
          onUploaded$={$((media: any) => {
            if (pickerTarget.value === "main_image") {
              const currentOg = form.seo_og_image;
              const prevUrl = form.media_url;
              const shouldUpdateOg = !currentOg || currentOg === prevUrl;
              form.media_id = media.id;
              form.media_url = media.url;
              if (shouldUpdateOg) form.seo_og_image = media.url;
            } else if (pickerTarget.value === "video") {
              form.video_media_id = media.id;
              if (!form.video_url) form.video_url = media.url;
            }
            mediaModalOpen.value = false;
          })}
        />

        {/* Slider Picker Modal */}
        <SliderPickerModal
          open={sliderPickerOpen}
          selectedSliderId={form.slider_id}
          onSelected$={$((slider: PickerSlider) => {
            form.slider_id = slider.id;
            selectedSlider.value = slider;
          })}
          onCreateRequested$={$(() => {
            sliderPickerOpen.value = false;
            sliderModalOpen.value = true;
          })}
        />

        {/* Slider Create / Edit Modal */}
        <SliderModal
          open={sliderModalOpen}
          onSaved$={$((slider: PickerSlider) => {
            form.slider_id = slider.id;
            selectedSlider.value = slider;
          })}
        />

        {/* Parent Product Picker Modal */}
        <ShopProductPickerModal
          open={parentPickerOpen}
          selectedParentId={form.parent_id}
          excludeItemId={editingItem.value?.id}
          onSelect$={$((item) => {
            if (item) {
              form.parent_id = item.id;
              parentProductName.value = item.name;
            } else {
              form.parent_id = "";
              parentProductName.value = "";
            }
          })}
        />
      </>
    );
  }
);

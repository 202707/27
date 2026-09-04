// src/components/shop/NewBillModal.tsx
//
// WHAT:  POS billing SlideOver for the Shop Billing page.
//        Wider panel (680px) — left product grid + right running bill.
//
// FLOW:
//   open.value = true → panel slides in
//   User taps a product card → added to bill (repeat = +1 qty)
//   +/- controls adjust qty; trash removes the line
//   "Charge" opens the payment step (inside same panel)
//   Confirm payment → shop_create_invoice + shop_record_payment
//   → onBilled$({ invoice, total }) fires → parent shows success toast
//
// IPC: shop_list_items, shop_create_invoice, shop_record_payment
//
// RULES: No routeLoader$, no server$, no fetch() — invoke() only.
//        Icons inline only (no icon props — Qwik serialization).

import { CustomerLookupSlideOver, type CustomerBasic } from "~/components/shop/CustomerLookupSlideOver";
import { CustomerDetailSlideOver, type CustomerAddress } from "~/components/shop/CustomerDetailSlideOver";
import { useLocation } from "@builder.io/qwik-city";
import {
  component$,
  useSignal,
  useVisibleTask$,
  useComputed$,
  useTask$,
  useStylesScoped$,
  $,
  type Signal,
  type PropFunction,
} from "@builder.io/qwik";
import {
  LuSearch,
  LuPlus,
  LuMinus,
  LuTrash2,
  LuSave,
  LuLoader,
  LuChevronLeft,
  LuChevronRight,
  LuChevronDown,
  LuX,
} from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import { invoke } from "@tauri-apps/api/core";
import { fmtMoney } from "~/lib/fin-format";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface ItemBatch {
  id: string;
  profile_id: string;
  item_id: string;
  batch_no: string;
  mfg_date?: number | null;
  expiry_date?: number | null;
  qty_received: number;
  qty_remaining: number;
  purchase_price: number;
  mrp: number;
  landing_cost: number;
  pack_size?: string | null;
  conversion_factor?: number;
  shelf_location?: string | null;
  is_active?: number;
  created_at?: number;
}

export interface TaxRate {
  id: string;
  name: string;
  rate_pct: number;
  is_default: number;
}

export interface TaxConfig {
  regime: string;
  country: string;
  currency: string;
  tax_mode: string;
  global_tax_rate?: number;
  global_tax_rate_id?: string;
  tax_inclusive?: number;
}

export interface ShopItem {
  id: string;
  name: string;
  price: number;
  price_delta?: number;
  cost_price?: number;
  compare_price?: number;
  default_mrp: number;
  unit_price?: number;
  discount_pct: number;
  extra_discount?: number;
  is_taxable?: number;
  tax_inclusive?: number;
  currency?: string;
  category_id?: string;
  shop_category_id?: string;
  unit_id?: string;
  sku?: string;
  hsn_sac_code?: string;
  media_url?: string;
  seo_og_image?: string;
  item_type?: string;
  has_variants?: number;
  pack_size?: string;
  conversion_factor?: number;
  scheme_on?: number;
  scheme_free?: number;
  tax_rate_id?: string;
}

export function calcItemTaxRate(
  item: ShopItem,
  taxRatesList: TaxRate[],
  config: TaxConfig | null
): { ratePct: number; label: string; isExempt: boolean } {
  // Explicitly marked exempt
  const isExplicitExempt =
    item.tax_rate_id === "exempt" ||
    item.tax_rate_id === "nil" ||
    (item.is_taxable === 0 && (item.tax_rate_id === "exempt" || item.tax_rate_id === "nil"));
  if (isExplicitExempt) {
    return { ratePct: 0, label: "Exempt", isExempt: true };
  }

  // If in Global Flat Tax Rate mode:
  if (config?.tax_mode === "global") {
    const gRate = config.global_tax_rate ?? 0;
    if (gRate > 0) {
      const regime = config.regime && config.regime !== "None" ? config.regime : "Tax";
      return { ratePct: gRate, label: `${regime} ${gRate}%`, isExempt: false };
    }
    if (config.global_tax_rate_id) {
      const matched = taxRatesList.find((r) => r.id === config.global_tax_rate_id);
      if (matched && matched.rate_pct > 0) {
        const name = matched.name?.trim() || config.regime || "Tax";
        const label = name.includes("%") ? name : `${name} ${matched.rate_pct}%`;
        return { ratePct: matched.rate_pct, label, isExempt: false };
      }
    }
    return { ratePct: 0, label: "0%", isExempt: false };
  }

  // Item-level tax slab mode
  if (item.tax_rate_id) {
    const trId = String(item.tax_rate_id).trim();
    const matched = taxRatesList.find(
      (r) => r.id === trId || r.name.toLowerCase() === trId.toLowerCase() || String(r.rate_pct) === trId
    );
    if (matched) {
      const name = matched.name?.trim() || config?.regime || "GST";
      const label = name.includes("%") ? name : `${name} ${matched.rate_pct}%`;
      return { ratePct: matched.rate_pct, label, isExempt: matched.rate_pct === 0 };
    }

    // Direct numeric fallback (e.g. if "28" or "28%" was saved)
    const num = parseFloat(trId.replace(/[^0-9.]/g, ""));
    if (!isNaN(num) && num > 0) {
      const regime = config?.regime && config?.regime !== "None" ? config.regime : "GST";
      return { ratePct: num, label: `${regime} ${num}%`, isExempt: false };
    }
  }

  return { ratePct: 0, label: "0%", isExempt: false };
}

interface BillLine {
  item: ShopItem;
  qty: number;
  free_qty?: number;   // free bonus units from scheme
  discount_pct: number;   // per-line discount %
  extra_discount: number;   // per-line extra discount %
  batch?: ItemBatch | null;
}

export interface BilledResult {
  invoiceId: string;
  docNumber: string;
  total: number;
}

export interface PrefillBillLine {
  itemId: string;
  name: string;
  qty: number;
  price?: number;
}

export function calcFreeQty(qty: number, item: ShopItem): number {
  if (item.scheme_on && item.scheme_on > 0 && item.scheme_free && item.scheme_free > 0) {
    return Math.floor(qty / item.scheme_on) * item.scheme_free;
  }
  return 0;
}

export interface NewBillModalProps {
  open: Signal<boolean>;
  customers: Signal<CustomerBasic[]>;   // pre-loaded by billing page on mount
  onBilled$: PropFunction<(result: BilledResult) => void>;
  // Optional edit mode: pre-fills the bill from an existing invoice
  editInvoice?: Signal<import("~/components/shop/InvoiceDetailSlideOver").InvoiceDetail | null>;
  filterCategoryId?: string;
  prefillLines?: Signal<PrefillBillLine[]>;
  prefillCustomerName?: Signal<string>;
}

const STYLES = `
  .bill-step1-layout {
    display: flex;
    gap: 1.25rem;
    flex: 1;
    min-height: 0;
    height: 100%;
    overflow: hidden;
  }
  .bill-left-panel {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.875rem;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }
  .bill-item-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(115px, 1fr));
    gap: 0.5rem;
    overflow-y: auto;
    flex: 1;
    min-height: 140px;
    align-content: start;
    padding-right: 0.25rem;
    scrollbar-width: none;
    -ms-overflow-style: none;
  }
  .bill-item-grid::-webkit-scrollbar {
    display: none;
    width: 0;
    height: 0;
  }
  .bill-item-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    overflow: hidden;
    cursor: pointer;
    transition: border-color 150ms ease, transform 0.1s;
    user-select: none;
    position: relative;
    display: flex;
    flex-direction: column;
    min-height: 110px;
    flex-shrink: 0;
  }
  .bill-item-thumb {
    width: 100%;
    height: 4.5rem;
    overflow: hidden;
    background: var(--surface-3);
    border-bottom: 1px solid var(--border);
    flex-shrink: 0;
  }
  .bill-item-info {
    padding: 0.5rem 0.625rem;
    display: flex;
    flex-direction: column;
    flex: 1;
    gap: 0.25rem;
  }
  .bill-item-title {
    font-size: 0.8125rem;
    font-weight: 500;
    color: var(--text-primary);
    line-height: 1.3;
    word-break: break-word;
  }
  .bill-item-price-val {
    font-size: 0.9375rem;
    font-weight: 700;
    color: var(--accent);
    font-variant-numeric: tabular-nums;
  }
  .bill-show-more-wrap {
    grid-column: 1 / -1;
    display: flex;
    justify-content: center;
    padding: 0.75rem 0;
  }
  .bill-right-panel {
    width: 320px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    overflow: hidden;
    height: 100%;
    min-height: 0;
  }
  .bill-cart-scroll-area {
    flex: 1;
    overflow-y: auto;
    min-height: 0;
    padding: 0.375rem 0;
    scrollbar-width: none;
    -ms-overflow-style: none;
  }
  .bill-cart-scroll-area::-webkit-scrollbar {
    display: none;
    width: 0;
    height: 0;
  }

  @media (max-width: 640px) {
    .bill-step1-layout {
      flex-direction: column !important;
      overflow: hidden !important;
      gap: 0.5rem !important;
      height: 100% !important;
      flex: 1 !important;
      min-height: 0 !important;
    }

    /* ── 1. When Cart is Empty (0 items): 3+ rows of products, compact cart at bottom ── */
    .bill-step1-layout.cart-empty .bill-left-panel {
      flex: 1 1 0% !important;
      min-height: 0 !important;
      display: flex !important;
      flex-direction: column !important;
      overflow: hidden !important;
      gap: 0.5rem !important;
    }
    .bill-step1-layout.cart-empty .bill-item-grid {
      display: grid !important;
      grid-template-columns: repeat(auto-fill, minmax(90px, 1fr)) !important;
      gap: 0.35rem !important;
      overflow-y: auto !important;
      flex: 1 1 0% !important;
      min-height: 0 !important;
      max-height: none !important;
      height: auto !important;
      padding-bottom: 0.25rem !important;
    }
    .bill-step1-layout.cart-empty .bill-show-more-wrap {
      grid-column: 1 / -1 !important;
      padding: 0.5rem 0 !important;
      display: flex !important;
      justify-content: center !important;
      height: auto !important;
    }
    .bill-step1-layout.cart-empty .bill-right-panel {
      width: 100% !important;
      flex: 0 0 auto !important;
      min-height: auto !important;
      height: auto !important;
      max-height: none !important;
      display: flex !important;
      flex-direction: column !important;
    }
    .bill-step1-layout.cart-empty .bill-cart-scroll-area {
      flex: 0 0 auto !important;
      min-height: auto !important;
      overflow-y: visible !important;
      padding: 0.25rem 0 !important;
    }

    /* ── 2. When Cart Has 1 to 5 Items: Cart box expands incrementally, grid naturally shrinks ── */
    .bill-step1-layout.cart-some-items .bill-left-panel {
      flex: 1 1 auto !important;
      min-height: 120px !important;
      display: flex !important;
      flex-direction: column !important;
      overflow: hidden !important;
      gap: 0.375rem !important;
    }
    .bill-step1-layout.cart-some-items .bill-item-grid {
      display: grid !important;
      grid-template-columns: repeat(auto-fill, minmax(90px, 1fr)) !important;
      gap: 0.35rem !important;
      overflow-y: auto !important;
      flex: 1 1 auto !important;
      min-height: 90px !important;
      max-height: none !important;
      height: auto !important;
      padding-bottom: 0.25rem !important;
    }
    .bill-step1-layout.cart-some-items .bill-show-more-wrap {
      grid-column: 1 / -1 !important;
      padding: 0.4rem 0 !important;
      display: flex !important;
      justify-content: center !important;
      height: auto !important;
    }
    .bill-step1-layout.cart-some-items .bill-right-panel {
      width: 100% !important;
      flex: 0 1 auto !important;
      min-height: 0 !important;
      height: auto !important;
      max-height: calc(100% - 145px) !important;
      display: flex !important;
      flex-direction: column !important;
      overflow: hidden !important;
    }
    .bill-step1-layout.cart-some-items .bill-cart-scroll-area {
      flex: 0 1 auto !important;
      min-height: 0 !important;
      overflow-y: auto !important;
      padding: 0.25rem 0 !important;
    }

    /* ── 3. When Cart Has 6+ Items: Product catalog becomes 1-row horizontal scroll strip, Cart box expands to full remaining height ── */
    .bill-step1-layout.cart-many-items .bill-left-panel {
      flex: 0 0 auto !important;
      gap: 0.375rem !important;
      min-height: 0 !important;
      overflow: visible !important;
    }
    .bill-step1-layout.cart-many-items .bill-item-grid {
      display: flex !important;
      flex-direction: row !important;
      overflow-x: auto !important;
      overflow-y: hidden !important;
      flex-wrap: nowrap !important;
      gap: 0.35rem !important;
      min-height: 100px !important;
      max-height: 105px !important;
      height: 105px !important;
      flex: 0 0 auto !important;
      padding-bottom: 0.25rem !important;
      -webkit-overflow-scrolling: touch;
      scrollbar-width: none !important;
      -ms-overflow-style: none !important;
    }
    .bill-step1-layout.cart-many-items .bill-show-more-wrap {
      grid-column: auto !important;
      padding: 0 !important;
      display: flex !important;
      align-items: center !important;
      flex-shrink: 0 !important;
      height: 100px !important;
    }
    .bill-step1-layout.cart-many-items .bill-show-more-wrap button {
      height: 100% !important;
      padding: 0.5rem 0.75rem !important;
      font-size: 0.75rem !important;
      white-space: nowrap !important;
    }
    .bill-step1-layout.cart-many-items .bill-right-panel {
      width: 100% !important;
      flex: 1 1 0% !important;
      min-height: 0 !important;
      height: 100% !important;
      max-height: none !important;
      display: flex !important;
      flex-direction: column !important;
      overflow: hidden !important;
    }
    .bill-step1-layout.cart-many-items .bill-cart-scroll-area {
      flex: 1 1 0% !important;
      overflow-y: auto !important;
      min-height: 0 !important;
      padding: 0.25rem 0 !important;
    }

    /* Common Card Styling on Mobile */
    .bill-item-card {
      width: 95px !important;
      min-width: 95px !important;
      max-width: 95px !important;
      min-height: 95px !important;
      height: 95px !important;
      flex-shrink: 0 !important;
    }
    .bill-item-thumb {
      height: 2.75rem !important;
    }
    .bill-item-info {
      padding: 0.25rem 0.35rem !important;
      gap: 0.1rem !important;
    }
    .bill-item-title {
      font-size: 0.6875rem !important;
      line-height: 1.1 !important;
      white-space: nowrap !important;
      overflow: hidden !important;
      text-overflow: ellipsis !important;
    }
    .bill-item-price-val {
      font-size: 0.75rem !important;
    }
  }
`;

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

export const NewBillModal = component$<NewBillModalProps>(({
  open,
  customers,
  onBilled$,
  editInvoice,
  filterCategoryId,
  prefillLines,
  prefillCustomerName,
}) => {
  useStylesScoped$(STYLES);

  const loc = useLocation();
  const isRestaurant = loc.url.pathname.includes("/restaurant");
  const allItems = useSignal<ShopItem[]>([]);
  const query = useSignal("");
  const bill = useSignal<BillLine[]>([]);
  const loading = useSignal(false);
  const loaded = useSignal(false);
  // item_id → qty_on_hand (for stock badge)
  const stockMap = useSignal<Record<string, number>>({});

  interface OutstandingInvoiceSummary {
    document_id: string;
    doc_number: string;
    grand_total: number;
    amount_paid: number;
    amount_due: number;
    doc_date: number;
  }

  interface CustomerBillingContext {
    customer_id: string;
    customer_name: string;
    email?: string | null;
    phone?: string | null;
    credit_limit: number;
    credit_used: number;
    wallet_balance?: number;
    store_credit?: number;
    collect_taxes: number;
    accepts_email_marketing: number;
    accepts_sms_marketing: number;
    notes?: string | null;
    tags?: string | null;
    addresses?: string | null;
    gst_supply_type?: string;
    total_spent: number;
    total_orders: number;
    available_credit: number;
    is_over_limit: boolean;
    outstanding_invoices: OutstandingInvoiceSummary[];
  }

  // "pay" step toggle (inside the same panel)
  const payStep = useSignal(false);
  const payMode = useSignal<"cash" | "card" | "upi" | "bank" | "cheque">("cash");
  const customerName = useSignal("");   // kept for walk-in free-text
  const pickedCustomer = useSignal<CustomerBasic | null>(null);
  const creditContext = useSignal<CustomerBillingContext | null>(null);
  const showOutstanding = useSignal(false);
  const showCustPicker = useSignal(false);
  const showCustomerDetail = useSignal(false);
  const applyStoreCredit = useSignal(false);
  const selectedShippingAddress = useSignal<CustomerAddress | null>(null);
  const serviceMode = useSignal<"dine_in" | "takeaway" | "delivery">("dine_in");
  const processing = useSignal(false);
  const error = useSignal<string | null>(null);

  // Tax and Discount Signals
  const taxRates = useSignal<TaxRate[]>([]);
  const taxConfig = useSignal<TaxConfig | null>(null);
  const billDiscountPct = useSignal<number>(0);
  const billDiscountAmt = useSignal<number>(0);
  const billDiscountMode = useSignal<"pct" | "flat">("pct");

  // Batch Picker Signals
  const batchPickerOpen = useSignal(false);
  const batchPickerItem = useSignal<ShopItem | null>(null);
  const batchPickerList = useSignal<ItemBatch[]>([]);
  const batchPickerTargetLineIndex = useSignal<number | null>(null);

  // Pagination / Display limit for product catalog
  const displayLimit = useSignal(25);

  // Load products when panel first opens
  useTask$(({ track }) => {
    const isOpen = track(() => open.value);
    if (!isOpen) {
      // Reset on close
      bill.value = [];
      query.value = "";
      displayLimit.value = 25;
      payStep.value = false;
      payMode.value = "cash";
      customerName.value = "";
      pickedCustomer.value = null;
      creditContext.value = null;
      showOutstanding.value = false;
      showCustomerDetail.value = false;
      applyStoreCredit.value = false;
      selectedShippingAddress.value = null;
      serviceMode.value = "dine_in";
      error.value = null;
      batchPickerOpen.value = false;
      batchPickerItem.value = null;
      batchPickerList.value = [];
      batchPickerTargetLineIndex.value = null;
    }
  });

  // Sync prefilled lines and customer name
  useTask$(({ track }) => {
    const isOpen = track(() => open.value);
    const prefill = track(() => prefillLines?.value);
    const custPrefill = track(() => prefillCustomerName?.value);
    const items = track(() => allItems.value);

    if (isOpen) {
      if (custPrefill) {
        customerName.value = custPrefill;
      }
      if (prefill && prefill.length > 0) {
        const initialBill: BillLine[] = [];
        for (const pl of prefill) {
          let matched = items.find((i) => i.id === pl.itemId);
          if (!matched && pl.name) {
            matched = items.find((i) => i.name.toLowerCase() === pl.name.toLowerCase());
          }
          if (matched) {
            initialBill.push({
              item: matched,
              qty: pl.qty,
              discount_pct: matched.discount_pct || 0,
              extra_discount: matched.extra_discount || 0,
            });
          } else {
            initialBill.push({
              item: {
                id: pl.itemId || `temp-${Math.random()}`,
                name: pl.name,
                price: pl.price || 0,
                item_type: "physical",
                category_id: "cat_29",
                default_mrp: pl.price || 0,
                discount_pct: 0,
                extra_discount: 0,
              },
              qty: pl.qty,
              discount_pct: 0,
              extra_discount: 0,
            });
          }
        }
        bill.value = initialBill;
      }
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const isOpen = track(() => open.value);
    if (!isOpen || loaded.value) return;
    loading.value = true;
    try {
      const [items, variants, positions, rates, tConfig] = await Promise.all([
        invoke<ShopItem[]>("shop_list_items", {}),
        invoke<Array<{
          id: string;
          item_id: string;
          name: string;
          sku?: string;
          barcode?: string;
          price?: number;
          price_delta: number;
          media_url?: string;
          seo_og_image?: string;
          stock_qty?: number;
          discount_pct?: number;
          tax_rate_id?: string;
          is_taxable?: number;
          tax_inclusive?: number;
        }>>("shop_list_all_active_variants", {}).catch(() => []),
        invoke<Array<{ item_id: string; qty_on_hand: number }>>("shop_get_stock_position", {}).catch(() => []),
        invoke<TaxRate[]>("fin_list_tax_rates", {}).catch(() => []),
        invoke<TaxConfig | null>("fin_get_tax_config", {}).catch(() => null),
      ]);

      taxRates.value = Array.isArray(rates) ? rates : [];
      taxConfig.value = tConfig;

      const expandedItems: ShopItem[] = [];
      for (const item of items) {
        const itemVars = variants.filter((v) => v.item_id === item.id);
        if (item.has_variants === 1 && itemVars.length > 0) {
          for (const v of itemVars) {
            const vPrice = v.price !== undefined && v.price !== null && v.price !== 0
              ? v.price
              : ((v.price_delta || 0) !== 0 ? (item.price + v.price_delta) : item.price);
            expandedItems.push({
              ...item,
              id: v.id,
              name: `${item.name} — ${v.name}`,
              price: vPrice,
              sku: v.sku || item.sku,
              media_url: v.media_url || item.media_url,
              seo_og_image: v.seo_og_image || v.media_url || item.seo_og_image,
              discount_pct: v.discount_pct || item.discount_pct || 0,
              extra_discount: (v as any).extra_discount || item.extra_discount || 0,
              pack_size: (v as any).pack_size || item.pack_size,
              conversion_factor: (v as any).conversion_factor || item.conversion_factor,
              scheme_on: (v as any).scheme_on || item.scheme_on || 0,
              scheme_free: (v as any).scheme_free || item.scheme_free || 0,
              tax_rate_id: (v as any).tax_rate_id || item.tax_rate_id,
              is_taxable: (v as any).is_taxable ?? item.is_taxable,
              tax_inclusive: (v as any).tax_inclusive ?? item.tax_inclusive,
            });
          }
        } else {
          expandedItems.push(item);
        }
      }

      allItems.value = expandedItems;
      const map: Record<string, number> = {};
      for (const p of positions) {
        map[p.item_id] = (map[p.item_id] ?? 0) + p.qty_on_hand;
      }
      stockMap.value = map;
      loaded.value = true;
    } catch (e) {
      console.error("[NewBillModal] load failed:", e);
    } finally {
      loading.value = false;
    }
  });

  const filtered = useComputed$(() => {
    let list = allItems.value;
    if (filterCategoryId) {
      list = list.filter((i) =>
        i.category_id === filterCategoryId ||
        (filterCategoryId === "cat_6" &&
          (i.item_type === "physical" || !i.category_id || i.category_id === "cat_6") &&
          i.category_id !== "cat_28" &&
          i.category_id !== "cat_29")
      );
    }
    const q = query.value.toLowerCase().trim();
    if (!q) return list;
    return list.filter(i =>
      i.name.toLowerCase().includes(q) || (i.sku ?? "").toLowerCase().includes(q)
    );
  });

  // raw subtotal = sum of raw line prices before any discount
  const rawSubtotal = useComputed$(() =>
    bill.value.reduce((s, l) => s + l.item.price * l.qty, 0)
  );

  // item-level discounts
  const itemDiscounts = useComputed$(() =>
    bill.value.reduce((s, l) => {
      const discPct = (l.discount_pct || 0) + (l.extra_discount || 0);
      const disc = l.item.price * l.qty * (discPct / 100);
      return s + disc;
    }, 0)
  );

  // subtotal after item-level discounts
  const postItemSubtotal = useComputed$(() => Math.max(0, rawSubtotal.value - itemDiscounts.value));

  // order-level / checkout discount
  const billDiscount = useComputed$(() => {
    if (billDiscountMode.value === "flat") {
      return Math.min(postItemSubtotal.value, Math.max(0, billDiscountAmt.value || 0));
    }
    const pct = Math.min(100, Math.max(0, billDiscountPct.value || 0));
    return (postItemSubtotal.value * pct) / 100;
  });

  // total discount = item discounts + checkout discount
  const totalDiscount = useComputed$(() => itemDiscounts.value + billDiscount.value);

  // Total free bonus units from promotional schemes
  const totalFreeUnits = useComputed$(() =>
    bill.value.reduce((s, l) => s + (l.free_qty || 0), 0)
  );

  // Live real-time tax calculation
  const liveTaxDetails = useComputed$(() => {
    let taxSum = 0;
    let taxableSum = 0;
    let inclTaxSum = 0;
    let exclTaxSum = 0;
    const ratesList = taxRates.value;
    const cfg = taxConfig.value;

    for (const line of bill.value) {
      const lineDiscPct = (line.discount_pct || 0) + (line.extra_discount || 0);
      const lineGross = line.item.price * line.qty * (1 - lineDiscPct / 100);
      const lineDiscounted = postItemSubtotal.value > 0
        ? lineGross * (1 - billDiscount.value / postItemSubtotal.value)
        : lineGross;

      const { ratePct } = calcItemTaxRate(line.item, ratesList, cfg);
      const isInclusive = cfg?.tax_mode === "global"
        ? (cfg?.tax_inclusive === 1)
        : (line.item.tax_inclusive === 1);

      if (ratePct > 0) {
        if (isInclusive) {
          const taxable = lineDiscounted / (1 + ratePct / 100);
          const taxAmt = lineDiscounted - taxable;
          taxableSum += taxable;
          taxSum += taxAmt;
          inclTaxSum += taxAmt;
        } else {
          const taxAmt = (lineDiscounted * ratePct) / 100;
          taxableSum += lineDiscounted;
          taxSum += taxAmt;
          exclTaxSum += taxAmt;
        }
      } else {
        taxableSum += lineDiscounted;
      }
    }

    return {
      taxableAmt: Math.round(taxableSum * 100) / 100,
      totalTax: Math.round(taxSum * 100) / 100,
      inclusiveTax: Math.round(inclTaxSum * 100) / 100,
      exclusiveTax: Math.round(exclTaxSum * 100) / 100,
    };
  });

  const cartTaxModeStatus = useComputed$(() => {
    const cfg = taxConfig.value;
    if (cfg?.tax_mode === "global") {
      return cfg.tax_inclusive === 1 ? "inclusive" : "exclusive";
    }
    // In item mode:
    if (liveTaxDetails.value.inclusiveTax > 0 && liveTaxDetails.value.exclusiveTax === 0) {
      return "inclusive";
    }
    if (liveTaxDetails.value.exclusiveTax > 0 && liveTaxDetails.value.inclusiveTax === 0) {
      return "exclusive";
    }
    if (liveTaxDetails.value.inclusiveTax > 0 && liveTaxDetails.value.exclusiveTax > 0) {
      return "mixed";
    }
    // Fallback if no taxable lines yet
    return cfg?.tax_inclusive === 1 ? "inclusive" : "exclusive";
  });

  // grand total after all discounts + live tax
  const total = useComputed$(() => {
    return Math.max(0, Math.round((liveTaxDetails.value.taxableAmt + liveTaxDetails.value.totalTax) * 100) / 100);
  });

  // Store credit applied amount
  const appliedCreditAmt = useComputed$(() => {
    const bal = creditContext.value?.wallet_balance ?? creditContext.value?.store_credit ?? 0;
    if (!applyStoreCredit.value || !creditContext.value || bal <= 0) return 0;
    return Math.min(total.value, bal);
  });

  // Net payable amount after store credit deduction
  const payableTotal = useComputed$(() => Math.max(0, total.value - appliedCreditAmt.value));

  const selectBatchForBill = $((batch: ItemBatch) => {
    if (batchPickerTargetLineIndex.value !== null) {
      const idx = batchPickerTargetLineIndex.value;
      bill.value = bill.value.map((l, i) => i === idx ? { ...l, batch } : l);
    } else if (batchPickerItem.value) {
      const item = batchPickerItem.value;
      const existing = bill.value.findIndex(l => l.item.id === item.id && l.batch?.id === batch.id);
      if (existing >= 0) {
        bill.value = bill.value.map((l, i) => {
          if (i === existing) {
            const nextQty = l.qty + 1;
            return { ...l, qty: nextQty, free_qty: calcFreeQty(nextQty, l.item) };
          }
          return l;
        });
      } else {
        bill.value = [
          ...bill.value,
          {
            item,
            qty: 1,
            free_qty: calcFreeQty(1, item),
            discount_pct: item.discount_pct ?? 0,
            extra_discount: item.extra_discount ?? 0,
            batch,
          }
        ];
      }
    }
    batchPickerOpen.value = false;
    batchPickerItem.value = null;
    batchPickerTargetLineIndex.value = null;
  });

  const openBatchPickerForLine = $(async (lineIdx: number) => {
    const line = bill.value[lineIdx];
    if (!line) return;
    try {
      const batches = await invoke<ItemBatch[]>("shop_list_item_batches", { itemId: line.item.id }).catch(() => []);
      if (batches && batches.length > 0) {
        batchPickerItem.value = line.item;
        batchPickerList.value = batches;
        batchPickerTargetLineIndex.value = lineIdx;
        batchPickerOpen.value = true;
      }
    } catch (err) {
      console.warn("[NewBillModal] Failed to load batches for line:", err);
    }
  });

  const addItem = $(async (item: ShopItem) => {
    try {
      const batches = await invoke<ItemBatch[]>("shop_list_item_batches", { itemId: item.id }).catch(() => []);
      if (batches && batches.length > 1) {
        // Multiple active batches -> prompt user to pick
        batchPickerItem.value = item;
        batchPickerList.value = batches;
        batchPickerTargetLineIndex.value = null;
        batchPickerOpen.value = true;
        return;
      }
      const singleBatch = batches && batches.length === 1 ? batches[0] : null;
      const existing = bill.value.findIndex(l => l.item.id === item.id && (!singleBatch || l.batch?.id === singleBatch.id));
      if (existing >= 0) {
        bill.value = bill.value.map((l, i) => {
          if (i === existing) {
            const nextQty = l.qty + 1;
            return { ...l, qty: nextQty, free_qty: calcFreeQty(nextQty, l.item) };
          }
          return l;
        });
      } else {
        bill.value = [
          ...bill.value,
          {
            item,
            qty: 1,
            free_qty: calcFreeQty(1, item),
            discount_pct: item.discount_pct ?? 0,
            extra_discount: item.extra_discount ?? 0,
            batch: singleBatch,
          }
        ];
      }
    } catch {
      bill.value = [
        ...bill.value,
        {
          item,
          qty: 1,
          free_qty: calcFreeQty(1, item),
          discount_pct: item.discount_pct ?? 0,
          extra_discount: item.extra_discount ?? 0,
          batch: null,
        }
      ];
    }
  });

  const changeQty = $((idx: number, delta: number) => {
    const next = [...bill.value];
    const newQty = next[idx].qty + delta;
    if (newQty <= 0) {
      next.splice(idx, 1);
    } else {
      const freeQty = calcFreeQty(newQty, next[idx].item);
      next[idx] = { ...next[idx], qty: newQty, free_qty: freeQty };
    }
    bill.value = next;
  });

  const removeLine = $((idx: number) => {
    bill.value = bill.value.filter((_, i) => i !== idx);
  });

  // Pre-fill from editInvoice when opened in edit mode.
  // If lines[] is empty (stub from table row), fetch full detail lazily — modal opens instantly.
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const inv = track(() => editInvoice?.value);
    const isOpen = track(() => open.value);
    if (!inv || !isOpen) return;

    // Pre-fill customer immediately (already in stub)
    if (inv.customer_name) {
      customerName.value = inv.customer_name;
    }
    if ((inv as any).service_mode) {
      serviceMode.value = (inv as any).service_mode;
    }

    const parseLineDiscounts = (l: any) => {
      let d1 = l.discount_pct ?? 0;
      let d2 = 0;
      let pack: string | undefined = l.pack_size ?? undefined;
      if (l.line_meta) {
        try {
          const m = typeof l.line_meta === "string" ? JSON.parse(l.line_meta) : l.line_meta;
          d2 = Number(m.extra_discount ?? m.discount2 ?? m.dis2 ?? 0);
          if (m.discount_pct !== undefined) d1 = Number(m.discount_pct);
          else if (m.dis1 !== undefined) d1 = Number(m.dis1);
          else if (d2 > 0) d1 = Math.max(0, d1 - d2);
          if (!pack) pack = m.pack_size || m.pack || undefined;
        } catch { /* noop */ }
      }
      return { d1, d2, pack };
    };

    if (inv.lines.length > 0) {
      // Full detail already loaded (e.g. from detail slideout Edit button)
      bill.value = inv.lines.map(l => {
        const { d1, d2, pack } = parseLineDiscounts(l);
        return {
          item: {
            id: l.item_id,
            name: l.description ?? l.item_id,
            price: l.unit_price,
            item_type: "product",
            default_mrp: l.mrp ?? 0,
            discount_pct: d1,
            extra_discount: d2,
            pack_size: pack,
            conversion_factor: l.conversion_factor ?? undefined,
          },
          qty: l.qty,
          discount_pct: d1,
          extra_discount: d2,
        };
      });
    } else {
      // Stub — fetch lines in background while modal is already open
      loading.value = true;
      try {
        const detail = await invoke<import("~/components/shop/InvoiceDetailSlideOver").InvoiceDetail>(
          "shop_get_invoice", { invoiceId: inv.id }
        );
        if ((detail as any).service_mode) {
          serviceMode.value = (detail as any).service_mode;
        }
        bill.value = detail.lines.map(l => {
          const { d1, d2, pack } = parseLineDiscounts(l);
          return {
            item: {
              id: l.item_id,
              name: l.description ?? l.item_id,
              price: l.unit_price,
              item_type: "product",
              default_mrp: l.mrp ?? 0,
              discount_pct: d1,
              extra_discount: d2,
              pack_size: pack,
              conversion_factor: l.conversion_factor ?? undefined,
            },
            qty: l.qty,
            discount_pct: d1,
            extra_discount: d2,
          };
        });
        // Merge full detail back into editInvoice so isEditMode + status checks work
        if (editInvoice) editInvoice.value = detail;
      } catch (e) {
        console.error("[NewBillModal] lazy load lines failed:", e);
      } finally {
        loading.value = false;
      }
    }
  });

  const isEditMode = useComputed$(() => !!(editInvoice?.value));

  const handleConfirm = $(async () => {
    if (bill.value.length === 0) return;
    processing.value = true;
    error.value = null;
    try {
      if (isEditMode.value && editInvoice?.value) {
        const isDraftEdit = editInvoice.value.status === "draft";

        // Always update the invoice lines first
        const updated = await invoke<{ id: string; doc_number: string; grand_total: number; lines: unknown[] }>(
          "shop_update_invoice",
          {
            data: {
              invoice_id: editInvoice.value.id,
              lines: bill.value.map(l => ({
                item_id: l.item.id,
                item_name: l.item.name,
                qty: l.qty,
                unit_price: l.item.price,
                discount_pct: l.discount_pct,
                mrp: l.item.default_mrp ?? 0,
                hsn_sac_code: l.item.hsn_sac_code ?? null,
              })),
              channel: "pos",
              service_mode: serviceMode.value,
              customer_id: pickedCustomer.value?.id ?? null,
              notes: customerName.value.trim() || null,
            },
          }
        );

        // For draft edits: record payments to confirm the invoice
        if (isDraftEdit) {
          if (pickedCustomer.value && appliedCreditAmt.value > 0) {
            await invoke("shop_record_payment", {
              data: {
                invoice_id: updated.id,
                amount: appliedCreditAmt.value,
                payment_mode: "store_credit",
                reference: "STORE-CREDIT-REDEEM",
                notes: `Store credit applied by ${pickedCustomer.value.name}`,
              },
            });
          }
          const draftPayAmt = Math.max(0, updated.grand_total - appliedCreditAmt.value);
          if (draftPayAmt > 0.005) {
            await invoke("shop_record_payment", {
              data: {
                invoice_id: updated.id,
                amount: draftPayAmt,
                payment_mode: payMode.value,
              },
            });
          }
        }

        open.value = false;
        await onBilled$({
          invoiceId: updated.id,
          docNumber: updated.doc_number,
          total: updated.grand_total,
        });
      } else {
        // ── New invoice + record payment ────────────────────────────────
        const inv = await invoke<{
          id: string;
          doc_number: string;
          grand_total: number;
          lines: unknown[];
        }>(
          "shop_create_invoice",
          {
            data: {
              lines: bill.value.map(l => ({
                item_id: l.item.id,
                item_name: l.item.name,
                batch_id: l.batch?.id ?? null,
                qty: l.qty,
                free_qty: l.free_qty ?? 0,
                unit_price: l.item.price,
                discount_pct: l.discount_pct,
                extra_discount: l.extra_discount,
                scheme_on: l.item.scheme_on ?? 0,
                scheme_free: l.item.scheme_free ?? 0,
                mrp: l.batch?.mrp || l.item.default_mrp || 0,
                pack_size: l.batch?.pack_size || l.item.pack_size || null,
                conversion_factor: l.batch?.conversion_factor || l.item.conversion_factor || 1,
                hsn_sac_code: l.item.hsn_sac_code ?? null,
                line_meta: JSON.stringify({
                  shelf_id: l.batch?.shelf_location || (l.item as any).shelf_location || null,
                  shelf_location: l.batch?.shelf_location || (l.item as any).shelf_location || null,
                  pack: l.batch?.pack_size || l.item.pack_size || null,
                  batch_no: l.batch?.batch_no || null,
                  expiry_date: l.batch?.expiry_date ? new Date(l.batch.expiry_date).toLocaleDateString("en-IN", { month: "2-digit", year: "2-digit" }) : null,
                  mrp: l.batch?.mrp || l.item.default_mrp || 0,
                  extra_discount: l.extra_discount || 0,
                  discount2: l.extra_discount || 0,
                  dis2: l.extra_discount || 0,
                  discount_pct: l.discount_pct || 0,
                  dis1: l.discount_pct || 0,
                }),
              })),
              channel: "pos",
              service_mode: serviceMode.value,
              customer_id: pickedCustomer.value?.id ?? null,
              bill_discount_pct: billDiscountMode.value === "pct" && billDiscountPct.value > 0 ? billDiscountPct.value : undefined,
              bill_discount_amt: billDiscount.value > 0 ? billDiscount.value : undefined,
              notes: pickedCustomer.value
                ? `${pickedCustomer.value.name}${selectedShippingAddress.value ? ` | Ship to: ${selectedShippingAddress.value.address1}, ${selectedShippingAddress.value.city}` : ""}`
                : customerName.value.trim() || undefined,
            },
          }
        );

        // Record split payment: Store Credit redemption
        if (pickedCustomer.value && appliedCreditAmt.value > 0) {
          await invoke("shop_record_payment", {
            data: {
              invoice_id: inv.id,
              amount: appliedCreditAmt.value,
              payment_mode: "store_credit",
              reference: "STORE-CREDIT-REDEEM",
              notes: `Store credit applied by ${pickedCustomer.value.name}`,
            },
          });
        }

        // Record payment for net payable balance
        const payAmount = Math.max(0, inv.grand_total - appliedCreditAmt.value);
        if (payAmount > 0.005) {
          await invoke("shop_record_payment", {
            data: {
              invoice_id: inv.id,
              amount: payAmount,
              payment_mode: payMode.value,
            },
          });
        }

        open.value = false;
        await onBilled$({
          invoiceId: inv.id,
          docNumber: inv.doc_number,
          total: inv.grand_total,
        });
      }
    } catch (e) {
      error.value = String(e);
    } finally {
      processing.value = false;
    }
  });

  const handleSaveDraft = $(async () => {
    if (bill.value.length === 0) return;
    processing.value = true;
    error.value = null;
    try {
      const inv = await invoke<{ id: string; doc_number: string; grand_total: number; lines: unknown[] }>(
        "shop_create_invoice",
        {
          data: {
            lines: bill.value.map(l => ({
              item_id: l.item.id,
              item_name: l.item.name,
              batch_id: l.batch?.id ?? null,
              qty: l.qty,
              unit_price: l.item.price,
              discount_pct: l.discount_pct,
              extra_discount: l.extra_discount,
              mrp: l.batch?.mrp || l.item.default_mrp || 0,
              pack_size: l.batch?.pack_size || l.item.pack_size || null,
              conversion_factor: l.batch?.conversion_factor || l.item.conversion_factor || 1,
              hsn_sac_code: l.item.hsn_sac_code ?? null,
              line_meta: JSON.stringify({
                shelf_id: l.batch?.shelf_location || (l.item as any).shelf_location || null,
                shelf_location: l.batch?.shelf_location || (l.item as any).shelf_location || null,
                pack: l.batch?.pack_size || l.item.pack_size || null,
                batch_no: l.batch?.batch_no || null,
                expiry_date: l.batch?.expiry_date ? new Date(l.batch.expiry_date).toLocaleDateString("en-IN", { month: "2-digit", year: "2-digit" }) : null,
                mrp: l.batch?.mrp || l.item.default_mrp || 0,
                extra_discount: l.extra_discount || 0,
                discount2: l.extra_discount || 0,
                dis2: l.extra_discount || 0,
                discount_pct: l.discount_pct || 0,
                dis1: l.discount_pct || 0,
              }),
            })),
            channel: "pos",
            service_mode: serviceMode.value,
            customer_id: pickedCustomer.value?.id ?? null,
            notes: customerName.value.trim() || undefined,
            status: "draft",
          },
        }
      );
      open.value = false;
      await onBilled$({
        invoiceId: inv.id,
        docNumber: inv.doc_number,
        total: inv.grand_total,
      });
    } catch (e) {
      error.value = String(e);
    } finally {
      processing.value = false;
    }
  });

  const fmt = (n: number) => fmtMoney(n);

  return (
    <>
      <SlideOver
        open={open}
        title={
          payStep.value
            ? "Take Payment"
            : isEditMode.value
              ? (editInvoice?.value?.status === "draft" ? "Edit Draft" : "Edit Invoice")
              : "New Bill"
        }
        subtitle={
          payStep.value
            ? `Total: ${fmt(total.value)}`
            : isEditMode.value
              ? `${editInvoice?.value?.doc_number ?? ""} — tap items to adjust`
              : "Tap a product to add it to the bill."
        }
        width="85vw"
        onClose$={$(() => {
          // Block accidental close if bill has items — user must click ✕
          if (bill.value.length > 0 && !payStep.value) return;
          open.value = false;
        })}
      >
        {/* ── Error banner ──────────────────────────────────────────────── */}
        {error.value && (
          <div
            style={{
              marginBottom: "1rem",
              padding: "0.75rem 1rem",
              background: "rgba(239,68,68,0.08)",
              border: "1px solid rgba(239,68,68,0.25)",
              borderRadius: "0.375rem",
              color: "var(--error)",
              fontSize: "0.8125rem",
            }}
          >
            {error.value}
          </div>
        )}

        {/* ══════════════════════ STEP 1 — PRODUCT PICKER ═════════════════ */}
        {!payStep.value && (
          <div class={["bill-step1-layout", bill.value.length >= 6 ? "cart-many-items" : bill.value.length > 0 ? "cart-some-items" : "cart-empty"].join(" ")}>

            {/* Left — product grid */}
            <div class="bill-left-panel">

              {/* Search */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  background: "var(--field-fill)",
                  border: "1px solid var(--border)",
                  borderRadius: "0.375rem",
                  padding: "0 0.75rem",
                  height: "2.25rem",
                  flexShrink: 0,
                }}
              >
                <LuSearch style="width:0.875rem;height:0.875rem;color:var(--text-secondary);flex-shrink:0;" />
                <input
                  type="text"
                  placeholder="Search or scan barcode…"
                  value={query.value}
                  onInput$={(e) => { query.value = (e.target as HTMLInputElement).value; }}
                  onKeyDown$={$(async (e: KeyboardEvent) => {
                    if (e.key !== "Enter") return;
                    const bc = query.value.trim();
                    if (!bc) return;
                    try {
                      const found = await invoke<{ id: string; name: string; price: number; sku?: string } | null>(
                        "shop_find_item_by_barcode", { barcode: bc }
                      );
                      if (found) {
                        addItem(found as unknown as ShopItem);
                        query.value = "";
                      }
                    } catch (err) {
                      console.warn("[NewBillModal] barcode lookup failed:", err);
                    }
                  })}
                  style={{
                    flex: 1,
                    background: "transparent",
                    border: "none",
                    outline: "none",
                    color: "var(--text-primary)",
                    fontSize: "0.875rem",
                  }}
                />
              </div>

              {/* Grid */}
              {loading.value ? (
                <div style={{ fontSize: "0.875rem", color: "var(--text-secondary)" }}>Loading…</div>
              ) : filtered.value.length === 0 ? (
                <div
                  style={{
                    fontSize: "0.875rem",
                    color: "var(--text-secondary)",
                    padding: "2rem 0",
                    textAlign: "center",
                  }}
                >
                  {query.value ? "No products match your search." : "No products — add some in Products first."}
                </div>
              ) : (
                <div class="bill-item-grid">
                  {filtered.value.slice(0, displayLimit.value).map(item => (
                    <div
                      key={item.id}
                      onClick$={$(() => addItem(item))}
                      class="bill-item-card"
                    >
                      {/* Low stock badge */}
                      {(() => {
                        const qty = stockMap.value[item.id];
                        if (qty === undefined) return null;
                        if (qty <= 0) return (
                          <span style={{ position: "absolute", top: "0.35rem", right: "0.35rem", background: "rgba(239,68,68,0.9)", color: "#fff", fontSize: "0.6rem", fontWeight: "700", borderRadius: "0.2rem", padding: "0.1rem 0.35rem", zIndex: 2 }}>OUT</span>
                        );
                        if (qty <= 5) return (
                          <span style={{ position: "absolute", top: "0.35rem", right: "0.35rem", background: "rgba(245,158,11,0.9)", color: "#fff", fontSize: "0.6rem", fontWeight: "700", borderRadius: "0.2rem", padding: "0.1rem 0.35rem", zIndex: 2 }}>{qty} left</span>
                        );
                        return null;
                      })()}
                      {/* Product Thumbnail (Edge to edge, zero padding) */}
                      {(item.seo_og_image || item.media_url) && (
                        <div class="bill-item-thumb">
                          <img
                            src={item.seo_og_image || item.media_url}
                            alt={item.name}
                            width="120"
                            height="72"
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                            onError$={(e) => {
                              (e.target as HTMLElement).style.display = "none";
                            }}
                          />
                        </div>
                      )}
                      {/* Text Container with Padding */}
                      <div class="bill-item-info">
                        <div
                          class="bill-item-title"
                          title={item.name}
                        >
                          {item.name}
                        </div>

                        {/* Pricing & Discounts Display */}
                        <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: "0.15rem" }}>
                          <div style={{ display: "flex", alignItems: "baseline", gap: "0.35rem", flexWrap: "wrap" }}>
                            <span class="bill-item-price-val">
                              {fmt(item.price)}
                            </span>
                            {item.default_mrp > item.price && (
                              <span style={{ fontSize: "0.725rem", color: "var(--text-secondary)", textDecoration: "line-through" }}>
                                MRP {fmt(item.default_mrp)}
                              </span>
                            )}
                          </div>

                          {/* Discount badges below price: discount_pct and extra_discount */}
                          {((item.discount_pct || 0) > 0 || (item.extra_discount || 0) > 0) && (
                            <div style={{ display: "flex", gap: "0.2rem", flexWrap: "wrap", alignItems: "center" }}>
                              {(item.discount_pct || 0) > 0 && (
                                <span style={{ fontSize: "0.625rem", fontWeight: "600", padding: "0.08rem 0.3rem", background: "rgba(16,185,129,0.12)", color: "#10b981", border: "1px solid rgba(16,185,129,0.25)", borderRadius: "0.25rem" }}>
                                  Dis: {item.discount_pct}%
                                </span>
                              )}
                              {(item.extra_discount || 0) > 0 && (
                                <span style={{ fontSize: "0.625rem", fontWeight: "600", padding: "0.08rem 0.3rem", background: "rgba(168,85,247,0.12)", color: "#a855f7", border: "1px solid rgba(168,85,247,0.25)", borderRadius: "0.25rem" }}>
                                  +{item.extra_discount}% Extra
                                </span>
                              )}
                            </div>
                          )}

                          {/* Trade Scheme badge */}
                          {(item.scheme_on || 0) > 0 && (item.scheme_free || 0) > 0 && (
                            <div style={{ display: "flex", gap: "0.2rem", flexWrap: "wrap", alignItems: "center" }}>
                              <span style={{ fontSize: "0.625rem", fontWeight: "700", padding: "0.08rem 0.3rem", background: "rgba(139,92,246,0.14)", color: "#8b5cf6", border: "1px solid rgba(139,92,246,0.3)", borderRadius: "0.25rem" }}>
                                Scheme: {item.scheme_on}+{item.scheme_free} Free
                              </span>
                            </div>
                          )}

                          {item.pack_size && (
                            <div style={{ fontSize: "0.625rem", color: "var(--text-secondary)" }}>
                              Pack: {item.pack_size}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* Show more button when catalog has more than 25 items */}
                  {filtered.value.length > displayLimit.value && (
                    <div class="bill-show-more-wrap">
                      <button
                        type="button"
                        onClick$={() => { displayLimit.value += 25; }}
                        style={{
                          padding: "0.45rem 1.25rem",
                          background: "var(--surface-3)",
                          border: "1px solid var(--border)",
                          borderRadius: "0.375rem",
                          color: "var(--text-primary)",
                          fontSize: "0.8125rem",
                          fontWeight: "600",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "0.375rem",
                          transition: "all 150ms ease",
                        }}
                      >
                        <span>Show more ({filtered.value.length - displayLimit.value} remaining)</span>
                        <LuChevronDown style="width:0.875rem;height:0.875rem;" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right — bill panel */}
            <div class="bill-right-panel">
              {/* Customer Area at top of bill panel */}
              {pickedCustomer.value ? (
                <div
                  onClick$={() => { showCustomerDetail.value = true; }}
                  style={{
                    padding: "0.625rem 0.875rem",
                    borderBottom: "1px solid var(--border)",
                    cursor: "pointer",
                    flexShrink: 0,
                    transition: "background 150ms ease",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
                    <div style={{ fontWeight: "600", fontSize: "0.875rem", color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {pickedCustomer.value.name}
                    </div>
                    <LuChevronRight style={{ width: "1rem", height: "1rem", color: "var(--text-secondary)", flexShrink: 0 }} />
                  </div>
                  {pickedCustomer.value.email && (
                    <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.1rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {pickedCustomer.value.email}
                    </div>
                  )}

                  {/* Store credit row if customer has credit */}
                  {creditContext.value && (creditContext.value.wallet_balance ?? creditContext.value.store_credit ?? 0) > 0 && (
                    <div
                      style={{
                        marginTop: "0.35rem",
                        padding: "0.3rem 0.5rem",
                        background: "var(--field-fill)",
                        border: "1px solid var(--border)",
                        borderRadius: "0.25rem",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        fontSize: "0.72rem",
                      }}
                      onClick$={(e) => e.stopPropagation()}
                    >
                      <div>
                        <span style={{ color: "var(--text-secondary)" }}>Wallet (Store credit): </span>
                        <span style={{ fontWeight: "600", color: "#10b981" }}>{fmt(creditContext.value.wallet_balance ?? creditContext.value.store_credit ?? 0)}</span>
                        <span style={{ color: "var(--text-secondary)", marginLeft: "0.2rem" }}>available</span>
                      </div>
                      <button
                        type="button"
                        onClick$={() => { applyStoreCredit.value = !applyStoreCredit.value; }}
                        style={{
                          background: applyStoreCredit.value ? "#10b981" : "transparent",
                          color: applyStoreCredit.value ? "#ffffff" : "var(--accent)",
                          border: applyStoreCredit.value ? "none" : "1px solid var(--accent)",
                          borderRadius: "0.25rem",
                          padding: "0.1rem 0.45rem",
                          fontSize: "0.68rem",
                          fontWeight: "600",
                          cursor: "pointer",
                        }}
                      >
                        {applyStoreCredit.value ? "Applied ✓" : "Apply"}
                      </button>
                    </div>
                  )}

                  {/* Shipping address info */}
                  <div style={{ marginTop: "0.3rem", fontSize: "0.72rem", color: selectedShippingAddress.value ? "var(--text-secondary)" : "var(--accent)" }}>
                    {selectedShippingAddress.value
                      ? `Ship to: ${selectedShippingAddress.value.city || selectedShippingAddress.value.address1}`
                      : "Add shipping address"}
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    padding: "0.5rem 0.75rem",
                    borderBottom: "1px solid var(--border)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexShrink: 0,
                  }}
                >
                  <div style={{ fontSize: "0.8125rem", fontWeight: "600", color: "var(--text-primary)" }}>
                    Cart {bill.value.length > 0 && `(${bill.value.length})`}
                  </div>
                  <button
                    type="button"
                    onClick$={() => { showCustPicker.value = true; }}
                    style={{
                      padding: "0.25rem 0.6rem",
                      background: "var(--surface-2)",
                      border: "1px solid var(--border)",
                      borderRadius: "0.375rem",
                      color: "var(--text-primary)",
                      fontSize: "0.75rem",
                      fontWeight: "600",
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.25rem",
                    }}
                  >
                    <LuPlus style={{ width: "0.75rem", height: "0.75rem" }} />
                    Add customer
                  </button>
                </div>
              )}

              {/* Service Mode Switcher: Dine-in / Takeaway / Delivery (Restaurant routes only) */}
              {isRestaurant && (
                <div
                  style={{
                    padding: "0.4rem 0.75rem",
                    borderBottom: "1px solid var(--border)",
                    background: "var(--surface-1)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "0.5rem",
                    flexShrink: 0,
                  }}
                >
                  <div style={{ fontSize: "0.72rem", fontWeight: "600", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                    Service Mode
                  </div>
                  <div
                    style={{
                      display: "inline-flex",
                      background: "var(--surface-3)",
                      borderRadius: "0.375rem",
                      padding: "0.15rem",
                      gap: "0.15rem",
                      border: "1px solid var(--border)",
                    }}
                  >
                    {(
                      [
                        { mode: "dine_in", label: "Dine-in" },
                        { mode: "takeaway", label: "Takeaway" },
                        { mode: "delivery", label: "Delivery" },
                      ] as const
                    ).map((opt) => {
                      const active = serviceMode.value === opt.mode;
                      return (
                        <button
                          key={opt.mode}
                          type="button"
                          disabled={payStep.value || processing.value}
                          onClick$={() => {
                            serviceMode.value = opt.mode;
                          }}
                          style={{
                            padding: "0.2rem 0.55rem",
                            fontSize: "0.72rem",
                            fontWeight: active ? "600" : "500",
                            borderRadius: "0.25rem",
                            border: "none",
                            cursor: payStep.value || processing.value ? "not-allowed" : "pointer",
                            background: active ? "var(--surface-1)" : "transparent",
                            color: active ? "var(--text-primary)" : "var(--text-secondary)",
                            boxShadow: active ? "0 1px 2px rgba(0,0,0,0.08)" : "none",
                            transition: "all 120ms ease",
                          }}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div class="bill-cart-scroll-area">
                {bill.value.length === 0 ? (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      height: "100%",
                      fontSize: "0.8125rem",
                      color: "var(--text-secondary)",
                      padding: "1rem",
                      textAlign: "center",
                      gap: "0.5rem",
                      flexDirection: "column",
                    }}
                  >
                    {isEditMode.value && loading.value ? (
                      <>
                        <LuLoader style="width:1.25rem;height:1.25rem;animation:spin 1s linear infinite;" stroke-width="1" />
                        Loading items…
                      </>
                    ) : (
                      "Tap a product to add"
                    )}
                  </div>
                ) : (
                  bill.value.map((line, idx) => (
                    <div
                      key={`${line.item.id}-${line.batch?.id || "nobatch"}-${idx}`}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "0.25rem",
                        padding: "0.45rem 0.75rem",
                        borderBottom: "1px solid var(--border)",
                        flexShrink: 0,
                      }}
                    >
                      {/* Top row: Name on left, Qty +|- and Price and Delete on right */}
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
                        <div
                          style={{
                            flex: 1,
                            fontSize: "0.8125rem",
                            fontWeight: "500",
                            color: "var(--text-primary)",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            minWidth: 0,
                          }}
                          title={line.item.name}
                        >
                          {line.item.name}
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: "0.35rem", flexShrink: 0 }}>
                          {/* Qty controls */}
                          <div style={{ display: "flex", alignItems: "center", gap: "0.2rem" }}>
                            <button
                              type="button"
                              onClick$={$(() => changeQty(idx, -1))}
                              style={{
                                width: "1.375rem", height: "1.375rem",
                                borderRadius: "50%",
                                border: "1px solid var(--border)",
                                background: "var(--surface-3)",
                                color: "var(--text-primary)",
                                cursor: "pointer",
                                display: "flex", alignItems: "center", justifyContent: "center",
                              }}
                            >
                              <LuMinus style="width:0.55rem;height:0.55rem;" />
                            </button>
                            <span
                              style={{
                                minWidth: "1.25rem",
                                textAlign: "center",
                                fontSize: "0.8125rem",
                                fontWeight: "600",
                                color: "var(--text-primary)",
                              }}
                            >
                              {line.qty}
                            </span>
                            <button
                              type="button"
                              onClick$={$(() => changeQty(idx, 1))}
                              style={{
                                width: "1.375rem", height: "1.375rem",
                                borderRadius: "50%",
                                border: "1px solid var(--border)",
                                background: "var(--surface-3)",
                                color: "var(--text-primary)",
                                cursor: "pointer",
                                display: "flex", alignItems: "center", justifyContent: "center",
                              }}
                            >
                              <LuPlus style="width:0.55rem;height:0.55rem;" />
                            </button>
                          </div>

                          {/* Line total Amount (1rem, single straight line with +/- and trash icon) */}
                          {(() => {
                            const lineSubtotal = line.item.price * line.qty;
                            const lineDiscPct = (line.discount_pct || 0) + (line.extra_discount || 0);
                            const lineDiscount = lineSubtotal * (lineDiscPct / 100);
                            return (
                              <div
                                style={{
                                  fontSize: "0.825rem",
                                  fontWeight: "600",
                                  color: "var(--text-primary)",
                                  minWidth: "3.5rem",
                                  textAlign: "right",
                                  fontVariantNumeric: "tabular-nums",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {fmt(lineSubtotal - lineDiscount)}
                              </div>
                            );
                          })()}

                          <button
                            type="button"
                            onClick$={$(() => removeLine(idx))}
                            style={{
                              background: "transparent",
                              border: "none",
                              color: "var(--text-secondary)",
                              cursor: "pointer",
                              padding: "0.1rem",
                              display: "flex",
                              alignItems: "center",
                              opacity: 0.7,
                            }}
                          >
                            <LuTrash2 style="width:0.8125rem;height:0.8125rem;" />
                          </button>
                        </div>
                      </div>

                      {/* Bottom row: Full-width horizontal badges row + struck-through text on right end */}
                      {(() => {
                        const lineSubtotal = line.item.price * line.qty;
                        const lineDiscPct = (line.discount_pct || 0) + (line.extra_discount || 0);
                        const lineDiscount = lineSubtotal * (lineDiscPct / 100);
                        return (
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "0.35rem",
                              width: "100%",
                              marginTop: "0.2rem",
                            }}
                          >
                            {/* Badges container */}
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "0.35rem",
                                flexWrap: "wrap",
                                flex: 1,
                                minWidth: 0,
                              }}
                            >
                              {line.batch ? (
                                <button
                                  type="button"
                                  onClick$={() => openBatchPickerForLine(idx)}
                                  title="Click to switch batch"
                                  style={{
                                    background: "rgba(59,130,246,0.12)",
                                    border: "1px solid rgba(59,130,246,0.25)",
                                    borderRadius: "0.25rem",
                                    color: "#3b82f6",
                                    fontSize: "0.6875rem",
                                    fontWeight: "600",
                                    padding: "0.08rem 0.35rem",
                                    cursor: "pointer",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "0.2rem",
                                    whiteSpace: "nowrap",
                                    lineHeight: "1.2",
                                    flexShrink: 0,
                                  }}
                                >
                                  Batch: {line.batch.batch_no}
                                  {line.batch.expiry_date && (
                                    <span style={{ opacity: 0.85 }}>
                                      ({new Date(line.batch.expiry_date * 1000).toLocaleDateString("en-IN", { month: "2-digit", year: "2-digit" })})
                                    </span>
                                  )}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick$={() => openBatchPickerForLine(idx)}
                                  style={{
                                    background: "transparent",
                                    border: "1px dashed var(--border)",
                                    borderRadius: "0.25rem",
                                    color: "var(--text-secondary)",
                                    fontSize: "0.6875rem",
                                    padding: "0.08rem 0.35rem",
                                    cursor: "pointer",
                                    whiteSpace: "nowrap",
                                    lineHeight: "1.2",
                                    flexShrink: 0,
                                  }}
                                >
                                  + Batch
                                </button>
                              )}
                              {((line.discount_pct || 0) > 0 || (line.extra_discount || 0) > 0) && (
                                <span style={{ fontSize: "0.6875rem", color: "#10b981", fontWeight: "600", background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.25)", borderRadius: "0.25rem", padding: "0.08rem 0.35rem", whiteSpace: "nowrap", lineHeight: "1.2", flexShrink: 0 }}>
                                  Dis: {line.discount_pct}%{line.extra_discount > 0 ? ` + ${line.extra_discount}%` : ""}
                                </span>
                              )}
                              {/* Tax Slab Badge */}
                              {(() => {
                                const tInfo = calcItemTaxRate(line.item, taxRates.value, taxConfig.value);
                                const isInclusive = taxConfig.value?.tax_mode === "global"
                                  ? (taxConfig.value?.tax_inclusive === 1)
                                  : (line.item.tax_inclusive === 1);
                                const badgeText = !tInfo.isExempt && isInclusive ? `${tInfo.label} (Incl)` : tInfo.label;
                                return (
                                  <span
                                    style={{
                                      fontSize: "0.6875rem",
                                      color: tInfo.isExempt ? "var(--text-secondary)" : "#0284c7",
                                      fontWeight: "600",
                                      background: tInfo.isExempt ? "var(--surface-3)" : "rgba(2,132,199,0.1)",
                                      border: `1px solid ${tInfo.isExempt ? "var(--border)" : "rgba(2,132,199,0.25)"}`,
                                      borderRadius: "0.25rem",
                                      padding: "0.08rem 0.35rem",
                                      whiteSpace: "nowrap",
                                      lineHeight: "1.2",
                                      flexShrink: 0,
                                    }}
                                    title={`Tax: ${tInfo.label}${isInclusive ? " (Tax Included in Price)" : " (Tax Added on Top)"}`}
                                  >
                                    {badgeText}
                                  </span>
                                );
                              })()}
                              {line.free_qty && line.free_qty > 0 ? (
                                <span style={{ fontSize: "0.6875rem", color: "#8b5cf6", fontWeight: "700", background: "rgba(139,92,246,0.12)", border: "1px solid rgba(139,92,246,0.25)", borderRadius: "0.25rem", padding: "0.08rem 0.35rem", whiteSpace: "nowrap", lineHeight: "1.2", flexShrink: 0 }}>
                                  +{line.free_qty} FREE
                                </span>
                              ) : null}
                            </div>

                            {/* Struck-through original price (0.725rem) on the right end below Amount */}
                            {lineDiscount > 0 && (
                              <span
                                style={{
                                  marginLeft: "auto",
                                  fontSize: "0.725rem",
                                  color: "var(--text-secondary)",
                                  textDecoration: "line-through",
                                  fontWeight: "500",
                                  fontVariantNumeric: "tabular-nums",
                                  paddingRight: "1.35rem",
                                  flexShrink: 0,
                                }}
                              >
                                {fmt(lineSubtotal)}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  ))
                )}
              </div>

              {/* Tax Mode & Inclusive Strip — outside & above total/subtotal box */}
              {taxConfig.value && taxConfig.value.regime !== "None" && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "0.35rem 0.875rem",
                    background: "var(--surface-1)",
                    borderTop: "1px solid var(--border)",
                    flexShrink: 0,
                  }}
                >
                  <span style={{ fontSize: "0.72rem", color: "var(--text-secondary)", fontWeight: "500" }}>
                    Tax Mode
                  </span>
                  <span
                    style={{
                      fontSize: "0.6875rem",
                      fontWeight: "600",
                      padding: "0.1rem 0.45rem",
                      borderRadius: "1rem",
                      background: taxConfig.value.tax_mode === "global" ? "rgba(99,102,241,0.12)" : "var(--surface-3)",
                      color: taxConfig.value.tax_mode === "global" ? "var(--accent)" : "var(--text-primary)",
                      border: `1px solid ${taxConfig.value.tax_mode === "global" ? "rgba(99,102,241,0.25)" : "var(--border)"}`,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.25rem",
                    }}
                    title={`Tax Mode: ${taxConfig.value.tax_mode === "global" ? "Global Flat Rate" : "Item-Level Slabs"} · ${cartTaxModeStatus.value === "inclusive" ? "Tax Inclusive (Prices include tax)" : cartTaxModeStatus.value === "exclusive" ? "Tax Exclusive (Tax added on top)" : "Mixed Pricing"}`}
                  >
                    {taxConfig.value.tax_mode === "global" ? (
                      <span>🌐 Global {taxConfig.value.global_tax_rate ? `${taxConfig.value.global_tax_rate}%` : ""}</span>
                    ) : (
                      <span>📦 Item Slabs</span>
                    )}
                    {cartTaxModeStatus.value === "inclusive" ? (
                      <span style={{ color: "#10b981", fontWeight: "700", display: "inline-flex", alignItems: "center", gap: "0.15rem" }}>
                        <span>·</span> Tax Inclusive
                      </span>
                    ) : cartTaxModeStatus.value === "mixed" ? (
                      <span style={{ color: "#f59e0b", fontWeight: "700", display: "inline-flex", alignItems: "center", gap: "0.15rem" }}>
                        <span>·</span> Mixed
                      </span>
                    ) : (
                      <span style={{ opacity: 0.75, fontSize: "0.625rem" }}>
                        <span>·</span> Excl
                      </span>
                    )}
                  </span>
                </div>
              )}

              {/* Bill step footer */}
              <div
                style={{
                  padding: "0.75rem 1rem",
                  borderTop: "1px solid var(--border)",
                  flexShrink: 0,
                  background: "var(--surface-2)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.3rem" }}>
                  <span style={{ fontSize: "0.8125rem", fontWeight: "600", color: "var(--text-primary)" }}>Total</span>
                  <span style={{ fontSize: "0.9375rem", fontWeight: "600", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                    {fmt(rawSubtotal.value)}
                  </span>
                </div>
                {totalDiscount.value > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.3rem" }}>
                    <span style={{ fontSize: "0.8125rem", color: "#10b981" }}>Total Discount</span>
                    <span style={{ fontSize: "0.9375rem", color: "#10b981", fontVariantNumeric: "tabular-nums" }}>
                      −{fmt(totalDiscount.value)}
                    </span>
                  </div>
                )}
                {totalDiscount.value > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.3rem" }}>
                    <span style={{ fontSize: "0.8125rem", fontWeight: "600", color: "var(--text-secondary)" }}>Total After Discount</span>
                    <span style={{ fontSize: "0.9375rem", fontWeight: "600", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                      {fmt(Math.max(0, rawSubtotal.value - totalDiscount.value))}
                    </span>
                  </div>
                )}
                {liveTaxDetails.value.totalTax > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.3rem" }}>
                    <span style={{ fontSize: "0.8125rem", color: "#0284c7", display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                      <span>Tax ({taxConfig.value?.tax_mode === "global" ? `Global ${taxConfig.value?.global_tax_rate ? `${taxConfig.value.global_tax_rate}%` : ""}` : (taxConfig.value?.regime || "GST")})</span>
                      {cartTaxModeStatus.value === "inclusive" && (
                        <span style={{ fontSize: "0.675rem", fontWeight: "700", color: "#10b981", background: "rgba(16,185,129,0.12)", border: "1px solid rgba(16,185,129,0.25)", borderRadius: "0.25rem", padding: "0.05rem 0.35rem" }}>
                          Tax Inclusive
                        </span>
                      )}
                    </span>
                    <span style={{ fontSize: "0.9375rem", color: "#0284c7", fontVariantNumeric: "tabular-nums", fontWeight: "600" }}>
                      {cartTaxModeStatus.value === "inclusive" ? `(Incl) ${fmt(liveTaxDetails.value.totalTax)}` : `+${fmt(liveTaxDetails.value.totalTax)}`}
                    </span>
                  </div>
                )}
                {appliedCreditAmt.value > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.3rem" }}>
                    <span style={{ fontSize: "0.8125rem", color: "#10b981" }}>Store Credit</span>
                    <span style={{ fontSize: "0.9375rem", color: "#10b981", fontVariantNumeric: "tabular-nums" }}>
                      −{fmt(appliedCreditAmt.value)}
                    </span>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid var(--border)", paddingTop: "0.4rem", marginBottom: "0.625rem" }}>
                  <span style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>Grand Total / Net</span>
                  <span style={{ fontSize: "1.25rem", fontWeight: "700", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                    {fmt(payableTotal.value)}
                  </span>
                </div>
                {
                  /* Non-draft edit: Update Invoice directly (no payment step) */
                  isEditMode.value && editInvoice?.value?.status !== "draft" ? (
                    <button
                      type="button"
                      disabled={bill.value.length === 0 || processing.value}
                      onClick$={handleConfirm}
                      style={{
                        width: "100%",
                        height: "2.625rem",
                        background: bill.value.length === 0 ? "var(--muted)" : "var(--button-primary-bg)",
                        color: bill.value.length === 0 ? "var(--text-secondary)" : "var(--button-primary-text)",
                        border: "none",
                        borderRadius: "0.375rem",
                        fontSize: "0.9375rem",
                        fontWeight: "600",
                        cursor: bill.value.length === 0 ? "not-allowed" : "pointer",
                        transition: "background 150ms ease",
                      }}
                    >
                      {processing.value ? "Saving…" : "Update Invoice"}
                    </button>
                  ) : (
                    /* New bill OR draft edit: Charge button → goes to payment step */
                    <button
                      type="button"
                      disabled={bill.value.length === 0}
                      onClick$={$(() => { payStep.value = true; })}
                      style={{
                        width: "100%",
                        height: "2.625rem",
                        background: bill.value.length === 0 ? "var(--muted)" : "var(--button-primary-bg)",
                        color: bill.value.length === 0 ? "var(--text-secondary)" : "var(--button-primary-text)",
                        border: "none",
                        borderRadius: "0.375rem",
                        fontSize: "0.9375rem",
                        fontWeight: "600",
                        cursor: bill.value.length === 0 ? "not-allowed" : "pointer",
                        transition: "background 150ms ease",
                      }}
                    >
                      Charge {bill.value.length > 0 ? fmt(payableTotal.value) : ""}
                    </button>
                  )
                }
              </div>
            </div>
          </div>
        )}

        {/* ══════════════════════ STEP 2 — PAYMENT ════════════════════════ */}
        {payStep.value && (
          <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>

            {/* Back to bill */}
            <button
              type="button"
              onClick$={$(() => { payStep.value = false; })}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.35rem",
                background: "transparent",
                border: "none",
                color: "var(--text-secondary)",
                fontSize: "0.8125rem",
                cursor: "pointer",
                padding: 0,
                fontWeight: "500",
              }}
            >
              <LuChevronLeft style="width:1rem;height:1rem;" />
              Back to bill
            </button>

            {/* Customer section */}
            <div>
              <SectionTitle>Customer</SectionTitle>
              {pickedCustomer.value ? (
                /* Picked from contacts — show card with open drawer & clear */
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <div
                      onClick$={() => { showCustomerDetail.value = true; }}
                      style={{
                        flex: 1,
                        padding: "0.5rem 0.75rem",
                        background: "var(--field-fill)",
                        border: "1px solid var(--border)",
                        borderRadius: "0.375rem",
                        fontSize: "0.875rem",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: "600", color: "var(--text-primary)" }}>{pickedCustomer.value.name}</div>
                        {pickedCustomer.value.phone && <div style={{ fontSize: "0.72rem", color: "var(--text-secondary)" }}>{pickedCustomer.value.phone}</div>}
                        {pickedCustomer.value.email && <div style={{ fontSize: "0.72rem", color: "var(--text-secondary)" }}>{pickedCustomer.value.email}</div>}
                      </div>
                      <LuChevronRight style={{ width: "1rem", height: "1rem", color: "var(--text-secondary)" }} />
                    </div>
                    <button type="button" onClick$={() => { pickedCustomer.value = null; creditContext.value = null; showOutstanding.value = false; applyStoreCredit.value = false; selectedShippingAddress.value = null; }}
                      style={{ background: "transparent", border: "1px solid var(--border)", borderRadius: "0.375rem", width: "2.25rem", height: "2.25rem", cursor: "pointer", color: "var(--text-secondary)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>✕</button>
                  </div>

                  {/* Customer credit line & prior dues (shown if credit_limit > 0) */}
                  {creditContext.value && creditContext.value.credit_limit > 0 && (
                    <div style={{ marginTop: "0.5rem", background: "var(--field-fill)", border: "1px solid var(--border)", borderRadius: "0.375rem", padding: "0.5rem 0.65rem", fontSize: "0.78rem" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.2rem" }}>
                        <span style={{ color: "var(--text-secondary)" }}>Credit Limit:</span>
                        <span style={{ fontWeight: "600", color: "var(--text-primary)" }}>{fmt(creditContext.value.credit_limit)}</span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.2rem" }}>
                        <span style={{ color: "var(--text-secondary)" }}>Prior Dues:</span>
                        <span style={{ fontWeight: "600", color: creditContext.value.credit_used > 0 ? "var(--error, #ef4444)" : "var(--text-secondary)" }}>{fmt(creditContext.value.credit_used)}</span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.2rem" }}>
                        <span style={{ color: "var(--text-secondary)" }}>Available Credit:</span>
                        <span style={{ fontWeight: "700", color: creditContext.value.available_credit > 0 ? "#10b981" : "var(--error, #ef4444)" }}>{fmt(creditContext.value.available_credit)}</span>
                      </div>

                      {(creditContext.value.is_over_limit || total.value > creditContext.value.available_credit) && (
                        <div style={{ marginTop: "0.35rem", padding: "0.25rem 0.5rem", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)", borderRadius: "0.25rem", color: "#ef4444", fontSize: "0.72rem", fontWeight: "500" }}>
                          ⚠️ This sale ({fmt(total.value)}) exceeds available credit ({fmt(creditContext.value.available_credit)})
                        </div>
                      )}

                      {creditContext.value.outstanding_invoices.length > 0 && (
                        <div style={{ marginTop: "0.35rem", borderTop: "1px solid var(--border)", paddingTop: "0.35rem" }}>
                          <button
                            type="button"
                            onClick$={() => { showOutstanding.value = !showOutstanding.value; }}
                            style={{ background: "transparent", border: "none", color: "var(--text-secondary)", fontSize: "0.72rem", cursor: "pointer", padding: 0, textDecoration: "underline" }}
                          >
                            {showOutstanding.value ? "Hide prior unpaid invoices" : `View ${creditContext.value.outstanding_invoices.length} prior unpaid invoice(s)`}
                          </button>
                          {showOutstanding.value && (
                            <div style={{ marginTop: "0.35rem", display: "flex", flexDirection: "column", gap: "0.25rem", maxHeight: "100px", overflowY: "auto" }}>
                              {creditContext.value.outstanding_invoices.map((inv) => (
                                <div key={inv.document_id} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.72rem", color: "var(--text-secondary)" }}>
                                  <span>{inv.doc_number}</span>
                                  <span style={{ color: "var(--error, #ef4444)", fontWeight: "600" }}>Due: {fmt(inv.amount_due)}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* Walk-in or search existing */
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <input type="text" placeholder="Walk-in name (optional)"
                    value={customerName.value}
                    onInput$={(e) => { customerName.value = (e.target as HTMLInputElement).value; }}
                    style={{ flex: 1, height: "2.25rem", padding: "0 0.75rem", background: "var(--field-fill)", border: "1px solid var(--border)", borderRadius: "0.375rem", color: "var(--text-primary)", fontSize: "0.875rem", outline: "none", boxSizing: "border-box" as const }} />
                  <button type="button" onClick$={() => { showCustPicker.value = true; }}
                    style={{ flexShrink: 0, background: "var(--field-fill)", border: "1px solid var(--border)", borderRadius: "0.375rem", padding: "0 0.75rem", height: "2.25rem", fontSize: "0.8125rem", color: "var(--text-secondary)", cursor: "pointer", whiteSpace: "nowrap" }}>
                    Pick existing
                  </button>
                </div>
              )}
            </div>

            {/* Amount display */}
            <div>
              <SectionTitle>Amount Due</SectionTitle>
              <div style={{ textAlign: "center", padding: "0.5rem 0" }}>
                <div style={{ fontSize: "2.5rem", fontWeight: "700", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums", letterSpacing: "-0.02em" }}>
                  {fmt(payableTotal.value)}
                </div>
                {appliedCreditAmt.value > 0 && (
                  <div style={{ fontSize: "0.8125rem", color: "#10b981", marginTop: "0.2rem" }}>
                    −{fmt(appliedCreditAmt.value)} Store credit applied
                  </div>
                )}
                {totalDiscount.value > 0 && (
                  <div style={{ fontSize: "0.8125rem", color: "#10b981", marginTop: "0.2rem" }}>
                    {fmt(totalDiscount.value)} discount applied
                  </div>
                )}
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem", fontStyle: "italic" }}>
                  {creditContext.value?.collect_taxes === 0
                    ? "Customer is tax-exempt"
                    : (creditContext.value?.gst_supply_type && creditContext.value.gst_supply_type !== "regular") || (pickedCustomer.value?.gst_supply_type && pickedCustomer.value.gst_supply_type !== "regular")
                      ? "Zero-Rated (Export / SEZ under LUT)"
                      : "GST / tax will be added on save"}
                </div>
              </div>
            </div>

            {/* Payment mode — 5 options, dark-mode safe */}
            <div>
              <SectionTitle>Payment Mode</SectionTitle>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                {([
                  { id: "cash", label: "💵 Cash" },
                  { id: "card", label: "💳 Card" },
                  { id: "upi", label: "📱 UPI" },
                  { id: "bank", label: "🏦 Bank" },
                  { id: "cheque", label: "📄 Cheque" },
                ] as const).map(({ id, label }) => {
                  const active = payMode.value === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick$={$(() => { payMode.value = id; })}
                      style={{
                        flex: "1 1 calc(33% - 0.5rem)",
                        minWidth: "4.5rem",
                        height: "2.625rem",
                        border: `1.5px solid ${active ? "var(--accent)" : "var(--border)"}`,
                        borderRadius: "0.375rem",
                        background: active ? "var(--field-fill)" : "transparent",
                        color: active ? "var(--text-primary)" : "var(--text-secondary)",
                        fontWeight: active ? "700" : "500",
                        fontSize: "0.8125rem",
                        cursor: "pointer",
                        transition: "background 150ms ease, color 150ms ease",
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Checkout / Bill-Level Discount */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.4rem" }}>
                <SectionTitle>Bill Discount</SectionTitle>
                <div style={{ display: "flex", background: "var(--surface-3)", borderRadius: "0.25rem", padding: "2px", border: "1px solid var(--border)" }}>
                  <button
                    type="button"
                    onClick$={$(() => { billDiscountMode.value = "pct"; })}
                    style={{
                      background: billDiscountMode.value === "pct" ? "var(--field-fill)" : "transparent",
                      color: billDiscountMode.value === "pct" ? "var(--accent)" : "var(--text-secondary)",
                      border: "none",
                      borderRadius: "0.2rem",
                      padding: "0.15rem 0.5rem",
                      fontSize: "0.75rem",
                      fontWeight: "600",
                      cursor: "pointer",
                    }}
                  >
                    % Pct
                  </button>
                  <button
                    type="button"
                    onClick$={$(() => { billDiscountMode.value = "flat"; })}
                    style={{
                      background: billDiscountMode.value === "flat" ? "var(--field-fill)" : "transparent",
                      color: billDiscountMode.value === "flat" ? "var(--accent)" : "var(--text-secondary)",
                      border: "none",
                      borderRadius: "0.2rem",
                      padding: "0.15rem 0.5rem",
                      fontSize: "0.75rem",
                      fontWeight: "600",
                      cursor: "pointer",
                    }}
                  >
                    ₹ Flat
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", marginBottom: "0.4rem" }}>
                <input
                  type="number"
                  min="0"
                  max={billDiscountMode.value === "pct" ? "100" : undefined}
                  value={billDiscountMode.value === "pct" ? (billDiscountPct.value || "") : (billDiscountAmt.value || "")}
                  onInput$={$((e: any) => {
                    const val = parseFloat(e.target.value) || 0;
                    if (billDiscountMode.value === "pct") {
                      billDiscountPct.value = Math.min(100, Math.max(0, val));
                    } else {
                      billDiscountAmt.value = Math.max(0, val);
                    }
                  })}
                  placeholder={billDiscountMode.value === "pct" ? "e.g. 10%" : "e.g. ₹100"}
                  style={{
                    flex: 1,
                    height: "2.25rem",
                    padding: "0 0.6rem",
                    borderRadius: "0.375rem",
                    border: "1px solid var(--border)",
                    background: "var(--field-fill)",
                    color: "var(--text-primary)",
                    fontSize: "0.875rem",
                  }}
                />
                {(billDiscountPct.value > 0 || billDiscountAmt.value > 0) && (
                  <button
                    type="button"
                    onClick$={$(() => { billDiscountPct.value = 0; billDiscountAmt.value = 0; })}
                    style={{
                      height: "2.25rem",
                      padding: "0 0.6rem",
                      borderRadius: "0.375rem",
                      border: "1px solid var(--border)",
                      background: "transparent",
                      color: "var(--text-secondary)",
                      fontSize: "0.75rem",
                      cursor: "pointer",
                    }}
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Quick preset chips */}
              <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                {billDiscountMode.value === "pct" ? (
                  [5, 10, 15, 20].map(pct => (
                    <button
                      key={pct}
                      type="button"
                      onClick$={$(() => { billDiscountPct.value = pct; })}
                      style={{
                        padding: "0.15rem 0.5rem",
                        borderRadius: "0.25rem",
                        border: `1px solid ${billDiscountPct.value === pct ? "var(--accent)" : "var(--border)"}`,
                        background: billDiscountPct.value === pct ? "rgba(16,185,129,0.12)" : "transparent",
                        color: billDiscountPct.value === pct ? "#10b981" : "var(--text-secondary)",
                        fontSize: "0.75rem",
                        fontWeight: "600",
                        cursor: "pointer",
                      }}
                    >
                      {pct}% Off
                    </button>
                  ))
                ) : (
                  [50, 100, 200, 500].map(amt => (
                    <button
                      key={amt}
                      type="button"
                      onClick$={$(() => { billDiscountAmt.value = amt; })}
                      style={{
                        padding: "0.15rem 0.5rem",
                        borderRadius: "0.25rem",
                        border: `1px solid ${billDiscountAmt.value === amt ? "var(--accent)" : "var(--border)"}`,
                        background: billDiscountAmt.value === amt ? "rgba(16,185,129,0.12)" : "transparent",
                        color: billDiscountAmt.value === amt ? "#10b981" : "var(--text-secondary)",
                        fontSize: "0.75rem",
                        fontWeight: "600",
                        cursor: "pointer",
                      }}
                    >
                      ₹{amt} Off
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Scheme savings highlight banner */}
            {totalFreeUnits.value > 0 && (
              <div
                style={{
                  padding: "0.5rem 0.75rem",
                  borderRadius: "0.375rem",
                  background: "rgba(139,92,246,0.1)",
                  border: "1px solid rgba(139,92,246,0.25)",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  fontSize: "0.8125rem",
                  color: "#8b5cf6",
                  fontWeight: "600",
                }}
              >
                <span>🎁</span>
                <span>
                  Promotional Scheme Applied: <strong>+{totalFreeUnits.value} Free Units</strong> included in this order!
                </span>
              </div>
            )}

            {/* Bill summary */}
            <div>
              <SectionTitle>Summary</SectionTitle>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
                {bill.value.map(line => {
                  const lineSubtotal = line.item.price * line.qty;
                  const lineDiscPct = (line.discount_pct || 0) + (line.extra_discount || 0);
                  const lineDiscount = lineSubtotal * (lineDiscPct / 100);
                  return (
                    <div key={line.item.id} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.875rem" }}>
                      <span style={{ color: "var(--text-secondary)" }}>
                        {line.item.name}
                        {line.qty > 1 && <span style={{ marginLeft: "0.4rem", fontWeight: "600" }}>×{line.qty}</span>}
                        {line.free_qty && line.free_qty > 0 ? (
                          <span style={{ marginLeft: "0.4rem", fontSize: "0.75rem", color: "#8b5cf6", fontWeight: "700" }}>
                            (+{line.free_qty} Free)
                          </span>
                        ) : null}
                        {(() => {
                          const d1 = line.discount_pct || 0;
                          const d2 = line.extra_discount || 0;
                          if (d1 === 0 && d2 === 0) return null;
                          const discStr = (d1 > 0 && d2 > 0)
                            ? `${d1}%+${d2}% off`
                            : `${d1 > 0 ? d1 : d2}% off`;
                          return (
                            <span style={{ marginLeft: "0.5rem", fontSize: "0.75rem", color: "#10b981", fontWeight: "600" }}>
                              {discStr}
                            </span>
                          );
                        })()}
                      </span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", fontVariantNumeric: "tabular-nums" }}>
                        {lineDiscount > 0 ? (
                          <>
                            <span style={{ color: "var(--text-secondary)", fontSize: "0.725rem", textDecoration: "line-through" }}>
                              {fmt(lineSubtotal)}
                            </span>
                            <span style={{ color: "var(--text-primary)", fontWeight: "600" }}>
                              {fmt(lineSubtotal - lineDiscount)}
                            </span>
                          </>
                        ) : (
                          <span style={{ color: "var(--text-primary)", fontWeight: "500" }}>
                            {fmt(lineSubtotal)}
                          </span>
                        )}
                      </span>
                    </div>
                  );
                })}
                {/* Subtotal / Total row */}
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.875rem", paddingTop: "0.25rem" }}>
                  <span style={{ fontWeight: "600", color: "var(--text-primary)" }}>Total</span>
                  <span style={{ fontWeight: "600", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                    {fmt(rawSubtotal.value)}
                  </span>
                </div>
                {/* Discount row */}
                {totalDiscount.value > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.875rem" }}>
                    <span style={{ color: "#10b981" }}>
                      Total Discount {billDiscount.value > 0 ? "(Line + Bill)" : ""}
                    </span>
                    <span style={{ color: "#10b981", fontVariantNumeric: "tabular-nums", fontWeight: "600" }}>
                      −{fmt(totalDiscount.value)}
                    </span>
                  </div>
                )}
                {/* Total After Discount */}
                {totalDiscount.value > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.875rem" }}>
                    <span style={{ fontWeight: "600", color: "var(--text-secondary)" }}>Total After Discount</span>
                    <span style={{ fontWeight: "600", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                      {fmt(Math.max(0, rawSubtotal.value - totalDiscount.value))}
                    </span>
                  </div>
                )}
                {/* Live Real-Time Tax Breakdown */}
                {liveTaxDetails.value.totalTax > 0 ? (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.875rem" }}>
                    <span style={{ color: "#0284c7", display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                      <span>Tax ({taxConfig.value?.tax_mode === "global" ? `Global ${taxConfig.value?.global_tax_rate ? `${taxConfig.value.global_tax_rate}%` : ""}` : (taxConfig.value?.regime || "GST")})</span>
                      {cartTaxModeStatus.value === "inclusive" && (
                        <span style={{ fontSize: "0.675rem", fontWeight: "700", color: "#10b981", background: "rgba(16,185,129,0.12)", border: "1px solid rgba(16,185,129,0.25)", borderRadius: "0.25rem", padding: "0.05rem 0.35rem" }}>
                          Tax Inclusive
                        </span>
                      )}
                    </span>
                    <span style={{ color: "#0284c7", fontVariantNumeric: "tabular-nums", fontWeight: "600" }}>
                      {cartTaxModeStatus.value === "inclusive" ? `(Incl) ${fmt(liveTaxDetails.value.totalTax)}` : `+${fmt(liveTaxDetails.value.totalTax)}`}
                    </span>
                  </div>
                ) : (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                    <span>Tax ({taxConfig.value?.tax_mode === "global" ? `Global ${taxConfig.value?.global_tax_rate ? `${taxConfig.value.global_tax_rate}%` : ""}` : (taxConfig.value?.regime || "GST")})</span>
                    <span>₹0.00 (Exempt / 0%)</span>
                  </div>
                )}
                {/* Store credit deduction row */}
                {appliedCreditAmt.value > 0 && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.875rem" }}>
                    <span style={{ color: "#10b981" }}>Store Credit</span>
                    <span style={{ color: "#10b981", fontVariantNumeric: "tabular-nums", fontWeight: "600" }}>
                      −{fmt(appliedCreditAmt.value)}
                    </span>
                  </div>
                )}
                {/* Grand total */}
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.9375rem", fontWeight: "700", borderTop: "1px solid var(--border)", paddingTop: "0.5rem", marginTop: "0.25rem" }}>
                  <span style={{ color: "var(--text-primary)" }}>Grand Total / Net</span>
                  <span style={{ color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                    {fmt(payableTotal.value)}
                  </span>
                </div>
              </div>
            </div>

          </div>
        )}

        {/* ── SlideOver footer ─────────────────────────────────────────── */}
        {payStep.value && (
          <div
            q:slot="footer"
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "0.5rem",
              padding: "1rem 1.5rem",
              borderTop: "1px solid var(--border)",
              background: "var(--surface-2)",
            }}
          >
            {error.value && (
              <div
                style={{
                  fontSize: "0.8125rem",
                  color: "var(--error, #ef4444)",
                  padding: "0.35rem 0.6rem",
                  background: "rgba(239,68,68,0.1)",
                  borderRadius: "0.25rem",
                  border: "1px solid rgba(239,68,68,0.2)",
                }}
              >
                {error.value}
              </div>
            )}
            {/* Main action: Confirm payment or Update Invoice */}
            <button
              type="button"
              disabled={processing.value || (isEditMode.value ? bill.value.length === 0 : payableTotal.value <= 0 && appliedCreditAmt.value <= 0)}
              onClick$={handleConfirm}
              style={{
                width: "100%",
                height: "2.75rem",
                background: processing.value ? "var(--muted)" : "var(--button-primary-bg)",
                color: "var(--button-primary-text)",
                border: "none",
                borderRadius: "0.375rem",
                fontSize: "0.9375rem",
                fontWeight: "600",
                cursor: processing.value ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.5rem",
              }}
            >
              {processing.value ? (
                <>
                  <LuLoader style="width:1rem;height:1rem;animation:spin 1s linear infinite;" stroke-width="1" />
                  Processing…
                </>
              ) : isEditMode.value ? (
                <>
                  <LuSave style="width:1rem;height:1rem;" stroke-width="1" />
                  Update Invoice
                </>
              ) : (
                <>
                  <LuSave style="width:1rem;height:1rem;" stroke-width="1" />
                  Confirm {fmt(payableTotal.value)}
                </>
              )}
            </button>
            {/* Save as Draft — only for new invoices */}
            {!isEditMode.value && (
              <button
                type="button"
                disabled={processing.value}
                onClick$={handleSaveDraft}
                style={{
                  width: "100%",
                  height: "2.25rem",
                  background: "transparent",
                  color: "var(--text-secondary)",
                  border: "1px solid var(--border)",
                  borderRadius: "0.375rem",
                  fontSize: "0.875rem",
                  fontWeight: "500",
                  cursor: processing.value ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "0.4rem",
                }}
              >
                Save as Draft
              </button>
            )}
          </div>
        )}
      </SlideOver>

      {/* Customer picker — instant open from Step 1 (cart tab) or Step 2 (charge tab) */}
      <CustomerLookupSlideOver
        open={showCustPicker}
        customers={customers}
        zIndex={500}
        onPicked$={$((c: CustomerBasic) => {
          pickedCustomer.value = c;
          invoke<CustomerBillingContext>("shop_get_customer_billing_context", { customerId: c.id })
            .then((ctx) => { creditContext.value = ctx; })
            .catch(() => { creditContext.value = null; });
        })}
        onCreated$={$((c: CustomerBasic) => { customers.value = [c, ...customers.value]; })}
      />

      {/* Customer detail & management slide-over */}
      <CustomerDetailSlideOver
        open={showCustomerDetail}
        customer={pickedCustomer}
        zIndex={500}
        onRemoveFromCart$={$(() => {
          pickedCustomer.value = null;
          creditContext.value = null;
          showOutstanding.value = false;
          applyStoreCredit.value = false;
          selectedShippingAddress.value = null;
        })}
        onCustomerUpdated$={$((updated: CustomerBasic) => {
          pickedCustomer.value = updated;
          if (creditContext.value) {
            creditContext.value = {
              ...creditContext.value,
              customer_name: updated.name,
              email: updated.email,
              phone: updated.phone,
              store_credit: updated.store_credit ?? creditContext.value.store_credit,
              collect_taxes: updated.collect_taxes ?? creditContext.value.collect_taxes,
              accepts_email_marketing: updated.accepts_email_marketing ?? creditContext.value.accepts_email_marketing,
              accepts_sms_marketing: updated.accepts_sms_marketing ?? creditContext.value.accepts_sms_marketing,
              notes: updated.notes ?? creditContext.value.notes,
              tags: updated.tags ?? creditContext.value.tags,
              addresses: updated.addresses ?? creditContext.value.addresses,
            };
          }
        })}
        onSelectShippingAddress$={$((addr: CustomerAddress) => {
          selectedShippingAddress.value = addr;
          showCustomerDetail.value = false;
        })}
      />

      {/* Batch selection popover / dialog */}
      {batchPickerOpen.value && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.65)",
            backdropFilter: "blur(2px)",
            zIndex: 600,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
          }}
          onClick$={() => {
            batchPickerOpen.value = false;
            batchPickerItem.value = null;
            batchPickerTargetLineIndex.value = null;
          }}
        >
          <div
            style={{
              background: "var(--surface-1)",
              border: "1px solid var(--border)",
              borderRadius: "0.625rem",
              width: "100%",
              maxWidth: "460px",
              maxHeight: "80vh",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              boxShadow: "0 20px 40px rgba(0,0,0,0.4)",
            }}
            onClick$={(e) => e.stopPropagation()}
          >
            <div
              style={{
                padding: "0.875rem 1rem",
                borderBottom: "1px solid var(--border)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div>
                <div style={{ fontSize: "0.9375rem", fontWeight: "700", color: "var(--text-primary)" }}>
                  Select Stock Batch
                </div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.1rem" }}>
                  {batchPickerItem.value?.name || "Choose batch to bill from"}
                </div>
              </div>
              <button
                type="button"
                onClick$={() => {
                  batchPickerOpen.value = false;
                  batchPickerItem.value = null;
                  batchPickerTargetLineIndex.value = null;
                }}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "var(--text-secondary)",
                  cursor: "pointer",
                  padding: "0.25rem",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <LuX style="width:1.125rem;height:1.125rem;" />
              </button>
            </div>

            <div style={{ overflowY: "auto", padding: "0.875rem", display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {batchPickerList.value.length === 0 ? (
                <div style={{ textAlign: "center", padding: "1.5rem 0", color: "var(--text-secondary)", fontSize: "0.8125rem" }}>
                  No active batches found in stock for this item.
                </div>
              ) : (
                batchPickerList.value.map((batch) => {
                  const expStr = batch.expiry_date
                    ? new Date(batch.expiry_date * 1000).toLocaleDateString("en-IN", { month: "short", year: "numeric" })
                    : "No Expiry";
                  return (
                    <div
                      key={batch.id}
                      onClick$={() => selectBatchForBill(batch)}
                      style={{
                        padding: "0.75rem",
                        background: "var(--surface-2)",
                        border: "1px solid var(--border)",
                        borderRadius: "0.5rem",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "0.75rem",
                        transition: "all 120ms ease",
                      }}
                    >
                      <div>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                          <span style={{ fontSize: "0.8125rem", fontWeight: "700", color: "var(--text-primary)", fontFamily: "monospace" }}>
                            Batch: {batch.batch_no}
                          </span>
                          <span style={{ fontSize: "0.6875rem", padding: "0.1rem 0.4rem", borderRadius: "0.25rem", background: "rgba(59,130,246,0.12)", color: "#3b82f6", fontWeight: "600" }}>
                            Exp: {expStr}
                          </span>
                        </div>
                        <div style={{ fontSize: "0.72rem", color: "var(--text-secondary)", marginTop: "0.25rem", display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                          <span>Available: <strong style={{ color: "#10b981" }}>{batch.qty_remaining}</strong></span>
                          {batch.mrp > 0 && <span>MRP: <strong>₹{batch.mrp.toFixed(2)}</strong></span>}
                          {batch.pack_size && <span>Pack: {batch.pack_size}</span>}
                          {batch.shelf_location && <span>Shelf: {batch.shelf_location}</span>}
                        </div>
                      </div>
                      <button
                        type="button"
                        style={{
                          padding: "0.3rem 0.75rem",
                          background: "var(--button-primary-bg)",
                          color: "var(--button-primary-text)",
                          border: "none",
                          borderRadius: "0.375rem",
                          fontSize: "0.75rem",
                          fontWeight: "600",
                          cursor: "pointer",
                          flexShrink: 0,
                        }}
                      >
                        Select
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
});

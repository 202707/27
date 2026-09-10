// src/components/shop/CustomNewBill.tsx
//
// WHAT: Custom Wholesale POS & New Bill with inline discount % and rate overrides.
//       Built on top of the responsive SlideOver architecture of NewBillModal & DemoBillGenerator.
//
// FEATURES:
//   - Catalog Grid with search, stock limits, and rich details (MRP, discounts, schemes, pack sizes, variants)
//   - 1-line compact table item design (same as DemoBillGenerator)
//   - Inline rate (₹), Disc 1 %, Dis 2 %, Qty, Free Qty, Batch selection
//   - Live accurate GST / Tax calculations (fixed calcItemTaxRate & round-off)
//   - Clicking selected customer opens CustomerDetailSlideOver (same as NewBillModal)
//   - Segmented toggle design for % | ₹ and Cash | UPI | Bank | Credit | Cheque with high dark-mode contrast
//   - Clean padding-free and bg-free layout
//   - Checkout options: Mark Paid, Unpaid / Credit, Draft (shop_create_invoice + shop_record_payment)

import {
  component$,
  useSignal,
  useTask$,
  useVisibleTask$,
  useComputed$,
  useStylesScoped$,
  $,
  type Signal,
  type PropFunction,
} from "@builder.io/qwik";
import {
  LuSearch,
  LuPlus,
  LuTrash2,
  LuRotateCcw,
  LuUser,
  LuLoader2,
  LuChevronRight,
  LuX,
  LuInfo,
} from "@qwikest/icons/lucide";
import { invoke } from "@tauri-apps/api/core";
import { SlideOver } from "~/components/SlideOver";
import { fmtMoney } from "~/lib/fin-format";
import { CustomerLookupSlideOver, type CustomerBasic } from "~/components/shop/CustomerLookupSlideOver";
import { CustomerDetailSlideOver } from "~/components/shop/CustomerDetailSlideOver";
import { CustomerRateHistory } from "~/components/shop/CustomerRateHistory";
import { AddProductModal, type ShopCategory, type ShopCollection, type ShopUnit, type ShopItem as ModalShopItem } from "~/components/shop/AddProductModal";
import type { InvoiceDetail } from "~/components/shop/InvoiceDetailSlideOver";
import {
  type ShopItem,
  type ItemBatch,
  type TaxRate,
  type TaxConfig,
  type BilledResult,
  type PrefillBillLine,
  calcItemTaxRate,
  calcFreeQty,
} from "./NewBillModal";
import { ShopStaffSelector } from "./ShopStaffSelector";

export interface CustomBillLine {
  item: ShopItem;
  qty: number;
  free_qty: number;
  unit_price: number;
  discount_pct: number;
  extra_discount: number;
  batch?: ItemBatch | null;
  original_qty?: number;
}

export interface CustomNewBillProps {
  open: Signal<boolean>;
  customers?: Signal<CustomerBasic[]>;
  onBilled$?: PropFunction<(result: BilledResult) => void>;
  filterCategoryId?: string;
  editInvoice?: Signal<InvoiceDetail | null>;
  prefillCustomer?: Signal<CustomerBasic | null>;
  prefillCustomerName?: Signal<string>;
  prefillCustomerId?: Signal<string | null>;
  prefillLines?: Signal<PrefillBillLine[]>;
  salesOrderId?: Signal<string | null>;
}

const STYLES = `
  .cnb-layout {
    display: flex;
    gap: 1rem;
    height: 100%;
    min-height: 0;
    flex: 1;
    overflow: hidden;
    padding: 0;
    box-sizing: border-box;
  }
  .cnb-catalog-panel {
    flex: 1;
    min-width: 260px;
    max-width: 380px;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    min-height: 0;
    overflow: hidden;
    padding: 0;
  }
  .cnb-bill-panel {
    flex: 2;
    min-width: 0;
    display: flex;
    flex-direction: column;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    min-height: 0;
    overflow: hidden;
    margin: 0;
  }

  /* Catalog grid matching NewBillModal */
  .cnb-item-grid {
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
  .cnb-item-grid::-webkit-scrollbar {
    display: none;
    width: 0;
    height: 0;
  }
  .cnb-item-card {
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
    min-height: 80px;
    flex-shrink: 0;
  }
  .cnb-item-card:hover {
    border-color: var(--accent, #3b82f6);
  }
  .cnb-item-info {
    padding: 0.5rem 0.625rem;
    display: flex;
    flex-direction: column;
    flex-shrink: 0;
    gap: 0.25rem;
    flex: 1;
  }
  .cnb-item-title {
    font-size: 0.8125rem;
    font-weight: 500;
    color: var(--text-primary);
    line-height: 1.3;
    word-break: break-word;
  }
  .cnb-item-price-val {
    font-size: 0.875rem;
    font-weight: 700;
    color: var(--accent, #3b82f6);
    font-variant-numeric: tabular-nums;
  }
  .cnb-card-info-btn {
    position: absolute;
    bottom: 0.35rem;
    right: 0.35rem;
    width: 1.25rem;
    height: 1.25rem;
    background: transparent;
    border: none;
    color: var(--accent, #3b82f6);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    opacity: 0;
    pointer-events: none;
    z-index: 3;
    padding: 0;
  }
  .cnb-item-card:hover .cnb-card-info-btn {
    opacity: 1;
    pointer-events: auto;
  }
  .cnb-card-info-btn:hover {
    color: var(--text-primary);
  }
  .cnb-row-info-btn {
    background: transparent;
    border: none;
    color: var(--accent, #3b82f6);
    cursor: pointer;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    opacity: 0;
    flex-shrink: 0;
  }
  tr:hover .cnb-row-info-btn {
    opacity: 1;
  }
  .cnb-row-info-btn:hover {
    color: var(--text-primary);
  }

  /* 1-Line Items Table matching DemoBillGenerator */
  .cnb-table-container {
    flex: 1;
    overflow-x: auto;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    min-height: 0;
  }
  .cnb-table {
    width: 100%;
    min-width: 660px;
    border-collapse: collapse;
    font-size: 0.75rem;
  }
  .cnb-table th {
    background: var(--surface-3);
    padding: 0.4rem 0.5rem;
    font-weight: 600;
    text-align: left;
    color: var(--text-secondary);
    border-bottom: 1px solid var(--border);
    white-space: nowrap;
    position: sticky;
    top: 0;
    z-index: 2;
  }
  .cnb-table td {
    padding: 0.3rem 0.5rem;
    border-bottom: 1px solid var(--border);
    color: var(--text-primary);
    vertical-align: middle;
  }
  .cnb-table-input {
    width: 100%;
    padding: 0.22rem 0.35rem;
    font-size: 0.75rem;
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: 0.25rem;
    color: var(--text-primary);
    box-sizing: border-box;
  }
  .cnb-table-input:focus {
    outline: none;
    border-color: var(--accent, #3b82f6);
  }
  .cnb-table-batch-btn {
    background: var(--surface-1);
    border: 1px dashed var(--border);
    border-radius: 0.25rem;
    padding: 0.2rem 0.45rem;
    font-size: 0.7rem;
    color: var(--text-secondary);
    cursor: pointer;
    white-space: nowrap;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    display: inline-block;
  }
  .cnb-table-batch-btn.active {
    background: rgba(59,130,246,0.12);
    border-color: rgba(59,130,246,0.3);
    color: #3b82f6;
    font-weight: 600;
  }
  .cnb-table-trash-btn {
    background: transparent;
    border: none;
    color: var(--error, #ef4444);
    cursor: pointer;
    padding: 0.2rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 0.25rem;
  }
  .cnb-table-trash-btn:hover {
    background: rgba(239,68,68,0.1);
  }

  /* Segmented Toggle Control (% | ₹ and Payment Modes) */
  .cnb-toggle-wrap {
    display: inline-flex;
    align-items: center;
    background: var(--surface-3);
    border: 1px solid var(--border);
    border-radius: 0.375rem;
    padding: 2px;
    gap: 2px;
  }
  .cnb-toggle-btn {
    padding: 0.2rem 0.55rem;
    font-size: 0.72rem;
    border-radius: 0.25rem;
    border: 1px solid transparent;
    cursor: pointer;
    background: transparent;
    color: var(--text-secondary);
    transition: all 0.15s ease;
    font-weight: 500;
    line-height: 1.2;
    white-space: nowrap;
    user-select: none;
  }
  .cnb-toggle-btn:hover {
    color: var(--text-primary);
  }
  .cnb-toggle-btn.active {
    background: var(--surface-1);
    color: var(--text-primary) !important;
    border-color: var(--border);
    font-weight: 700;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.15);
  }

  /* Responsive Media Queries */
  @media (max-width: 900px) {
    .cnb-layout {
      flex-direction: column !important;
      overflow-y: auto !important;
    }
    .cnb-catalog-panel {
      max-width: 100% !important;
      height: 280px !important;
      flex-shrink: 0 !important;
      padding: 0 !important;
    }
    .cnb-bill-panel {
      width: 100% !important;
      flex: 1 0 auto !important;
      margin: 0 !important;
    }
  }

  @media (max-width: 640px) {
    .cnb-layout {
      gap: 0.5rem !important;
    }
    .cnb-catalog-panel {
      height: 220px !important;
    }
  }
`;

export const CustomNewBill = component$<CustomNewBillProps>((props) => {
  useStylesScoped$(STYLES);

  // ── Signals ─────────────────────────────────────────────────────────────────
  const allItems = useSignal<ShopItem[]>([]);
  const stockMap = useSignal<Record<string, number>>({});
  const allBatches = useSignal<ItemBatch[]>([]);
  const taxRates = useSignal<TaxRate[]>([]);
  const taxConfig = useSignal<TaxConfig | null>(null);
  const loading = useSignal(false);
  const loaded = useSignal(false);
  const submitting = useSignal(false);
  const errorMsg = useSignal<string | null>(null);

  // Search & Catalog
  const query = useSignal("");
  const enforceStockLimit = useSignal(false);

  // The Active Running Custom Bill
  const bill = useSignal<CustomBillLine[]>([]);

  // Customer Management
  const fallbackCustomers = useSignal<CustomerBasic[]>([]);
  const effectiveCustomers = props.customers || fallbackCustomers;
  const pickedCustomer = useSignal<CustomerBasic | null>(props.prefillCustomer?.value || null);
  const showCustPicker = useSignal(false);
  const showCustomerDetail = useSignal(false);

  // Batch Picker Modal matching NewBillModal
  const batchPickerOpen = useSignal(false);
  const batchPickerItem = useSignal<ShopItem | null>(null);
  const batchPickerList = useSignal<ItemBatch[]>([]);
  const batchPickerTargetLineIndex = useSignal<number | null>(null);
  const batchMap = useSignal<Record<string, ItemBatch[]>>({});

  // Whole-Bill Extra Discount (Optional Flat ₹ or %)
  const orderDiscountMode = useSignal<"pct" | "flat">("pct");
  const orderDiscountPct = useSignal<number>(0);
  const orderDiscountAmt = useSignal<number>(0);

  // Checkout State
  const paymentMode = useSignal("cash");
  const billNotes = useSignal("");
  const staffList = useSignal<Array<{ id: string; name: string; display_name?: string; role?: string }>>([]);
  const selectedStaffId = useSignal<string | null>(null);
  const hasPrefilled = useSignal(false);

  // Rate History Modal
  const showRateHistory = useSignal(false);
  const rateHistoryItemId = useSignal<string | null>(null);
  const rateHistoryItemName = useSignal<string>("");

  // Quick Add Product Modal
  const categories = useSignal<ShopCategory[]>([]);
  const collections = useSignal<ShopCollection[]>([]);
  const units = useSignal<ShopUnit[]>([]);
  const showAddProductModal = useSignal(false);
  const editingProduct = useSignal<ModalShopItem | null>(null);

  const isEditMode = useComputed$(() => !!(props.editInvoice?.value));

  // ── Reset Form State on Close (keeps catalog cached in memory) ───────────────
  useTask$(({ track }) => {
    const isOpen = track(() => props.open.value);
    if (!isOpen) {
      bill.value = [];
      errorMsg.value = null;
      query.value = "";
      orderDiscountPct.value = 0;
      orderDiscountAmt.value = 0;
      paymentMode.value = "cash";
      billNotes.value = "";
      batchPickerOpen.value = false;
      batchPickerItem.value = null;
      batchPickerList.value = [];
      batchPickerTargetLineIndex.value = null;
      showCustPicker.value = false;
      showCustomerDetail.value = false;
      hasPrefilled.value = false;
      pickedCustomer.value = null;
    } else if (props.prefillCustomer?.value) {
      pickedCustomer.value = props.prefillCustomer.value;
    }
  });

  // ── Pre-fill from editInvoice when opened in edit mode ───────────────────────
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const inv = track(() => props.editInvoice?.value);
    const isOpen = track(() => props.open.value);
    if (!inv || !isOpen) return;

    if (inv.customer_name) {
      if (inv.customer_id && props.customers?.value) {
        const matched = props.customers.value.find((c) => c.id === inv.customer_id);
        if (matched) {
          pickedCustomer.value = matched;
        } else {
          pickedCustomer.value = {
            id: inv.customer_id,
            name: inv.customer_name,
            phone: inv.customer_phone || "",
            email: "",
            city: inv.customer_city || "",
            state: inv.customer_state || "",
            gstin: inv.customer_gstin || "",
          };
        }
      } else {
        pickedCustomer.value = {
          id: inv.customer_id || "temp-cust",
          name: inv.customer_name,
          phone: inv.customer_phone || "",
          email: "",
          city: inv.customer_city || "",
          state: inv.customer_state || "",
          gstin: inv.customer_gstin || "",
        };
      }
    }

    if (inv.notes) {
      billNotes.value = inv.notes;
    }

    if (inv.payment_mode) {
      paymentMode.value = inv.payment_mode.toLowerCase() as any;
    }

    if (inv.bill_discount_pct && inv.bill_discount_pct > 0) {
      orderDiscountMode.value = "pct";
      orderDiscountPct.value = inv.bill_discount_pct;
      orderDiscountAmt.value = 0;
    } else if (inv.bill_discount_amt && inv.bill_discount_amt > 0) {
      orderDiscountMode.value = "flat";
      orderDiscountAmt.value = inv.bill_discount_amt;
      orderDiscountPct.value = 0;
    }

    if ((inv as any).staff_id) {
      selectedStaffId.value = (inv as any).staff_id;
    }

    invoke<any[]>("shop_list_staff", {})
      .then((res) => { staffList.value = res || []; })
      .catch(() => {});

    const parseLineDiscounts = (l: any) => {
      let d1 = l.discount_pct ?? 0;
      let d2 = 0;
      let pack: string | undefined = l.pack_size ?? undefined;
      let hsn: string | undefined = l.hsn_sac_code ?? undefined;
      let batchNo: string | undefined = l.batch_no ?? undefined;
      let shelf: string | undefined = l.shelf_location ?? undefined;
      let original_qty: number | undefined = undefined;
      let return_qty: number | undefined = undefined;
      let billed_qty: number | undefined = undefined;
      if (l.line_meta) {
        try {
          const m = typeof l.line_meta === "string" ? JSON.parse(l.line_meta) : l.line_meta;
          d2 = Number(m.extra_discount ?? m.discount2 ?? m.dis2 ?? 0);
          if (m.discount_pct !== undefined) d1 = Number(m.discount_pct);
          else if (m.dis1 !== undefined) d1 = Number(m.dis1);
          else if (d2 > 0) d1 = Math.max(0, d1 - d2);
          if (!pack) pack = m.pack_size || m.pack || undefined;
          if (!hsn) hsn = m.hsn_sac_code || m.hsn || undefined;
          if (!batchNo) batchNo = m.batch_no || m.batch || undefined;
          if (!shelf) shelf = m.shelf_id || m.shelf_location || undefined;
          if (m.original_qty !== undefined) original_qty = Number(m.original_qty);
          if (m.return_qty !== undefined) return_qty = Number(m.return_qty);
          if (m.billed_qty !== undefined) billed_qty = Number(m.billed_qty);
        } catch { /* noop */ }
      }
      return { d1, d2, pack, hsn, batchNo, shelf, original_qty, return_qty, billed_qty };
    };

    const mapInvoiceLinesToBill = (lines: any[]) => {
      return lines.map((l) => {
        const meta = parseLineDiscounts(l);
        const origQty = l.original_qty ?? (meta.original_qty !== undefined ? meta.original_qty : (inv.status !== "draft" ? l.qty : undefined));
        const matchedItem = allItems.value.find((i) => i.id === l.item_id);
        const item: ShopItem = matchedItem
          ? {
              ...matchedItem,
              price: l.unit_price,
              default_mrp: l.mrp || matchedItem.default_mrp || 0,
              pack_size: meta.pack || matchedItem.pack_size,
              conversion_factor: l.conversion_factor || matchedItem.conversion_factor,
              scheme_on: l.scheme_on ?? matchedItem.scheme_on,
              scheme_free: l.scheme_free ?? matchedItem.scheme_free,
              hsn_sac_code: meta.hsn || matchedItem.hsn_sac_code,
            }
          : {
              id: l.item_id,
              name: l.description || l.item_id,
              price: l.unit_price,
              item_type: "physical",
              category_id: "cat_6",
              default_mrp: l.mrp || 0,
              discount_pct: meta.d1,
              extra_discount: meta.d2,
              pack_size: meta.pack || undefined,
              conversion_factor: l.conversion_factor || 1,
              scheme_on: l.scheme_on || 0,
              scheme_free: l.scheme_free || 0,
              hsn_sac_code: meta.hsn || undefined,
            };

        const batch: ItemBatch | null = (l.batch_id || meta.batchNo)
          ? allBatches.value.find(
              (b) => b.id === l.batch_id || (meta.batchNo && b.batch_no === meta.batchNo && b.item_id === l.item_id)
            ) || {
              id: l.batch_id || `batch-${Math.random()}`,
              profile_id: "",
              item_id: l.item_id,
              batch_no: meta.batchNo || l.batch_no || "—",
              mrp: l.mrp || 0,
              purchase_price: l.unit_price || 0,
              landing_cost: l.unit_price || 0,
              qty_received: 0,
              qty_remaining: 0,
              pack_size: meta.pack || null,
              conversion_factor: l.conversion_factor || 1,
              expiry_date: l.expiry_date
                ? typeof l.expiry_date === "number"
                  ? l.expiry_date
                  : Math.floor(new Date(l.expiry_date).getTime() / 1000) || 0
                : 0,
              shelf_location: meta.shelf || l.shelf_location || null,
              is_active: 1,
            }
          : null;

        return {
          item,
          qty: l.qty,
          free_qty: l.free_qty || 0,
          unit_price: l.unit_price,
          discount_pct: meta.d1,
          extra_discount: meta.d2,
          batch,
          original_qty: origQty,
        };
      });
    };

    if (inv.lines && inv.lines.length > 0) {
      bill.value = mapInvoiceLinesToBill(inv.lines);
      hasPrefilled.value = true;
    } else {
      loading.value = true;
      try {
        const detail = await invoke<InvoiceDetail>("shop_get_invoice", { invoiceId: inv.id });
        if (detail) {
          if (props.editInvoice) props.editInvoice.value = detail;
          bill.value = mapInvoiceLinesToBill(detail.lines);
          hasPrefilled.value = true;
        }
      } catch (err) {
        console.error("[CustomNewBill] failed to lazy load invoice lines:", err);
      } finally {
        loading.value = false;
      }
    }
  });

  // ── Prefill Lines & Customer (from B2B Sales Orders) ──────────────────────────
  useTask$(({ track }) => {
    const isOpen = track(() => props.open.value);
    const prefill = track(() => props.prefillLines?.value);
    const custPrefill = track(() => props.prefillCustomerName?.value);
    const custIdPrefill = track(() => props.prefillCustomerId?.value);
    const custObjPrefill = track(() => props.prefillCustomer?.value);
    const items = track(() => allItems.value);
    const custList = track(() => props.customers?.value);

    if (!isOpen) {
      hasPrefilled.value = false;
      return;
    }

    if (isOpen) {
      if (custObjPrefill) {
        pickedCustomer.value = custObjPrefill;
      } else if (custPrefill) {
        if (custIdPrefill && custList && custList.length > 0) {
          const matchedCust = custList.find((c) => c.id === custIdPrefill);
          if (matchedCust) {
            pickedCustomer.value = matchedCust;
          }
        }
      }

      if (prefill && prefill.length > 0 && !hasPrefilled.value) {
        if (items.length > 0 || loaded.value) {
          const initialBill: CustomBillLine[] = [];
          for (const pl of prefill) {
            let matched = items.find((i) => i.id === pl.itemId);
            if (!matched && pl.name) {
              matched = items.find((i) => i.name.toLowerCase() === pl.name.toLowerCase());
            }
            if (matched) {
              initialBill.push({
                item: {
                  ...matched,
                  price: pl.price !== undefined ? pl.price : matched.price,
                  pack_size: pl.pack_size || matched.pack_size,
                  conversion_factor: pl.conversion_factor || matched.conversion_factor,
                  scheme_on: pl.scheme_on ?? matched.scheme_on,
                  scheme_free: pl.scheme_free ?? matched.scheme_free,
                },
                qty: pl.qty,
                free_qty: pl.free_qty !== undefined ? pl.free_qty : calcFreeQty(pl.qty, matched),
                unit_price: pl.price !== undefined ? pl.price : (matched.unit_price || matched.price || 0),
                discount_pct: pl.discount_pct !== undefined ? pl.discount_pct : (matched.discount_pct || 0),
                extra_discount: pl.extra_discount !== undefined ? pl.extra_discount : ((matched as any).extra_discount || 0),
                batch: pl.batch || null,
              });
            } else {
              initialBill.push({
                item: {
                  id: pl.itemId || `temp-${Math.random()}`,
                  name: pl.name,
                  price: pl.price || 0,
                  item_type: "physical",
                  category_id: "cat_6",
                  default_mrp: pl.price || 0,
                  discount_pct: pl.discount_pct || 0,
                  extra_discount: pl.extra_discount || 0,
                  pack_size: pl.pack_size || undefined,
                  conversion_factor: pl.conversion_factor || 1,
                  scheme_on: pl.scheme_on || 0,
                  scheme_free: pl.scheme_free || 0,
                },
                qty: pl.qty,
                free_qty: pl.free_qty || 0,
                unit_price: pl.price || 0,
                discount_pct: pl.discount_pct || 0,
                extra_discount: pl.extra_discount || 0,
                batch: pl.batch || null,
              });
            }
          }
          bill.value = initialBill;
          hasPrefilled.value = true;
        }
      }
    }
  });

  // ── Load Catalog, Variants & Tax Settings (Loads ONCE, 0ms on subsequent opens) ───
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track, cleanup }) => {
    const isOpen = track(() => props.open.value);
    if (!isOpen || loaded.value) return;

    loading.value = true;
    try {
      const [items, positions, rates, tConfig, batches, variants, staff, cats, colls, uns] = await Promise.all([
        invoke<ShopItem[]>("shop_list_items", {}).catch(() => []),
        invoke<any[]>("shop_get_stock_position", {}).catch(() => []),
        invoke<TaxRate[]>("fin_list_tax_rates", {}).catch(() => []),
        invoke<TaxConfig>("fin_get_tax_config", {}).catch(() => null),
        invoke<ItemBatch[]>("shop_list_all_active_batches", {}).catch(() => []),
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
          track_inventory?: number;
        }>>("shop_list_all_active_variants", {}).catch(() => []),
        invoke<any[]>("shop_list_staff", {}).catch(() => []),
        invoke<ShopCategory[]>("shop_list_categories", {}).catch(() => []),
        invoke<ShopCollection[]>("shop_list_collections", {}).catch(() => []),
        invoke<ShopUnit[]>("shop_list_units", {}).catch(() => []),
      ]);

      taxRates.value = Array.isArray(rates) ? rates : [];
      taxConfig.value = tConfig || null;
      allBatches.value = Array.isArray(batches) ? batches : [];
      staffList.value = Array.isArray(staff) ? staff : [];
      categories.value = Array.isArray(cats) ? cats : [];
      collections.value = Array.isArray(colls) ? colls : [];
      units.value = Array.isArray(uns) ? uns : [];

      if (!props.editInvoice?.value) {
        const savedStaffId = typeof localStorage !== "undefined" ? localStorage.getItem("bk-active-staff-id") : null;
        if (savedStaffId) {
          selectedStaffId.value = savedStaffId;
        }
      }

      const handleStaffChange = (e: any) => {
        if (!props.editInvoice?.value) {
          selectedStaffId.value = e.detail || null;
        }
      };
      if (typeof window !== "undefined") {
        window.addEventListener("bk-staff-changed", handleStaffChange);
        cleanup(() => {
          window.removeEventListener("bk-staff-changed", handleStaffChange);
        });
      }

      const variantList = Array.isArray(variants) ? variants : [];

      const bMap: Record<string, ItemBatch[]> = {};
      if (Array.isArray(batches)) {
        for (const b of batches) {
          if (!bMap[b.item_id]) bMap[b.item_id] = [];
          bMap[b.item_id].push(b);
        }
      }

      // Cross-link batches between parent item and its variants
      for (const v of variantList) {
        if ((!bMap[v.id] || bMap[v.id].length === 0) && bMap[v.item_id] && bMap[v.item_id].length > 0) {
          bMap[v.id] = [...bMap[v.item_id]];
        }
        if (bMap[v.id] && bMap[v.id].length > 0) {
          if (!bMap[v.item_id]) bMap[v.item_id] = [];
          for (const b of bMap[v.id]) {
            if (!bMap[v.item_id].some((existing) => existing.id === b.id)) {
              bMap[v.item_id].push(b);
            }
          }
        }
      }
      batchMap.value = bMap;

      const map: Record<string, number> = {};
      if (Array.isArray(positions)) {
        for (const p of positions) {
          if (p.item_id) {
            map[p.item_id] = (map[p.item_id] ?? 0) + (p.quantity_on_hand ?? p.qty_on_hand ?? 0);
          }
        }
      }

      for (const v of variantList) {
        if (map[v.id] === undefined && v.stock_qty !== undefined) {
          map[v.id] = v.stock_qty;
        }
      }
      stockMap.value = map;

      // Expand variants exactly matching NewBillModal
      const expandedItems: ShopItem[] = [];
      const rawItems = Array.isArray(items) ? items : [];
      for (const item of rawItems) {
        const itemVars = variantList.filter((v) => v.item_id === item.id);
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
              stock_qty: v.stock_qty ?? 0,
              track_inventory: v.track_inventory !== undefined ? v.track_inventory : item.track_inventory,
              discount_pct: v.discount_pct || item.discount_pct || 0,
              extra_discount: (v as any).extra_discount || item.extra_discount || 0,
              pack_size: (v as any).pack_size || item.pack_size,
              conversion_factor: (v as any).conversion_factor || item.conversion_factor,
              scheme_on: (v as any).scheme_on || item.scheme_on || 0,
              scheme_free: (v as any).scheme_free || item.scheme_free || 0,
              tax_rate_id: (v as any).tax_rate_id || item.tax_rate_id,
              is_taxable: (v as any).is_taxable ?? item.is_taxable,
              tax_inclusive: (v as any).tax_inclusive ?? item.tax_inclusive,
              parent_item_id: item.id,
            } as any);
          }
        } else {
          expandedItems.push(item);
        }
      }
      allItems.value = expandedItems;
      loaded.value = true;
    } catch (err) {
      console.error("[CustomNewBill] failed to load catalog:", err);
      errorMsg.value = "Failed to load products or tax rates";
    } finally {
      loading.value = false;
    }
  });

  // ── Filtered Catalog ────────────────────────────────────────────────────────
  const filteredItems = useComputed$(() => {
    const targetCatId = props.filterCategoryId || "cat_6";
    let list = allItems.value;
    if (targetCatId) {
      list = list.filter((i) =>
        i.category_id === targetCatId ||
        (targetCatId === "cat_6" &&
          (i.item_type === "physical" || !i.category_id || i.category_id === "cat_6") &&
          i.category_id !== "cat_28" &&
          i.category_id !== "cat_29")
      );
    }
    const q = query.value.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        (i.sku && i.sku.toLowerCase().includes(q)) ||
        ((i as any).barcode && (i as any).barcode.toLowerCase().includes(q))
    );
  });

  // ── Cart Actions ────────────────────────────────────────────────────────────
  const openBatchPickerForLine = $(async (lineIdx: number) => {
    const line = bill.value[lineIdx];
    if (!line) return;
    try {
      let batches = batchMap.value[line.item.id];
      const parentId = (line.item as any).parent_item_id || (line.item as any).item_id;
      if ((!batches || batches.length === 0) && parentId && batchMap.value[parentId]) {
        batches = batchMap.value[parentId];
      }
      if (batches === undefined || batches.length === 0) {
        batches = await invoke<ItemBatch[]>("shop_list_item_batches", { itemId: line.item.id }).catch(() => []);
        if ((!batches || batches.length === 0) && parentId) {
          const parentBatches = await invoke<ItemBatch[]>("shop_list_item_batches", { itemId: parentId }).catch(() => []);
          if (parentBatches && parentBatches.length > 0) {
            batches = parentBatches;
          }
        }
        if (batches && batches.length > 0) {
          batchMap.value = { ...batchMap.value, [line.item.id]: batches };
        }
      }
      batchPickerItem.value = line.item;
      batchPickerList.value = batches || [];
      batchPickerTargetLineIndex.value = lineIdx;
      batchPickerOpen.value = true;
    } catch (err) {
      console.warn("[CustomNewBill] Failed to load batches for line:", err);
    }
  });

  const selectBatchForBill = $((batch: ItemBatch) => {
    if (batchPickerTargetLineIndex.value !== null) {
      const idx = batchPickerTargetLineIndex.value;
      const copy = [...bill.value];
      if (copy[idx]) {
        copy[idx] = {
          ...copy[idx],
          batch,
        };
        bill.value = copy;
      }
    } else if (batchPickerItem.value) {
      const item = batchPickerItem.value;
      const existing = bill.value.findIndex((l) => l.item.id === item.id && l.batch?.id === batch.id);
      if (existing >= 0) {
        const copy = [...bill.value];
        const nextQty = copy[existing].qty + 1;
        copy[existing] = {
          ...copy[existing],
          qty: nextQty,
          free_qty: calcFreeQty(nextQty, copy[existing].item),
        };
        bill.value = copy;
      } else {
        const basePrice = item.unit_price || item.price || 0;
        bill.value = [
          ...bill.value,
          {
            item,
            qty: 1,
            free_qty: calcFreeQty(1, item),
            unit_price: basePrice,
            discount_pct: item.discount_pct || 0,
            extra_discount: (item as any).extra_discount || 0,
            batch,
          },
        ];
      }
    }
    batchPickerOpen.value = false;
    batchPickerItem.value = null;
    batchPickerTargetLineIndex.value = null;
  });

  const addItem = $(async (item: ShopItem) => {
    try {
      let batches = batchMap.value[item.id];
      const parentId = (item as any).parent_item_id || (item as any).item_id;
      if ((!batches || batches.length === 0) && parentId && batchMap.value[parentId]) {
        batches = batchMap.value[parentId];
      }
      if (batches === undefined || batches.length === 0) {
        batches = await invoke<ItemBatch[]>("shop_list_item_batches", { itemId: item.id }).catch(() => []);
        if ((!batches || batches.length === 0) && parentId) {
          const parentBatches = await invoke<ItemBatch[]>("shop_list_item_batches", { itemId: parentId }).catch(() => []);
          if (parentBatches && parentBatches.length > 0) {
            batches = parentBatches;
          }
        }
        if (batches && batches.length > 0) {
          batchMap.value = { ...batchMap.value, [item.id]: batches };
        }
      }

      if (batches && batches.length > 1) {
        // Multiple active batches -> prompt user to select batch
        batchPickerItem.value = item;
        batchPickerList.value = batches;
        batchPickerTargetLineIndex.value = null;
        batchPickerOpen.value = true;
        return;
      }

      const singleBatch = batches && batches.length === 1 ? batches[0] : null;
      const existingIdx = bill.value.findIndex((l) => l.item.id === item.id && (!singleBatch || l.batch?.id === singleBatch.id));
      if (existingIdx >= 0) {
        const copy = [...bill.value];
        const nextQty = copy[existingIdx].qty + 1;
        copy[existingIdx] = {
          ...copy[existingIdx],
          qty: nextQty,
          free_qty: calcFreeQty(nextQty, copy[existingIdx].item),
        };
        bill.value = copy;
        return;
      }

      const basePrice = item.unit_price || item.price || 0;
      const defaultDiscount = item.discount_pct || 0;
      const defaultExtra = (item as any).extra_discount || 0;

      bill.value = [
        ...bill.value,
        {
          item,
          qty: 1,
          free_qty: calcFreeQty(1, item),
          unit_price: basePrice,
          discount_pct: defaultDiscount,
          extra_discount: defaultExtra,
          batch: singleBatch,
        },
      ];
    } catch (err) {
      console.warn("[CustomNewBill] addItem batch error:", err);
    }
  });

  const handleProductSaved = $((savedItem: ModalShopItem) => {
    const exists = allItems.value.some((i) => i.id === savedItem.id);
    if (!exists) {
      allItems.value = [savedItem as unknown as ShopItem, ...allItems.value];
    } else {
      allItems.value = allItems.value.map((i) => (i.id === savedItem.id ? (savedItem as unknown as ShopItem) : i));
    }
    addItem(savedItem as unknown as ShopItem);
    showAddProductModal.value = false;
    editingProduct.value = null;
  });

  const removeLine = $((idx: number) => {
    const line = bill.value[idx];
    if (isEditMode.value && props.editInvoice?.value?.status !== "draft" && line && line.original_qty !== undefined && line.original_qty > 0) {
      // Confirmed bill modification: If not already 0, set to 0 (return all units). If already 0, restore to original_qty.
      const copy = [...bill.value];
      if (copy[idx].qty > 0) {
        copy[idx].qty = 0;
        copy[idx].free_qty = 0;
      } else {
        copy[idx].qty = copy[idx].original_qty || 1;
        copy[idx].free_qty = calcFreeQty(copy[idx].qty, copy[idx].item);
      }
      bill.value = copy;
    } else {
      bill.value = bill.value.filter((_, i) => i !== idx);
    }
  });

  const updateQty = $((idx: number, qty: number) => {
    const copy = [...bill.value];
    const isConfirmedEdit = isEditMode.value && props.editInvoice?.value?.status !== "draft";
    const minQty = isConfirmedEdit ? 0 : 1;
    const newQty = Math.max(minQty, isNaN(qty) ? minQty : qty);
    copy[idx].qty = newQty;
    copy[idx].free_qty = newQty === 0 ? 0 : calcFreeQty(newQty, copy[idx].item);
    bill.value = copy;
  });

  const updateFreeQty = $((idx: number, free: number) => {
    const copy = [...bill.value];
    copy[idx].free_qty = Math.max(0, free);
    bill.value = copy;
  });

  const updatePrice = $((idx: number, price: number) => {
    const copy = [...bill.value];
    copy[idx].unit_price = Math.max(0, price);
    bill.value = copy;
  });

  const updateDiscount = $((idx: number, disc: number) => {
    const copy = [...bill.value];
    copy[idx].discount_pct = Math.max(0, Math.min(100, disc));
    bill.value = copy;
  });

  const updateExtraDiscount = $((idx: number, extraDisc: number) => {
    const copy = [...bill.value];
    copy[idx].extra_discount = Math.max(0, Math.min(100, extraDisc));
    bill.value = copy;
  });

  // ── Accurate Calculations (matches NewBillModal & DemoBillGenerator) ─────────
  const computedLines = useComputed$(() => {
    const ratesList = taxRates.value;
    const cfg = taxConfig.value;

    return bill.value.map((line) => {
      const lineGross = line.unit_price * line.qty;
      const totalDiscPct = (line.discount_pct || 0) + (line.extra_discount || 0);
      const discAmt = totalDiscPct > 0 ? (lineGross * totalDiscPct) / 100 : 0;
      const taxable = Math.max(0, lineGross - discAmt);
      const rateAD = line.qty > 0 ? taxable / line.qty : (totalDiscPct > 0 ? line.unit_price * (1 - totalDiscPct / 100) : line.unit_price);

      // Tax rate lookup
      const tInfo = calcItemTaxRate(line.item, ratesList, cfg);
      const ratePct = tInfo.ratePct || 0;
      const isInclusive = cfg?.tax_mode === "global"
        ? (cfg?.tax_inclusive === 1)
        : (line.item.tax_inclusive === 1);

      let taxAmt = 0;
      if (ratePct > 0) {
        if (isInclusive) {
          const base = taxable / (1 + ratePct / 100);
          taxAmt = taxable - base;
        } else {
          taxAmt = (taxable * ratePct) / 100;
        }
      }

      const total = isInclusive ? taxable : (taxable + taxAmt);

      return {
        ...line,
        gross: lineGross,
        totalDiscPct,
        discAmt,
        taxable,
        rateAD,
        ratePct,
        taxAmt,
        isInclusive,
        total,
      };
    });
  });

  const summary = useComputed$(() => {
    const rawSubtotal = computedLines.value.reduce((s, l) => s + l.gross, 0);
    const sumLineDisc = computedLines.value.reduce((s, l) => s + l.discAmt, 0);
    const postItemSubtotal = Math.max(0, rawSubtotal - sumLineDisc);

    let billDisc = 0;
    if (orderDiscountMode.value === "flat") {
      billDisc = Math.min(postItemSubtotal, Math.max(0, orderDiscountAmt.value || 0));
    } else {
      const pct = Math.min(100, Math.max(0, orderDiscountPct.value || 0));
      billDisc = (postItemSubtotal * pct) / 100;
    }

    const netTaxable = Math.max(0, postItemSubtotal - billDisc);
    const sumTax = computedLines.value.reduce((s, l) => s + l.taxAmt, 0);

    // If items are exclusive, tax is added on top. If inclusive, tax is already inside netTaxable.
    const hasExclusive = computedLines.value.some((l) => !l.isInclusive && l.ratePct > 0);
    const netTotal = hasExclusive ? (netTaxable + sumTax) : netTaxable;

    const roundedTotal = Math.round(netTotal);
    const roundOff = Math.round((roundedTotal - netTotal) * 100) / 100;

    return {
      rawSubtotal,
      sumLineDisc,
      billDisc,
      totalDiscount: sumLineDisc + billDisc,
      netTaxable,
      sumTax,
      netTotal,
      roundedTotal,
      roundOff,
    };
  });

  // ── Checkout / Invoicing Flow ───────────────────────────────────────────────
  const handleCheckout = $(async (isPaid: boolean, invoiceStatus: "paid" | "unpaid" | "draft") => {
    if (bill.value.length === 0) {
      errorMsg.value = "Cart is empty. Add at least one item.";
      return;
    }

    submitting.value = true;
    errorMsg.value = null;

    try {
      const linesPayload = bill.value.map((l) => {
        const origQty = l.original_qty ?? (isEditMode.value && props.editInvoice?.value?.status !== "draft" ? l.qty : undefined);
        const retQty = origQty !== undefined ? Math.max(0, origQty - l.qty) : undefined;
        return {
          item_id: l.item.id,
          item_name: l.item.name,
          batch_id: l.batch?.id ?? null,
          qty: l.qty,
          free_qty: l.free_qty || 0,
          unit_price: l.unit_price,
          discount_pct: l.discount_pct || 0,
          extra_discount: l.extra_discount || 0,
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
            hsn_sac_code: l.item.hsn_sac_code || null,
            hsn: l.item.hsn_sac_code || null,
            batch_no: l.batch?.batch_no || null,
            expiry_date: l.batch?.expiry_date ? new Date(l.batch.expiry_date * 1000).toLocaleDateString("en-IN", { month: "2-digit", year: "2-digit" }) : null,
            mrp: l.batch?.mrp || l.item.default_mrp || 0,
            extra_discount: l.extra_discount || 0,
            discount2: l.extra_discount || 0,
            dis2: l.extra_discount || 0,
            discount_pct: l.discount_pct || 0,
            dis1: l.discount_pct || 0,
            original_qty: origQty,
            return_qty: retQty,
            billed_qty: l.qty,
          }),
        };
      });

      let invId = "";
      let invDocNumber = "";
      let invTotal = 0;

      if (isEditMode.value && props.editInvoice?.value) {
        const isDraftEdit = props.editInvoice.value.status === "draft";
        const updated = await invoke<{
          id: string;
          doc_number: string;
          grand_total: number;
          lines: unknown[];
        }>("shop_update_invoice", {
          data: {
            invoice_id: props.editInvoice.value.id,
            lines: linesPayload,
            channel: "wholesale",
            service_mode: "delivery",
            status: isDraftEdit ? (invoiceStatus === "draft" ? "draft" : "confirmed") : undefined,
            customer_id: pickedCustomer.value?.id ?? null,
            staff_id: selectedStaffId.value || undefined,
            sales_order_id: props.salesOrderId?.value || undefined,
            bill_discount_pct: orderDiscountPct.value > 0 ? orderDiscountPct.value : undefined,
            bill_discount_amt: orderDiscountAmt.value > 0 ? orderDiscountAmt.value : undefined,
            notes: [
              pickedCustomer.value ? `Customer: ${pickedCustomer.value.name}` : "Direct Counter Sale",
              billNotes.value.trim() ? billNotes.value.trim() : undefined,
              props.salesOrderId?.value ? `Sales Order: ${props.salesOrderId.value}` : undefined,
              "Custom Bill",
            ].filter(Boolean).join(" • "),
          },
        });

        invId = updated.id;
        invDocNumber = updated.doc_number;
        invTotal = updated.grand_total;

        if (isPaid && isDraftEdit) {
          await invoke("shop_record_payment", {
            data: {
              invoice_id: updated.id,
              amount: updated.grand_total,
              payment_mode: paymentMode.value,
              reference: `CUSTOM-${paymentMode.value.toUpperCase()}`,
              notes: `Paid via ${paymentMode.value.toUpperCase()} (Custom Bill)`,
            },
          });
        }
      } else {
        const created = await invoke<{
          id: string;
          doc_number: string;
          grand_total: number;
          lines: unknown[];
        }>("shop_create_invoice", {
          data: {
            lines: linesPayload,
            channel: "wholesale",
            service_mode: "delivery",
            status: invoiceStatus,
            customer_id: pickedCustomer.value?.id ?? null,
            staff_id: selectedStaffId.value || undefined,
            sales_order_id: props.salesOrderId?.value || undefined,
            bill_discount_pct: orderDiscountPct.value > 0 ? orderDiscountPct.value : undefined,
            bill_discount_amt: orderDiscountAmt.value > 0 ? orderDiscountAmt.value : undefined,
            notes: [
              pickedCustomer.value ? `Customer: ${pickedCustomer.value.name}` : "Direct Counter Sale",
              billNotes.value.trim() ? billNotes.value.trim() : undefined,
              props.salesOrderId?.value ? `Sales Order: ${props.salesOrderId.value}` : undefined,
              "Custom Bill",
            ].filter(Boolean).join(" • "),
          },
        });

        invId = created.id;
        invDocNumber = created.doc_number;
        invTotal = created.grand_total;

        if (isPaid && created?.id) {
          await invoke("shop_record_payment", {
            data: {
              invoice_id: created.id,
              amount: created.grand_total,
              payment_mode: paymentMode.value,
              reference: `CUSTOM-${paymentMode.value.toUpperCase()}`,
              notes: `Paid via ${paymentMode.value.toUpperCase()} (Custom Bill)`,
            },
          });
        }
      }

      if (props.salesOrderId) props.salesOrderId.value = null;
      if (props.prefillLines) props.prefillLines.value = [];
      if (props.editInvoice) props.editInvoice.value = null;

      props.open.value = false;
      if (props.onBilled$) {
        await props.onBilled$({
          invoiceId: invId,
          docNumber: invDocNumber,
          total: invTotal,
        });
      }
    } catch (err: any) {
      console.error("[CustomNewBill] checkout failed:", err);
      errorMsg.value = String(err?.message || err || "Checkout failed");
    } finally {
      submitting.value = false;
    }
  });

  return (
    <>
      <SlideOver
        open={props.open}
        title={
          isEditMode.value
            ? (props.editInvoice?.value?.status === "draft"
                ? `Edit Draft (${props.editInvoice?.value?.doc_number || ""})`
                : `Edit Invoice (${props.editInvoice?.value?.doc_number || ""})`)
            : props.salesOrderId?.value
              ? "Custom Bill — B2B Online Order"
              : "Custom Bill"
        }
        subtitle={
          isEditMode.value
            ? "Modify items, inline discounts, rates, or batches & update invoice"
            : pickedCustomer.value
              ? `Customer: ${pickedCustomer.value.name} — tap to view details`
              : "Wholesale custom billing with inline rates & discounts"
        }
        width="92vw"
        onClose$={$(() => {
          if (bill.value.length > 0 && !confirm(isEditMode.value ? "Discard unsaved invoice changes?" : "Discard current custom bill?")) return;
          props.open.value = false;
        })}
      >
        {/* ── Top Bar Staff Selector (before close cross icon) ── */}
        <div q:slot="header-actions">
          <ShopStaffSelector
            selectedStaffId={selectedStaffId}
            variant="top-bar"
          />
        </div>

        {/* Error Notification */}
        {errorMsg.value && (
          <div style={{ padding: "0.5rem 1rem", background: "rgba(239,68,68,0.12)", color: "#ef4444", fontSize: "0.8125rem", borderBottom: "1px solid rgba(239,68,68,0.25)" }}>
            {errorMsg.value}
          </div>
        )}

        <div class="cnb-layout">
          {/* ════════ LEFT PANE: PRODUCT CATALOG ════════ */}
          <div class="cnb-catalog-panel">
            {/* Search Bar, [+] Quick Add, & Stock Limit Toggle */}
            <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexShrink: 0, width: "100%", minWidth: 0, boxSizing: "border-box" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.4rem",
                  background: "var(--field-fill)",
                  border: "1px solid var(--border)",
                  borderRadius: "0.375rem",
                  padding: "0 0.6rem",
                  height: "2.1rem",
                  flex: 1,
                  minWidth: 0,
                  boxSizing: "border-box",
                }}
              >
                <LuSearch style="width:0.875rem;height:0.875rem;color:var(--text-secondary);flex-shrink:0;" />
                <input
                  type="text"
                  placeholder="Search products…"
                  value={query.value}
                  onInput$={(e) => { query.value = (e.target as HTMLInputElement).value; }}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    width: "100%",
                    background: "transparent",
                    border: "none",
                    outline: "none",
                    color: "var(--text-primary)",
                    fontSize: "0.8125rem",
                  }}
                />
              </div>

              {/* Quick Add Product [+] Button */}
              <button
                type="button"
                onClick$={$(() => {
                  editingProduct.value = null;
                  showAddProductModal.value = true;
                })}
                title="Create new product & add to cart (+)"
                style={{
                  height: "2.1rem",
                  width: "2.1rem",
                  minWidth: "2.1rem",
                  borderRadius: "0.375rem",
                  border: "1px solid var(--border)",
                  background: "var(--surface-3)",
                  color: "var(--text-primary)",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  padding: 0,
                  flexShrink: 0,
                  transition: "all 0.15s ease",
                }}
              >
                <LuPlus style={{ width: "0.95rem", height: "0.95rem" }} />
              </button>

              {/* Stock Limit Toggle */}
              <button
                type="button"
                onClick$={$(() => { enforceStockLimit.value = !enforceStockLimit.value; })}
                style={{
                  height: "2.1rem",
                  padding: "0 0.5rem",
                  borderRadius: "0.375rem",
                  border: "1px solid var(--border)",
                  background: enforceStockLimit.value ? "rgba(16,185,129,0.12)" : "var(--surface-3)",
                  color: enforceStockLimit.value ? "#10b981" : "var(--text-secondary)",
                  fontSize: "0.72rem",
                  fontWeight: "600",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.3rem",
                  whiteSpace: "nowrap",
                }}
              >
                <span
                  style={{
                    width: "0.45rem",
                    height: "0.45rem",
                    borderRadius: "50%",
                    background: enforceStockLimit.value ? "#10b981" : "#94a3b8",
                  }}
                />
                {enforceStockLimit.value ? "Limit" : "No Cap"}
              </button>
            </div>

            {/* Catalog Grid matching NewBillModal (clean cards with full rich details) */}
            {loading.value ? (
              <div style={{ padding: "2rem", textAlign: "center", color: "var(--text-secondary)", fontSize: "0.8125rem" }}>
                <LuLoader2 style="width:1.25rem;height:1.25rem;animation:spin 1s linear infinite;margin:0 auto 0.5rem;" />
                Loading products…
              </div>
            ) : filteredItems.value.length === 0 ? (
              <div style={{ padding: "2rem", textAlign: "center", color: "var(--text-secondary)", fontSize: "0.8125rem" }}>
                No products found.
              </div>
            ) : (
              <div class="cnb-item-grid">
                {filteredItems.value.map((item) => {
                  const isTracked = item.track_inventory === 1;
                  const stock = stockMap.value[item.id];
                  const isOut = enforceStockLimit.value && isTracked && stock !== undefined && stock <= 0;

                  return (
                    <div
                      key={item.id}
                      onClick$={$(() => addItem(item))}
                      class="cnb-item-card"
                      style={isOut ? { opacity: 0.5, cursor: "not-allowed" } : undefined}
                    >
                      {/* Low Stock Badge matching NewBillModal */}
                      {isTracked && stock !== undefined && (
                        <>
                          {stock <= 0 ? (
                            <span style={{ position: "absolute", top: "0.35rem", right: "0.35rem", background: "rgba(239,68,68,0.9)", color: "#fff", fontSize: "0.6rem", fontWeight: "700", borderRadius: "0.2rem", padding: "0.1rem 0.35rem", zIndex: 2 }}>
                              OUT
                            </span>
                          ) : stock <= 10 ? (
                            <span style={{ position: "absolute", top: "0.35rem", right: "0.35rem", background: "rgba(245,158,11,0.9)", color: "#fff", fontSize: "0.6rem", fontWeight: "700", borderRadius: "0.2rem", padding: "0.1rem 0.35rem", zIndex: 2 }}>
                              {stock} left
                            </span>
                          ) : null}
                        </>
                      )}

                      {/* Info matching NewBillModal (Name, Price, MRP, Dis, Extra, Scheme, Pack) */}
                      <div class="cnb-item-info">
                        <div
                          class="cnb-item-title"
                          title={item.name}
                          style={{ ...(stockMap.value[item.id] !== undefined && stockMap.value[item.id] <= 5 ? { paddingRight: "2.5rem" } : {}) }}
                        >
                          {item.name}
                        </div>

                        {/* Pricing & Discounts Display */}
                        <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: "0.15rem" }}>
                          <div style={{ display: "flex", alignItems: "baseline", gap: "0.35rem", flexWrap: "wrap" }}>
                            <span class="cnb-item-price-val">
                              {fmtMoney(item.price || item.unit_price || 0)}
                            </span>
                            {(item.default_mrp || 0) > (item.price || item.unit_price || 0) && (
                              <span style={{ fontSize: "0.6875rem", color: "var(--text-secondary)", textDecoration: "line-through" }}>
                                MRP {fmtMoney(item.default_mrp || 0)}
                              </span>
                            )}
                          </div>

                          {/* Discount badges below price */}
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

                      {/* [i] Info button at right bottom end on hover */}
                      <button
                        type="button"
                        class="cnb-card-info-btn"
                        onClick$={(e) => {
                          e.stopPropagation();
                          rateHistoryItemId.value = item.id;
                          rateHistoryItemName.value = item.name;
                          showRateHistory.value = true;
                        }}
                        title="View customer billing & price history [i]"
                      >
                        <LuInfo style={{ width: "0.8rem", height: "0.8rem" }} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* ════════ RIGHT PANE: 1-LINE TABLE BILLING EDITOR ════════ */}
          <div class="cnb-bill-panel">
            {/* Customer & Staff Area at top */}
            <div style={{ padding: "0.5rem 0.875rem", borderBottom: "1px solid var(--border)", background: "var(--surface-3)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                {pickedCustomer.value ? (
                  <div
                    onClick$={$(() => { showCustomerDetail.value = true; })}
                    style={{
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                    title="Click to view & edit customer details"
                  >
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                        <span style={{ fontWeight: "700", fontSize: "0.875rem", color: "var(--text-primary)" }}>
                          {pickedCustomer.value.name}
                        </span>
                        <span style={{ fontSize: "0.65rem", background: "rgba(59,130,246,0.15)", color: "#3b82f6", padding: "0.05rem 0.35rem", borderRadius: "0.25rem", fontWeight: "600" }}>
                          Customer
                        </span>
                      </div>
                      {(pickedCustomer.value.phone || pickedCustomer.value.email) && (
                        <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.1rem" }}>
                          {[pickedCustomer.value.phone, pickedCustomer.value.email].filter(Boolean).join(" • ")}
                        </div>
                      )}
                    </div>
                    <LuChevronRight style={{ width: "1rem", height: "1rem", color: "var(--text-secondary)" }} />
                  </div>
                ) : (
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
                      Direct Sale / Walk-in Customer
                    </span>
                    <button
                      type="button"
                      onClick$={$(() => { showCustPicker.value = true; })}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.35rem",
                        background: "var(--surface-2)",
                        border: "1px solid var(--border)",
                        borderRadius: "0.375rem",
                        padding: "0.3rem 0.65rem",
                        fontSize: "0.75rem",
                        fontWeight: "600",
                        color: "var(--text-primary)",
                        cursor: "pointer",
                      }}
                    >
                      <LuUser style={{ width: "0.75rem", height: "0.75rem" }} />
                      Select Customer
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* 1-Line Table of Items (matches DemoBillGenerator) */}
            <div class="cnb-table-container">
              {bill.value.length === 0 ? (
                <div style={{ padding: "4rem 2rem", textAlign: "center", color: "var(--text-secondary)", fontSize: "0.875rem" }}>
                  No items in bill yet.
                  <div style={{ fontSize: "0.75rem", marginTop: "0.35rem", opacity: 0.8 }}>
                    Click products in the left catalog to add them.
                  </div>
                </div>
              ) : (
                <table class="cnb-table">
                  <thead>
                    <tr>
                      <th style={{ width: "24%", textAlign: "left" }}>Item Description</th>
                      <th style={{ width: "13%", textAlign: "left" }}>Batch</th>
                      <th style={{ width: "7%", textAlign: "left" }}>Qty</th>
                      <th style={{ width: "7%", textAlign: "left" }}>Free</th>
                      <th style={{ width: "11%", textAlign: "left" }}>Rate (₹)</th>
                      <th style={{ width: "9%", textAlign: "left" }}>Disc 1 %</th>
                      <th style={{ width: "9%", textAlign: "left" }}>Dis 2 %</th>
                      <th style={{ width: "9%", textAlign: "left" }}>Rate AD</th>
                      <th style={{ width: "11%", textAlign: "left" }}>Net Total</th>
                      <th style={{ width: "4%", textAlign: "center" }} />
                    </tr>
                  </thead>
                  <tbody>
                    {bill.value.map((line, idx) => {
                      const cl = computedLines.value[idx];
                      const isConfirmedEdit = isEditMode.value && props.editInvoice?.value?.status !== "draft";
                      return (
                        <tr
                          key={`${line.item.id}-${idx}`}
                          style={{
                            background: line.qty === 0 ? "rgba(239,68,68,0.03)" : undefined,
                            opacity: line.qty === 0 ? 0.75 : 1,
                          }}
                        >
                          <td>
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.25rem" }}>
                              <div
                                style={{
                                  fontWeight: "600",
                                  fontSize: "0.75rem",
                                  color: line.qty === 0 ? "var(--text-secondary)" : "var(--text-primary)",
                                  textDecoration: line.qty === 0 ? "line-through" : "none",
                                  lineHeight: "1.2",
                                }}
                              >
                                {line.item.name}
                              </div>
                              <button
                                type="button"
                                class="cnb-row-info-btn"
                                onClick$={(e) => {
                                  e.stopPropagation();
                                  rateHistoryItemId.value = line.item.id;
                                  rateHistoryItemName.value = line.item.name;
                                  showRateHistory.value = true;
                                }}
                                title="View customer billing & price history [i]"
                              >
                                <LuInfo style={{ width: "0.75rem", height: "0.75rem" }} />
                              </button>
                            </div>
                            {line.item.pack_size && (
                              <div style={{ fontSize: "0.65rem", color: "var(--text-secondary)" }}>
                                Pack: {line.item.pack_size}
                              </div>
                            )}
                            {line.qty === 0 && (
                              <span style={{ fontSize: "0.625rem", color: "#ef4444", fontWeight: "700", background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.25)", borderRadius: "0.25rem", padding: "0.05rem 0.3rem", display: "inline-block", marginTop: "0.15rem" }}>
                                RETURNED ({line.original_qty ?? 0} UNITS)
                              </span>
                            )}
                            {line.original_qty !== undefined && line.qty > 0 && line.qty < line.original_qty && (
                              <span style={{ fontSize: "0.625rem", color: "#d97706", fontWeight: "600", background: "rgba(217,119,6,0.12)", border: "1px solid rgba(217,119,6,0.25)", borderRadius: "0.25rem", padding: "0.05rem 0.3rem", display: "inline-block", marginTop: "0.15rem" }}>
                                ORIG: {line.original_qty} (RET: {line.original_qty - line.qty})
                              </span>
                            )}
                          </td>
                          <td>
                            {line.batch ? (
                              <button
                                type="button"
                                onClick$={$(() => openBatchPickerForLine(idx))}
                                class="cnb-table-batch-btn active"
                                title="Click to switch batch"
                                style={{ display: "inline-flex", alignItems: "center", gap: "0.2rem" }}
                              >
                                <span>Batch: {line.batch.batch_no}</span>
                                {line.batch.expiry_date && (
                                  <span style={{ opacity: 0.85, fontSize: "0.65rem" }}>
                                    ({new Date(line.batch.expiry_date * 1000).toLocaleDateString("en-IN", { month: "2-digit", year: "2-digit" })})
                                  </span>
                                )}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick$={$(() => openBatchPickerForLine(idx))}
                                class="cnb-table-batch-btn"
                                title="Click to select batch"
                              >
                                + Batch
                              </button>
                            )}
                          </td>
                          <td>
                            <input
                              type="number"
                              min={isConfirmedEdit ? "0" : "1"}
                              class="cnb-table-input"
                              style={{
                                color: line.qty === 0 ? "#ef4444" : undefined,
                                textDecoration: line.qty === 0 ? "line-through" : "none",
                              }}
                              value={line.qty}
                              onInput$={(e) => updateQty(idx, parseInt((e.target as HTMLInputElement).value) || 0)}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              class="cnb-table-input"
                              value={line.free_qty}
                              onInput$={(e) => updateFreeQty(idx, parseInt((e.target as HTMLInputElement).value) || 0)}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              class="cnb-table-input"
                              style={{ fontWeight: "600" }}
                              value={line.unit_price}
                              onInput$={(e) => updatePrice(idx, parseFloat((e.target as HTMLInputElement).value) || 0)}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.5"
                              class="cnb-table-input"
                              style={{ color: "#10b981", fontWeight: "600" }}
                              value={line.discount_pct}
                              onInput$={(e) => updateDiscount(idx, parseFloat((e.target as HTMLInputElement).value) || 0)}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.5"
                              class="cnb-table-input"
                              value={line.extra_discount}
                              onInput$={(e) => updateExtraDiscount(idx, parseFloat((e.target as HTMLInputElement).value) || 0)}
                            />
                          </td>
                          <td style={{ color: line.qty === 0 ? "var(--text-secondary)" : "#3b82f6", fontWeight: "600", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", textDecoration: line.qty === 0 ? "line-through" : "none" }}>
                            ₹{cl ? cl.rateAD.toFixed(2) : "0.00"}
                          </td>
                          <td style={{ fontWeight: "700", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", color: line.qty === 0 ? "var(--text-secondary)" : "var(--text-primary)", textDecoration: line.qty === 0 ? "line-through" : "none" }}>
                            ₹{cl ? cl.total.toFixed(2) : "0.00"}
                          </td>
                          <td style={{ textAlign: "center" }}>
                            {line.qty === 0 ? (
                              <button
                                type="button"
                                onClick$={$(() => removeLine(idx))}
                                title="Restore Line"
                                style={{
                                  background: "rgba(59,130,246,0.1)",
                                  border: "1px solid rgba(59,130,246,0.25)",
                                  borderRadius: "0.25rem",
                                  color: "#3b82f6",
                                  cursor: "pointer",
                                  padding: "0.2rem 0.4rem",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "0.2rem",
                                  fontSize: "0.6875rem",
                                  fontWeight: "600",
                                }}
                              >
                                <LuRotateCcw style="width:0.75rem;height:0.75rem;" />
                                Restore
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick$={$(() => removeLine(idx))}
                                class="cnb-table-trash-btn"
                                title={isConfirmedEdit ? "Mark as returned (0 qty)" : "Remove Line"}
                              >
                                <LuTrash2 style="width:0.8rem;height:0.8rem;" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Bottom Summary & Checkout Panel */}
            <div style={{ borderTop: "1px solid var(--border)", background: "var(--surface-3)", padding: "0.75rem 1rem", display: "flex", flexDirection: "column", gap: "0.6rem" }}>
              {/* Extra Bill-Level Discount & Notes row */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1.5fr", gap: "0.75rem", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                  <span style={{ fontSize: "0.72rem", color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                    Bill Disc:
                  </span>
                  {/* Segmented Toggle for % | ₹ with high dark-mode contrast */}
                  <div class="cnb-toggle-wrap">
                    <button
                      type="button"
                      onClick$={$(() => { orderDiscountMode.value = "pct"; })}
                      class={["cnb-toggle-btn", orderDiscountMode.value === "pct" ? "active" : ""].join(" ")}
                    >
                      %
                    </button>
                    <button
                      type="button"
                      onClick$={$(() => { orderDiscountMode.value = "flat"; })}
                      class={["cnb-toggle-btn", orderDiscountMode.value === "flat" ? "active" : ""].join(" ")}
                    >
                      ₹
                    </button>
                  </div>
                  {orderDiscountMode.value === "pct" ? (
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      placeholder="0%"
                      value={orderDiscountPct.value}
                      onInput$={(e) => { orderDiscountPct.value = parseFloat((e.target as HTMLInputElement).value) || 0; }}
                      class="cnb-table-input"
                      style={{ width: "4rem" }}
                    />
                  ) : (
                    <input
                      type="number"
                      min="0"
                      step="1"
                      placeholder="₹0"
                      value={orderDiscountAmt.value}
                      onInput$={(e) => { orderDiscountAmt.value = parseFloat((e.target as HTMLInputElement).value) || 0; }}
                      class="cnb-table-input"
                      style={{ width: "4.5rem" }}
                    />
                  )}
                </div>

                <input
                  type="text"
                  placeholder="Order notes / po number / terms…"
                  value={billNotes.value}
                  onInput$={(e) => { billNotes.value = (e.target as HTMLInputElement).value; }}
                  class="cnb-table-input"
                  style={{ width: "100%" }}
                />
              </div>

              {/* Totals Breakdown */}
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: "0.5rem", borderTop: "1px dashed var(--border)", paddingTop: "0.5rem" }}>
                <div style={{ display: "flex", gap: "0.75rem", fontSize: "0.72rem", color: "var(--text-secondary)", flexWrap: "wrap" }}>
                  <span>Subtotal: <strong style={{ color: "var(--text-primary)" }}>{fmtMoney(summary.value.rawSubtotal)}</strong></span>
                  {summary.value.totalDiscount > 0 && (
                    <span>Discount: <strong style={{ color: "#10b981" }}>-{fmtMoney(summary.value.totalDiscount)}</strong></span>
                  )}
                  <span>Taxable: <strong style={{ color: "var(--text-primary)" }}>{fmtMoney(summary.value.netTaxable)}</strong></span>
                  <span>GST/Tax: <strong style={{ color: "var(--text-primary)" }}>{fmtMoney(summary.value.sumTax)}</strong></span>
                  {summary.value.roundOff !== 0 && (
                    <span>R.Off: <strong style={{ color: "var(--text-secondary)" }}>{summary.value.roundOff > 0 ? `+${summary.value.roundOff}` : summary.value.roundOff}</strong></span>
                  )}
                </div>

                <div style={{ display: "flex", alignItems: "baseline", gap: "0.4rem" }}>
                  <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", textTransform: "uppercase", fontWeight: "600" }}>Grand Total:</span>
                  <span style={{ fontSize: "1.25rem", fontWeight: "800", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                    {fmtMoney(summary.value.roundedTotal)}
                  </span>
                </div>
              </div>

              {/* Payment Mode Selector & Checkout Buttons */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem", flexWrap: "wrap", marginTop: "0.2rem" }}>
                {/* Segmented Toggle for Cash | UPI | Bank | Credit | Cheque */}
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                  <span style={{ fontSize: "0.72rem", color: "var(--text-secondary)" }}>Mode:</span>
                  <div class="cnb-toggle-wrap">
                    {[
                      { id: "cash", label: "Cash" },
                      { id: "upi", label: "UPI" },
                      { id: "bank", label: "Bank" },
                      { id: "credit", label: "Credit" },
                      { id: "cheque", label: "Cheque" },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick$={$(() => { paymentMode.value = m.id; })}
                        class={["cnb-toggle-btn", paymentMode.value === m.id ? "active" : ""].join(" ")}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Actions */}
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                  <button
                    type="button"
                    disabled={submitting.value || bill.value.length === 0}
                    onClick$={$(() => handleCheckout(false, "draft"))}
                    style={{
                      padding: "0.35rem 0.65rem",
                      borderRadius: "0.375rem",
                      border: "1px solid var(--border)",
                      background: "var(--surface-2)",
                      color: "var(--text-secondary)",
                      fontSize: "0.75rem",
                      fontWeight: "600",
                      cursor: bill.value.length === 0 ? "not-allowed" : "pointer",
                    }}
                  >
                    {isEditMode.value ? "Update Draft" : "Draft"}
                  </button>

                  <button
                    type="button"
                    disabled={submitting.value || bill.value.length === 0}
                    onClick$={$(() => handleCheckout(false, "unpaid"))}
                    style={{
                      padding: "0.35rem 0.75rem",
                      borderRadius: "0.375rem",
                      border: "1px solid rgba(245,158,11,0.3)",
                      background: "rgba(245,158,11,0.12)",
                      color: "#f59e0b",
                      fontSize: "0.75rem",
                      fontWeight: "600",
                      cursor: bill.value.length === 0 ? "not-allowed" : "pointer",
                    }}
                  >
                    {isEditMode.value ? "Update Unpaid" : "Unpaid / Credit"}
                  </button>

                  <button
                    type="button"
                    disabled={submitting.value || bill.value.length === 0}
                    onClick$={$(() => handleCheckout(true, "paid"))}
                    style={{
                      padding: "0.35rem 0.95rem",
                      borderRadius: "0.375rem",
                      border: "none",
                      background: "#10b981",
                      color: "#ffffff",
                      fontSize: "0.75rem",
                      fontWeight: "700",
                      cursor: bill.value.length === 0 ? "not-allowed" : "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.35rem",
                    }}
                  >
                    {submitting.value && (
                      <LuLoader2 style="width:0.875rem;height:0.875rem;animation:spin 1s linear infinite;" />
                    )}
                    {isEditMode.value ? "Update & Mark Paid" : "Mark as Paid"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </SlideOver>

      {/* ════════ Slide-Overs & Dialogs ════════ */}
      {/* Customer Picker */}
      <CustomerLookupSlideOver
        open={showCustPicker}
        customers={effectiveCustomers}
        zIndex={500}
        onPicked$={$((c: CustomerBasic) => {
          pickedCustomer.value = c;
        })}
        onCreated$={$((c: CustomerBasic) => {
          effectiveCustomers.value = [c, ...effectiveCustomers.value];
          pickedCustomer.value = c;
        })}
      />

      {/* Customer Detail & Management SlideOver (opens on clicking selected customer) */}
      <CustomerDetailSlideOver
        open={showCustomerDetail}
        customer={pickedCustomer}
        zIndex={500}
        onRemoveFromCart$={$(() => {
          pickedCustomer.value = null;
        })}
        onCustomerUpdated$={$((updated: CustomerBasic) => {
          pickedCustomer.value = updated;
        })}
      />

      {/* Batch selection popover / dialog (matches NewBillModal) */}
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
            zIndex: 1000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
          }}
          onClick$={$(() => {
            batchPickerOpen.value = false;
            batchPickerItem.value = null;
            batchPickerTargetLineIndex.value = null;
          })}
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
            onClick$={$((e: Event) => e.stopPropagation())}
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
                onClick$={$(() => {
                  batchPickerOpen.value = false;
                  batchPickerItem.value = null;
                  batchPickerTargetLineIndex.value = null;
                })}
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
                  const isSelected = batchPickerTargetLineIndex.value !== null && bill.value[batchPickerTargetLineIndex.value]?.batch?.id === batch.id;
                  return (
                    <div
                      key={batch.id}
                      onClick$={$(() => selectBatchForBill(batch))}
                      style={{
                        padding: "0.75rem",
                        background: isSelected ? "rgba(59,130,246,0.1)" : "var(--surface-2)",
                        border: `1px solid ${isSelected ? "var(--accent, #3b82f6)" : "var(--border)"}`,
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
                        onClick$={$(() => selectBatchForBill(batch))}
                        style={{
                          padding: "0.3rem 0.75rem",
                          background: isSelected ? "rgba(59,130,246,0.15)" : "var(--button-primary-bg, #3b82f6)",
                          color: isSelected ? "var(--accent, #3b82f6)" : "var(--button-primary-text, #ffffff)",
                          border: isSelected ? "1px solid var(--accent, #3b82f6)" : "none",
                          borderRadius: "0.375rem",
                          fontSize: "0.75rem",
                          fontWeight: "600",
                          cursor: "pointer",
                          flexShrink: 0,
                        }}
                      >
                        {isSelected ? "Selected" : "Select"}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Customer Item Rate & Invoicing History Modal */}
      <CustomerRateHistory
        open={showRateHistory}
        itemId={rateHistoryItemId}
        itemName={rateHistoryItemName.value}
        customerId={pickedCustomer.value?.id}
        customerName={pickedCustomer.value?.name}
      />

      {/* Quick Add Product SlideOver */}
      <AddProductModal
        open={showAddProductModal}
        editingItem={editingProduct}
        categories={categories}
        collections={collections}
        units={units}
        defaultCategoryId={props.filterCategoryId || "cat_6"}
        onSaved$={handleProductSaved}
      />
    </>
  );
});

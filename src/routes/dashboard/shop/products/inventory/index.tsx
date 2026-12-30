// src/routes/dashboard/shop/products/inventory/index.tsx
//
// Phase 2 — Stock Position + Movement History
//
// LAYOUT (top to bottom):
//   1. Stats cards (always visible)
//   2. Toolbar — search (left) | pill toggle | Receive Stock | Refresh (right)
//   3. Tab content
//
// POSITION tab: When does it show data?
//   • A row appears for every item that has at least one entry in shop_stock_ledger
//     (purchases, sales, adjustments, transfers).
//   • Zero-stock rows appear for items where track_inventory = 1 but NO ledger row exists.
//   • If you just set track_inventory = 1 on an item and never received stock → it appears
//     as a zero-stock row.
//   • If stock was received → it shows the live sum (qty_in - qty_out).
//   Currently empty = the warehouse JOIN is missing. Most likely the item was received but
//   the warehouse row doesn't exist in shop_warehouses. Use "Receive Stock" again.
//
// MOVEMENTS tab: lazy-loads 80 rows at a time with "Load More".
//
// IPC: shop_get_stock_position, shop_get_stock_ledger (limit, offset)

import {
  component$,
  useSignal,
  useContext,
  useVisibleTask$,
  useComputed$,
  useStylesScoped$,
  $,
} from "@builder.io/qwik";
import { useNavigate } from "@builder.io/qwik-city";
import {
  LuPlus,
  LuEye,
  LuPencil,
  LuBell,
  LuRefreshCw,
  LuSearch,
  LuChevronDown,
  LuCreditCard,
  LuBuilding2,
  LuPackage,
  LuWarehouse,
  LuActivity,
  LuX,
} from "@qwikest/icons/lucide";
import { invoke } from "@tauri-apps/api/core";
import { ReceiveStockSlideOver } from "~/components/shop/ReceiveStockSlideOver";
import { AdjustStockSlideOver } from "~/components/shop/AdjustStockSlideOver";
import { PurchaseInvoiceView } from "~/components/shop/PurchaseInvoiceView";
import { SetReorderAlertSlideOver } from "~/components/shop/SetReorderAlertSlideOver";
import { VendorLookupSlideOver, type VendorBasic } from "~/components/shop/VendorLookupSlideOver";
import { ProductsCtx, type StockPosition, type LedgerEntry, type Warehouse } from "../layout";
import { registerScrollUnpinListener } from "~/lib/table-sticky";

// ── Scoped styles — pill toggle matching ProductTabs ──────────────────────────

const STYLES = `
  .inv-stats-wrapper {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin-bottom: 1rem;
    box-sizing: border-box;
  }
  .inv-stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(125px, 1fr));
    gap: 0.75rem;
    width: 100%;
    box-sizing: border-box;
    align-items: stretch;
  }
  .inv-stat-card {
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    padding: 0.75rem 1rem;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    transition: all 0.15s ease;
    box-sizing: border-box;
  }
  .inv-stat-card.clickable {
    cursor: pointer;
  }
  .inv-stat-card.clickable:hover {
    border-color: var(--accent, #3b82f6);
    background: var(--surface-3);
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(0,0,0,0.06);
  }
  .inv-stat-card.warn {
    border-color: rgba(239,68,68,0.35);
  }
  .inv-toggle {
    display: flex;
    background: var(--surface-3);
    padding: 2px;
    border-radius: 0.5rem;
    height: 32px;
    box-sizing: border-box;
    align-items: center;
  }
  .inv-tab {
    padding: 0 0.875rem;
    border-radius: 0.375rem;
    font-size: 0.8125rem;
    font-weight: 500;
    display: flex;
    align-items: center;
    gap: 0.375rem;
    height: 100%;
    box-sizing: border-box;
    transition: background 0.15s, color 0.15s;
    border: none;
    cursor: pointer;
    white-space: nowrap;
  }
  .inv-tab.active  { background: var(--surface-2); color: var(--text-primary); box-shadow: 0 1px 3px rgba(0,0,0,0.12); }
  .inv-tab.inactive { background: transparent; color: var(--text-secondary); }
  .inv-tab.inactive:hover { color: var(--text-primary); }
  .inv-badge {
    background: var(--button-primary-bg, var(--accent));
    color: var(--button-primary-text);
    border-radius: 0.9rem;
    padding: 0 0.35rem;
    font-size: 0.65rem;
    font-weight: 700;
    min-width: 1rem;
    text-align: center;
    line-height: 1.4;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .inv-toolbar {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    margin-bottom: 1rem;
    flex-wrap: wrap;
  }
  .inv-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .inv-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    height: 2.25rem;
    padding: 0 0.875rem;
    border-radius: 0.375rem;
    font-size: 0.875rem;
    cursor: pointer;
    box-sizing: border-box;
    white-space: nowrap;
    transition: all 0.15s ease;
  }
  .inv-btn-primary {
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    border: none;
    font-weight: 600;
  }
  .inv-btn-secondary {
    background: var(--surface-2);
    color: var(--text-secondary);
    border: 1px solid var(--border);
    font-weight: 500;
  }
  .inv-btn-secondary:hover {
    background: var(--surface-3);
    color: var(--text-primary);
  }
  @media (max-width: 768px) {
    .inv-stats-grid {
      display: flex !important;
      flex-direction: row !important;
      flex-wrap: nowrap !important;
      position: relative !important;
      overflow-x: auto !important;
      scroll-snap-type: x mandatory !important;
      -webkit-overflow-scrolling: touch !important;
      gap: 0.75rem !important;
      padding: 0 !important;
      scrollbar-width: none !important;
      -ms-overflow-style: none !important;
      margin: 0 !important;
      width: 100% !important;
      box-sizing: border-box !important;
    }
    .inv-stats-grid::-webkit-scrollbar {
      display: none !important;
    }
    .inv-stat-card {
      width: calc((100% - 0.75rem) / 2) !important;
      min-width: calc((100% - 0.75rem) / 2) !important;
      max-width: calc((100% - 0.75rem) / 2) !important;
      flex: 0 0 calc((100% - 0.75rem) / 2) !important;
      flex-shrink: 0 !important;
      box-sizing: border-box !important;
    }
    .inv-stat-card:nth-child(2n + 1) {
      scroll-snap-align: start !important;
      scroll-snap-stop: always !important;
    }
    .inv-mobile-dots-indicator {
      display: flex !important;
    }
  }
  .inv-mobile-dots-indicator {
    display: none;
    justify-content: center;
    align-items: center;
    gap: 6px;
    margin-top: 0.25rem;
    width: 100%;
  }
  .inv-mobile-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--border, rgba(255, 255, 255, 0.2));
    border: none;
    padding: 0;
    cursor: pointer;
    transition: all 0.2s ease;
  }
  .inv-mobile-dot.active {
    width: 18px;
    border-radius: 3px;
    background: var(--accent, #3b82f6);
  }
  @media (max-width: 640px) {
    .inv-toolbar {
      flex-direction: column;
      align-items: stretch;
      gap: 0.5rem;
    }
    .inv-toggle {
      width: 100%;
      display: flex;
    }
    .inv-tab {
      flex: 1 1 0;
      justify-content: center;
      padding: 0 0.25rem;
      font-size: 0.75rem;
      gap: 0.25rem;
      min-width: 0;
      text-align: center;
    }
    .inv-badge {
      font-size: 0.625rem;
      padding: 0 0.25rem;
      min-width: 0.75rem;
    }
    .inv-actions {
      display: flex;
      width: 100%;
      gap: 0.375rem;
      align-items: center;
    }
    .inv-actions > .inv-btn {
      flex: 1 1 0;
      min-width: 0;
      padding: 0 0.35rem;
      font-size: 0.78125rem;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .inv-actions > .pb-refresh-btn {
      flex-shrink: 0;
    }
  }
  @keyframes pb-spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  .pb-refresh-btn {
    height: 2.25rem;
    width: 2.25rem;
    padding: 0;
    border-radius: 0.375rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    color: var(--text-secondary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: all 0.15s ease;
    flex-shrink: 0;
    box-sizing: border-box;
  }
  .pb-refresh-btn:hover:not(:disabled) {
    background: var(--surface-3);
    color: var(--text-primary);
    border-color: var(--border-hover, var(--border));
  }
  .pb-refresh-btn:disabled {
    opacity: 0.65;
    cursor: wait;
  }
  .pb-refresh-spinning {
    animation: pb-spin 0.75s linear infinite;
  }
  .pb-toolbar-filters {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    flex-wrap: wrap;
    flex: 1 1 auto;
    min-width: 0;
  }
  .pb-filter-search {
    position: relative;
    width: 12.5rem;
    min-width: 9.5rem;
    flex-shrink: 1;
  }
  .pb-filter-input {
    width: 100%;
    height: 2rem;
    padding: 0 0.6rem 0 1.85rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    color: var(--text-primary);
    font-size: 0.75rem;
    outline: none;
    box-sizing: border-box;
  }
  .pb-filter-input:focus {
    border-color: var(--accent, #3b82f6);
  }
  .pb-filter-btn {
    position: relative;
    display: inline-flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    flex-wrap: nowrap;
    height: 2rem;
    padding: 0 0.55rem;
    border-radius: 0.5rem;
    font-size: 0.75rem;
    font-weight: 500;
    cursor: pointer;
    box-sizing: border-box;
    white-space: nowrap;
    transition: all 0.15s ease;
    background: var(--surface-2);
    color: var(--text-secondary);
    border: 1px solid var(--border);
    gap: 0.3rem;
    min-width: 0;
    width: auto;
    overflow: hidden;
  }
  .pb-filter-btn:hover {
    background: var(--surface-3);
    color: var(--text-primary);
    border-color: var(--border-hover, var(--border));
  }
  .pb-filter-btn.active {
    border-color: var(--accent, #3b82f6);
    color: var(--text-primary);
  }
  .pb-filter-btn-label {
    display: inline-block;
    font-size: 0.75rem;
    color: var(--text-primary);
    font-weight: 500;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
    line-height: 1.2;
  }
  .pb-filter-chevron {
    margin-left: 0.1rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    color: var(--text-secondary);
    line-height: 1;
  }
  .pb-filter-overlay-select {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: pointer;
    z-index: 2;
  }
  @media (max-width: 768px) {
    .inv-wh-single-mobile {
      display: none !important;
    }
    .pb-toolbar-filters {
      width: 100%;
    }
    .pb-filter-search {
      flex: 1 1 140px;
      width: auto;
    }
  }
  .inv-table-row:hover {
    background: var(--surface-3, rgba(255, 255, 255, 0.04));
  }
  .inv-row-actions {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    justify-content: flex-end;
  }
  .inv-action-btn {
    padding: 0.375rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--text-secondary);
    transition: all 0.15s ease;
  }
  .inv-action-btn:hover {
    background: var(--surface-3);
    color: var(--text-primary);
    border-color: var(--accent, #3b82f6);
  }
  .inv-action-btn.view {
    padding: 0.375rem 0.625rem;
    gap: 0.35rem;
    font-size: 0.75rem;
    font-weight: 500;
  }
  .inv-pos-mobile-col {
    display: none;
  }
  .inv-action-col-th {
    width: 7.5rem;
  }
  .inv-table-row:hover .inv-sticky-actions {
    background: var(--surface-3, rgba(255, 255, 255, 0.04));
  }
  @media (max-width: 640px) {
    .inv-pos-mobile-col {
      display: table-cell;
    }
    .inv-pos-desktop-col {
      display: none;
    }
    .inv-view-label {
      display: none;
    }
    .inv-action-btn.view {
      padding: 0.375rem;
    }
    .inv-action-col-th {
      width: auto;
    }
    .inv-sticky-actions {
      position: sticky;
      right: 0;
      z-index: 2;
      background: var(--surface-2);
      box-shadow: inset 1px 0 0 var(--border);
      padding-left: 0.5rem !important;
      padding-right: 0.5rem !important;
    }
    thead .inv-sticky-actions {
      background: var(--surface-3);
      z-index: 3;
    }
    [data-scrolled="true"] .inv-sticky-actions,
    [data-scrolled="true"] thead .inv-sticky-actions {
      position: static !important;
      right: auto !important;
      box-shadow: none !important;
      background: transparent !important;
      padding-left: 0.75rem !important;
      padding-right: 0.75rem !important;
    }
    .inv-row-actions {
      gap: 0.35rem;
    }
  }
`;

const CHIP_TONES = {
  green: { bg: "rgba(16,185,129,0.12)", text: "#10b981", border: "rgba(16,185,129,0.3)" },
  amber: { bg: "rgba(245,158,11,0.12)", text: "#f59e0b", border: "rgba(245,158,11,0.3)" },
  red:   { bg: "rgba(239,68,68,0.12)",  text: "#ef4444", border: "rgba(239,68,68,0.3)" },
} as const;

const statusChipStyle = (tone: keyof typeof CHIP_TONES) => {
  const c = CHIP_TONES[tone];
  return {
    display: "inline-block",
    padding: "0.15rem 0.6rem",
    borderRadius: "9999px",
    fontSize: "0.75rem",
    fontWeight: 600,
    background: c.bg,
    color: c.text,
    border: `1px solid ${c.border}`,
    whiteSpace: "nowrap" as const,
  };
};

const renderStockStatusChip = (qtyOnHand: number, isLow?: boolean) =>
  qtyOnHand <= 0 ? (
    <span style={statusChipStyle("red")}>Out of stock</span>
  ) : isLow ? (
    <span style={statusChipStyle("amber")}>Low</span>
  ) : (
    <span style={statusChipStyle("green")}>OK</span>
  );

// ── Helpers ───────────────────────────────────────────────────────────────────

const PAGE = 80;
const fmt = (n: number) => (n % 1 === 0 ? String(n) : n.toFixed(2));
const fmtCur = (n: number) =>
  n === 0 ? "—" : `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (ts: number) => {
  if (!ts) return "—";
  const d = new Date(ts * 1000);
  return (
    d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) +
    " " + d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })
  );
};

const MV: Record<string, { label: string; color: string; bg: string }> = {
  purchase:       { label: "Purchase",     color: "#22c55e", bg: "rgba(34,197,94,0.1)"   },
  opening:        { label: "Opening",      color: "#6366f1", bg: "rgba(99,102,241,0.1)"  },
  sale:           { label: "Sale",         color: "#f59e0b", bg: "rgba(245,158,11,0.1)"  },
  adjustment:     { label: "Adjustment",   color: "#64748b", bg: "rgba(100,116,139,0.1)" },
  adjustment_in:  { label: "Adjustment",   color: "#64748b", bg: "rgba(100,116,139,0.1)" },
  adjustment_out: { label: "Adjustment",   color: "#64748b", bg: "rgba(100,116,139,0.1)" },
  transfer_in:    { label: "Transfer In",  color: "#06b6d4", bg: "rgba(6,182,212,0.1)"   },
  transfer_out:   { label: "Transfer Out", color: "#f97316", bg: "rgba(249,115,22,0.1)"  },
  return:         { label: "Return",       color: "#a855f7", bg: "rgba(168,85,247,0.1)"  },
};
const mv = (type: string) => MV[type] ?? { label: type, color: "var(--text-secondary)", bg: "var(--surface-3)" };

// ── Component ─────────────────────────────────────────────────────────────────

export interface GoodsReceiptSummary {
  id: string;
  doc_number: string;
  ref_number?: string;
  doc_date: number;
  vendor_bill_date?: number;
  status: string;
  subtotal: number;
  cash_discount_pct: number;
  cash_discount_amt: number;
  inward_expense: number;
  grand_total: number;
  amount_paid: number;
  amount_due: number;
  payment_method?: string;
  warehouse_id?: string;
  warehouse_name?: string;
  vendor_id?: string;
  vendor_name?: string;
  line_count: number;
  total_qty: number;
  notes?: string;
  created_at: number;
  updated_at?: number | null;
  user_id?: string | null;
  updated_by?: string | null;
  staff_id?: string | null;
  creator_name?: string | null;
  updater_name?: string | null;
  staff_name?: string | null;
  is_modified?: boolean | null;
  modified_at?: number | null;
  modified_by?: string | null;
}

function matchesSelectedWarehouse(
  rowWhId?: string | null,
  rowWhName?: string | null,
  whId?: string,
  whName?: string,
): boolean {
  if (!whId) return true;
  if (rowWhId) return rowWhId === whId;
  return Boolean(whName && rowWhName === whName);
}

export default component$(() => {
  useStylesScoped$(STYLES);

  const nav = useNavigate();
  const store      = useContext(ProductsCtx);
  const positions  = useSignal<StockPosition[]>(store.positions);
  const ledger     = useSignal<LedgerEntry[]>(store.ledger);
  const warehouses = useSignal<Warehouse[]>(store.warehouses);
  const receipts   = useSignal<GoodsReceiptSummary[]>([]);
  const loadingPos = useSignal(store.loading && store.positions.length === 0);
  const loadingLed = useSignal(store.loading && store.ledger.length === 0);
  const loadingReceipts = useSignal(false);
  const loadingMore = useSignal(false);
  const unitsOnHold = useSignal(0);
  const holdOrdersCount = useSignal(0);
  const loadingHold = useSignal(false);
  const hasMore    = useSignal(true);   // false once a page returns < PAGE rows
  const offset     = useSignal(0);
  const tab        = useSignal<"purchases" | "position" | "movements">("purchases");
  const search     = useSignal("");
  const warehouseFilter = useSignal("");
  const vendorFilter = useSignal("");
  const selectedFilterVendorName = useSignal<string | null>(null);
  const showVendorFilterLookup = useSignal(false);
  const payFilter = useSignal("all");
  const stockStatusFilter = useSignal("all");
  const movementTypeFilter = useSignal("all");
  const showReceive  = useSignal(false);
  const showAdjust   = useSignal(false);
  const showPurchaseInvoice = useSignal(false);
  const showAlert = useSignal(false);
  const alertItemId = useSignal<string | undefined>(undefined);
  const alertWarehouseId = useSignal<string | undefined>(undefined);
  const viewReceiptDocId = useSignal<string | null>(null);
  const editingReceipt = useSignal<any | null>(null);
  const adjustItemId   = useSignal("");
  const adjustItemName = useSignal("");
  const isRefreshing   = useSignal(false);
  const activeStatsSlide = useSignal(0);
  const statsGridRef = useSignal<HTMLDivElement>();
  const purchasesWrapRef = useSignal<HTMLDivElement>();
  const purchasesScrolled = useSignal(false);
  const touchStartX = useSignal<number | null>(null);
  const scrollToStatsSlide = $((index: number) => {
    const el = statsGridRef.value;
    if (!el) return;
    const card = el.children[index * 2] as HTMLElement | undefined;
    if (card) {
      el.scrollTo({ left: card.offsetLeft, behavior: "smooth" });
    }
    activeStatsSlide.value = index;
  });

  // Sync with store when store updates
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const sPos = track(() => store.positions);
    const sLed = track(() => store.ledger);
    const sWhs = track(() => store.warehouses);
    const sLoad = track(() => store.loading);

    if (sPos.length > 0) {
      positions.value = sPos;
      loadingPos.value = false;
    }
    if (sLed.length > 0) {
      ledger.value = sLed;
      loadingLed.value = false;
    }
    if (sWhs.length > 0) {
      warehouses.value = sWhs;
    }
    if (!sLoad) {
      loadingPos.value = false;
      loadingLed.value = false;
    }
  });

  // Unpin Purchases right action column immediately when user slides/scrolls horizontally on mobile
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track, cleanup }) => {
    const activeTab = track(() => tab.value);
    if (activeTab !== "purchases") {
      purchasesScrolled.value = false;
      return;
    }
    const off = registerScrollUnpinListener("data-inv-pur-scroll", (scrolled) => {
      if (purchasesScrolled.value !== scrolled) {
        purchasesScrolled.value = scrolled;
      }
    });
    cleanup(off);
  }, { strategy: "document-ready" });

  // ── Loaders ────────────────────────────────────────────────────────────

  const loadPosition = $(async () => {
    if (positions.value.length === 0) loadingPos.value = true;
    try {
      const res = await invoke<StockPosition[]>("shop_get_stock_position", {});
      positions.value = res;
      store.positions = res;
    } catch (e) {
      console.error("[Inventory] position failed:", e);
    } finally {
      loadingPos.value = false;
    }
  });

  const loadLedgerPage = $(async (reset: boolean) => {
    const off = reset ? 0 : offset.value;
    if (reset) {
      if (ledger.value.length === 0) loadingLed.value = true;
      hasMore.value    = true;
    } else {
      loadingMore.value = true;
    }
    try {
      const page = await invoke<LedgerEntry[]>("shop_get_stock_ledger", {
        limit: PAGE,
        offset: off,
      });
      if (reset) {
        ledger.value = page;
        store.ledger = page;
      } else {
        ledger.value = [...ledger.value, ...page];
        store.ledger = ledger.value;
      }
      offset.value    = off + page.length;
      hasMore.value   = page.length === PAGE;  // got a full page → probably more
    } catch (e) {
      console.error("[Inventory] ledger failed:", e);
    } finally {
      loadingLed.value  = false;
      loadingMore.value = false;
    }
  });

  const loadReceipts = $(async () => {
    loadingReceipts.value = true;
    try {
      const res = await invoke<GoodsReceiptSummary[]>("shop_list_goods_receipts", { limit: 100, offset: 0 });
      receipts.value = res;
    } catch (e) {
      console.error("[Inventory] loadReceipts failed:", e);
    } finally {
      loadingReceipts.value = false;
    }
  });

  const loadHoldStats = $(async () => {
    loadingHold.value = true;
    try {
      const stats = await invoke<{
        units_on_hold: number;
        pending_orders_count: number;
        total_hold_value: number;
      }>("shop_get_b2b_hold_stats");
      unitsOnHold.value = stats.units_on_hold || 0;
      holdOrdersCount.value = stats.pending_orders_count || 0;
    } catch (e) {
      console.warn("[Inventory] loadHoldStats fallback:", e);
      try {
        const orders = await invoke<any[]>("shop_list_sales_orders", { statusFilter: null, limit: 100, offset: 0 });
        const openOrders = (orders || []).filter(o => o.status !== "invoiced" && o.status !== "rejected" && o.status !== "cancelled");
        holdOrdersCount.value = openOrders.length;
      } catch {
        // ignore fallback errors
      }
    } finally {
      loadingHold.value = false;
    }
  });

  const reloadAll = $(async () => {
    isRefreshing.value = true;
    try {
      await Promise.all([
        loadPosition(),
        loadLedgerPage(true),
        loadReceipts(),
        loadHoldStats(),
        store.refresh(),
      ]);
    } finally {
      setTimeout(() => {
        isRefreshing.value = false;
      }, 350);
    }
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    if (positions.value.length === 0) loadPosition();
    if (ledger.value.length === 0) loadLedgerPage(true);
    if (warehouses.value.length === 0) {
      invoke<Warehouse[]>("shop_list_warehouses", {})
        .then((res) => {
          if (Array.isArray(res) && res.length > 0) {
            warehouses.value = res;
            store.warehouses = res;
          }
        })
        .catch(() => {});
    }
    loadReceipts();
    loadHoldStats();
  });

  // ── Computed ───────────────────────────────────────────────────────────

  const warehouseOptions = useComputed$(() => {
    return [...warehouses.value].sort((a, b) => {
      if (a.is_default !== b.is_default) return b.is_default - a.is_default;
      return a.name.localeCompare(b.name);
    });
  });

  const selectedWarehouseName = useComputed$(() => {
    if (!warehouseFilter.value) return "";
    return warehouses.value.find(w => w.id === warehouseFilter.value)?.name ?? "";
  });

  const filteredPos = useComputed$(() => {
    const q = search.value.toLowerCase().trim();
    const whId = warehouseFilter.value;
    const whName = selectedWarehouseName.value;
    const st = stockStatusFilter.value;
    return positions.value.filter(p => {
      if (!matchesSelectedWarehouse(p.warehouse_id, p.warehouse_name, whId, whName)) return false;
      if (st === "ok" && !(p.qty_on_hand > 0 && !p.is_low)) return false;
      if (st === "low" && !(p.qty_on_hand > 0 && p.is_low)) return false;
      if (st === "zero" && !(p.qty_on_hand <= 0)) return false;
      if (!q) return true;
      return (
        p.item_name.toLowerCase().includes(q) ||
        (p.sku ?? "").toLowerCase().includes(q) ||
        p.warehouse_name.toLowerCase().includes(q)
      );
    });
  });

  const filteredLed = useComputed$(() => {
    const q = search.value.toLowerCase().trim();
    const whId = warehouseFilter.value;
    const whName = selectedWarehouseName.value;
    const mt = movementTypeFilter.value;
    return ledger.value.filter(e => {
      if (!matchesSelectedWarehouse(e.warehouse_id, e.warehouse_name, whId, whName)) return false;
      if (mt !== "all") {
        if (mt === "adjustment") {
          if (!["adjustment", "adjustment_in", "adjustment_out"].includes(e.movement_type)) return false;
        } else if (mt === "transfer") {
          if (!["transfer_in", "transfer_out"].includes(e.movement_type)) return false;
        } else if (e.movement_type !== mt) {
          return false;
        }
      }
      if (!q) return true;
      return (
        e.item_name.toLowerCase().includes(q) ||
        (e.sku ?? "").toLowerCase().includes(q) ||
        e.warehouse_name.toLowerCase().includes(q) ||
        e.movement_type.toLowerCase().includes(q)
      );
    });
  });

  const filteredReceipts = useComputed$(() => {
    const q = search.value.toLowerCase().trim();
    const whId = warehouseFilter.value;
    const whName = selectedWarehouseName.value;
    const vId = vendorFilter.value;
    const vName = (selectedFilterVendorName.value || "").toLowerCase();
    const pf = payFilter.value;
    return receipts.value.filter(r => {
      if (!matchesSelectedWarehouse(r.warehouse_id, r.warehouse_name, whId, whName)) return false;
      if (vId) {
        const matchesId = r.vendor_id === vId;
        const matchesName = !r.vendor_id && vName && (r.vendor_name ?? "").toLowerCase() === vName;
        if (!matchesId && !matchesName) return false;
      }
      if (pf !== "all") {
        const isMod = r.status !== "draft" && r.status !== "cancelled" && Boolean(r.is_modified ?? (r.updated_at && r.created_at && r.updated_at > r.created_at + 10));
        if (pf === "paid" && !(r.status === "paid" || (r.grand_total > 0 && r.amount_due <= 0.005))) return false;
        if (pf === "partial" && !(r.status === "partial" || (r.amount_paid > 0.005 && r.amount_due > 0.005))) return false;
        if (pf === "unpaid" && !(r.status !== "cancelled" && r.status !== "paid" && r.amount_paid <= 0.005)) return false;
        if (pf === "modified" && !isMod) return false;
      }
      if (!q) return true;
      return (
        r.doc_number.toLowerCase().includes(q) ||
        (r.ref_number ?? "").toLowerCase().includes(q) ||
        (r.vendor_name ?? "").toLowerCase().includes(q) ||
        (r.warehouse_name ?? "").toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
      );
    });
  });

  const hasActiveFilter = useComputed$(() => {
    if (search.value.trim() || warehouseFilter.value) return true;
    if (tab.value === "purchases") return Boolean(vendorFilter.value || payFilter.value !== "all");
    if (tab.value === "position") return stockStatusFilter.value !== "all";
    return movementTypeFilter.value !== "all";
  });

  const totalSkus  = useComputed$(() => new Set(positions.value.map(p => p.item_id)).size);
  const totalUnits = useComputed$(() =>
    positions.value.reduce((s, p) => s + Math.max(0, p.qty_on_hand), 0)
  );
  const lowCount   = useComputed$(() => positions.value.filter(p => p.is_low).length);
  const zeroCount  = useComputed$(() => positions.value.filter(p => p.qty_on_hand <= 0).length);
  const stockValue = useComputed$(() =>
    ledger.value.reduce((s, e) => s + e.qty_in * e.unit_cost, 0)
  );

  // Today stats for cards & tab badges
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const todayTs = todayStart.getTime() / 1000;

  const todayMovements = useComputed$(() =>
    ledger.value.filter(e => e.created_at >= todayTs)
  );

  const todayPurchases = useComputed$(() =>
    receipts.value.filter(r => {
      const raw = r.doc_date || r.created_at || 0;
      const sec = raw > 20000000000 ? raw / 1000 : raw;
      return sec >= todayTs;
    })
  );
  const todayPurchasesTotal = useComputed$(() =>
    todayPurchases.value.reduce((s, r) => s + (r.grand_total || 0), 0)
  );

  const openAdjust = $((itemId: string, itemName: string) => {
    adjustItemId.value   = itemId;
    adjustItemName.value = itemName;
    showAdjust.value     = true;
  });

  // Standalone adjust — no prefill, user picks the item
  const openAdjustBlank = $(() => {
    adjustItemId.value   = "";
    adjustItemName.value = "";
    showAdjust.value     = true;
  });

  const openEditReceipt = $(async (r: GoodsReceiptSummary) => {
    try {
      const detail = await invoke<any>("shop_get_goods_receipt", { docId: r.id });
      editingReceipt.value = detail;
      showReceive.value = true;
    } catch (e) {
      console.error("[Inventory] openEditReceipt failed:", e);
    }
  });

  const openViewReceipt = $((r: GoodsReceiptSummary) => {
    viewReceiptDocId.value = r.id;
    showPurchaseInvoice.value = true;
  });

  const openAlert = $((itemId?: string, warehouseId?: string) => {
    alertItemId.value = itemId;
    alertWarehouseId.value = warehouseId;
    showAlert.value = true;
  });

  // ── Styles ─────────────────────────────────────────────────────────────

  const thL = { padding: "0.625rem 0.75rem", textAlign: "left"  as const, fontWeight: "600" as const, color: "var(--text-secondary)", fontSize: "0.75rem", textTransform: "uppercase" as const, letterSpacing: "0.04em", whiteSpace: "nowrap" as const };
  const thR = { ...thL, textAlign: "right" as const };

  return (
    <>
      <ReceiveStockSlideOver open={showReceive} editingDocument={editingReceipt} onSaved$={reloadAll} />
      <AdjustStockSlideOver  open={showAdjust}  prefillItemId={adjustItemId} prefillItemName={adjustItemName} onSaved$={reloadAll} />
      <PurchaseInvoiceView   open={showPurchaseInvoice} docId={viewReceiptDocId} onPaymentRecorded$={reloadAll} />
      <SetReorderAlertSlideOver
        open={showAlert}
        prefillItemId={alertItemId}
        prefillWarehouseId={alertWarehouseId}
        onSaved$={reloadAll}
      />
      <VendorLookupSlideOver
        open={showVendorFilterLookup}
        zIndex={100001}
        title="Filter by Vendor"
        subtitle="Select a vendor to show their purchase bills."
        allowAllOption
        hideAddVendor
        onPicked$={$((v: VendorBasic) => {
          vendorFilter.value = v.id;
          selectedFilterVendorName.value = v.name;
        })}
        onPickedAll$={$(() => {
          vendorFilter.value = "";
          selectedFilterVendorName.value = null;
        })}
      />

      {/* ── 1. Stats cards ─────────────────────────────────────────────────── */}
      <div class="inv-stats-wrapper">
        <div
          ref={statsGridRef}
          class="inv-stats-grid"
          onScroll$={(_, target) => {
            const maxScroll = Math.max(1, target.scrollWidth - target.clientWidth);
            const first = target.children[0] as HTMLElement | undefined;
            const third = target.children[2] as HTMLElement | undefined;
            const step = first && third ? Math.max(1, third.offsetLeft - first.offsetLeft) : (target.clientWidth || 1);
            const idx = target.scrollLeft >= maxScroll - 8
              ? 3
              : Math.min(3, Math.max(0, Math.round(target.scrollLeft / step)));
            if (activeStatsSlide.value !== idx) {
              activeStatsSlide.value = idx;
            }
          }}
        >
        {[
          { label: "Total SKUs",   value: String(totalSkus.value),    warn: false },
          { label: "Units on Hand", value: fmt(totalUnits.value),      warn: false },
          { label: "Stock Value",  value: fmtCur(stockValue.value),   warn: false, small: true },
          { label: "Low Stock",    value: String(lowCount.value),     warn: lowCount.value > 0 },
          { label: "Zero Stock",   value: String(zeroCount.value),    warn: zeroCount.value > 0 },
          {
            label: "Today's Inward",
            value: todayPurchasesTotal.value > 0 ? fmtCur(todayPurchasesTotal.value) : "—",
            sub: `${todayPurchases.value.length} purchase${todayPurchases.value.length !== 1 ? "s" : ""}`,
            warn: false,
            small: true,
          },
          {
            label: "Units on Hold",
            badge: "B2B Orders",
            value: loadingHold.value && unitsOnHold.value === 0 ? "—" : fmt(unitsOnHold.value),
            sub: `${holdOrdersCount.value} B2B order${holdOrdersCount.value !== 1 ? "s" : ""}`,
            warn: false,
            clickable: true,
            title: "Reserved units for pending B2B orders from Online Order Review (Click to view orders in Billing)",
            onClick$: $(() => nav("/dashboard/shop/products/billing/?tab=orders")),
          },
        ].map(c => (
          <div
            key={c.label}
            onClick$={c.onClick$}
            title={c.title}
            class={`inv-stat-card ${c.clickable ? "clickable" : ""} ${c.warn ? "warn" : ""}`}
          >
            <div>
              <div style={{ fontSize: c.small ? "1.125rem" : "1.5rem", fontWeight: "700", color: c.warn ? "var(--error)" : "var(--text-primary)", fontVariantNumeric: "tabular-nums", lineHeight: 1.2 }}>{c.value}</div>
              <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.2rem", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.25rem" }}>
                <span>{c.label}</span>
                {c.badge && (
                  <span style={{ fontSize: "0.625rem", background: "rgba(59,130,246,0.12)", color: "var(--accent, #3b82f6)", padding: "0.05rem 0.35rem", borderRadius: "0.25rem", fontWeight: "600", whiteSpace: "nowrap" }}>
                    {c.badge}
                  </span>
                )}
              </div>
            </div>
            {c.sub && (
              <div style={{ fontSize: "0.6875rem", color: "var(--text-secondary)", marginTop: "0.35rem", opacity: 0.85 }}>
                {c.sub}
              </div>
            )}
          </div>
        ))}
        </div>

        {/* Mobile Slide Indicator Dots */}
        <div class="inv-mobile-dots-indicator" role="tablist" aria-label="Inventory stats slides">
          {[0, 1, 2, 3].map((i) => (
            <button
              key={i}
              type="button"
              class={`inv-mobile-dot ${activeStatsSlide.value === i ? "active" : ""}`}
              onClick$={() => scrollToStatsSlide(i)}
              aria-label={`Go to slide ${i + 1}`}
              role="tab"
              aria-selected={activeStatsSlide.value === i}
            />
          ))}
        </div>
      </div>

      {/* ── 2. Toolbar: [Search + Dropdown Filters] -- [toggle] -- [Receive | Adjust | Refresh] ─── */}
      <div class="inv-toolbar">

        {/* Search & Billing-style Dropdown Filters */}
        <div class="pb-toolbar-filters">
          <div class="pb-filter-search">
            <LuSearch
              style={{
                position: "absolute",
                left: "0.55rem",
                top: "50%",
                transform: "translateY(-50%)",
                width: "0.8rem",
                height: "0.8rem",
                color: "var(--text-secondary)",
                pointerEvents: "none",
              }}
            />
            <input
              type="search"
              class="pb-filter-input"
              placeholder={tab.value === "purchases" ? "Bill #, vendor or warehouse…" : "Item, SKU or warehouse…"}
              value={search.value}
              onInput$={(e) => { search.value = (e.target as HTMLInputElement).value; }}
            />
          </div>

          {/* Purchases tab: Vendor Lookup button + Pay Status Dropdown (exact match to Billing page) */}
          {tab.value === "purchases" && (
            <>
              <button
                type="button"
                class={["pb-filter-btn", vendorFilter.value ? "active" : ""].join(" ")}
                style={{ maxWidth: "130px" }}
                onClick$={() => { showVendorFilterLookup.value = true; }}
                title={selectedFilterVendorName.value ? `Vendor: ${selectedFilterVendorName.value}` : "Filter by vendor"}
                aria-label="Filter by vendor"
              >
                <LuBuilding2 style={{ width: "0.8125rem", height: "0.8125rem", flexShrink: 0, color: "var(--text-secondary)" }} />
                <span class="pb-filter-btn-label">
                  {selectedFilterVendorName.value || "Vendor"}
                </span>
                <span class="pb-filter-chevron">
                  <LuChevronDown style={{ width: "0.75rem", height: "0.75rem" }} />
                </span>
              </button>

              <div
                class={["pb-filter-btn", payFilter.value !== "all" ? "active" : ""].join(" ")}
                style={{ maxWidth: "108px" }}
                title="Filter by payment status"
              >
                <LuCreditCard style={{ width: "0.8125rem", height: "0.8125rem", flexShrink: 0, color: "var(--text-secondary)" }} />
                <span class="pb-filter-btn-label">
                  {({
                    all: "All",
                    paid: "Paid",
                    partial: "Partial",
                    unpaid: "Unpaid",
                    modified: "Modified",
                  } as Record<string, string>)[payFilter.value] || "All"}
                </span>
                <span class="pb-filter-chevron">
                  <LuChevronDown style={{ width: "0.75rem", height: "0.75rem" }} />
                </span>
                <select
                  aria-label="Filter purchases by payment status"
                  value={payFilter.value}
                  class="pb-filter-overlay-select"
                  onChange$={(e) => { payFilter.value = (e.target as HTMLSelectElement).value; }}
                >
                  <option value="all" selected={payFilter.value === "all"}>All</option>
                  <option value="paid" selected={payFilter.value === "paid"}>Paid</option>
                  <option value="partial" selected={payFilter.value === "partial"}>Partial</option>
                  <option value="unpaid" selected={payFilter.value === "unpaid"}>Unpaid / Credit</option>
                  <option value="modified" selected={payFilter.value === "modified"}>Modified</option>
                </select>
              </div>
            </>
          )}

          {/* Position tab: Stock Status Dropdown */}
          {tab.value === "position" && (
            <div
              class={["pb-filter-btn", stockStatusFilter.value !== "all" ? "active" : ""].join(" ")}
              style={{ maxWidth: "118px" }}
              title="Filter by stock status"
            >
              <LuPackage style={{ width: "0.8125rem", height: "0.8125rem", flexShrink: 0, color: "var(--text-secondary)" }} />
              <span class="pb-filter-btn-label">
                {({
                  all: "All",
                  ok: "In Stock",
                  low: "Low Stock",
                  zero: "Out of Stock",
                } as Record<string, string>)[stockStatusFilter.value] || "All"}
              </span>
              <span class="pb-filter-chevron">
                <LuChevronDown style={{ width: "0.75rem", height: "0.75rem" }} />
              </span>
              <select
                aria-label="Filter position by stock status"
                value={stockStatusFilter.value}
                class="pb-filter-overlay-select"
                onChange$={(e) => { stockStatusFilter.value = (e.target as HTMLSelectElement).value; }}
              >
                <option value="all" selected={stockStatusFilter.value === "all"}>All</option>
                <option value="ok" selected={stockStatusFilter.value === "ok"}>In Stock (OK)</option>
                <option value="low" selected={stockStatusFilter.value === "low"}>Low Stock</option>
                <option value="zero" selected={stockStatusFilter.value === "zero"}>Out of Stock</option>
              </select>
            </div>
          )}

          {/* Movements tab: Movement Type Dropdown */}
          {tab.value === "movements" && (
            <div
              class={["pb-filter-btn", movementTypeFilter.value !== "all" ? "active" : ""].join(" ")}
              style={{ maxWidth: "118px" }}
              title="Filter by movement type"
            >
              <LuActivity style={{ width: "0.8125rem", height: "0.8125rem", flexShrink: 0, color: "var(--text-secondary)" }} />
              <span class="pb-filter-btn-label">
                {({
                  all: "All",
                  purchase: "Purchase",
                  sale: "Sale",
                  adjustment: "Adjustment",
                  opening: "Opening",
                  transfer: "Transfer",
                  return: "Return",
                } as Record<string, string>)[movementTypeFilter.value] || "All"}
              </span>
              <span class="pb-filter-chevron">
                <LuChevronDown style={{ width: "0.75rem", height: "0.75rem" }} />
              </span>
              <select
                aria-label="Filter movements by type"
                value={movementTypeFilter.value}
                class="pb-filter-overlay-select"
                onChange$={(e) => { movementTypeFilter.value = (e.target as HTMLSelectElement).value; }}
              >
                <option value="all" selected={movementTypeFilter.value === "all"}>All</option>
                <option value="purchase" selected={movementTypeFilter.value === "purchase"}>Purchase</option>
                <option value="sale" selected={movementTypeFilter.value === "sale"}>Sale</option>
                <option value="adjustment" selected={movementTypeFilter.value === "adjustment"}>Adjustment</option>
                <option value="opening" selected={movementTypeFilter.value === "opening"}>Opening</option>
                <option value="transfer" selected={movementTypeFilter.value === "transfer"}>Transfer</option>
                <option value="return" selected={movementTypeFilter.value === "return"}>Return</option>
              </select>
            </div>
          )}

          {/* Warehouse Dropdown (from shop_warehouses; hidden on mobile when <= 1 warehouse exists) */}
          {warehouseOptions.value.length > 0 && (
            <div
              class={[
                "pb-filter-btn",
                warehouseFilter.value ? "active" : "",
                warehouseOptions.value.length <= 1 && !warehouseFilter.value ? "inv-wh-single-mobile" : "",
              ].filter(Boolean).join(" ")}
              style={{ maxWidth: "130px" }}
              title={selectedWarehouseName.value ? `Warehouse: ${selectedWarehouseName.value}` : "Filter by warehouse"}
            >
              <LuWarehouse style={{ width: "0.8125rem", height: "0.8125rem", flexShrink: 0, color: "var(--text-secondary)" }} />
              <span class="pb-filter-btn-label">
                {selectedWarehouseName.value || "Warehouse"}
              </span>
              <span class="pb-filter-chevron">
                <LuChevronDown style={{ width: "0.75rem", height: "0.75rem" }} />
              </span>
              <select
                aria-label="Filter by warehouse"
                value={warehouseFilter.value}
                class="pb-filter-overlay-select"
                onChange$={(e) => { warehouseFilter.value = (e.target as HTMLSelectElement).value; }}
              >
                <option value="" selected={!warehouseFilter.value}>All Warehouses</option>
                {warehouseOptions.value.map(w => (
                  <option key={w.id} value={w.id} selected={warehouseFilter.value === w.id}>{w.name}</option>
                ))}
              </select>
            </div>
          )}

          {/* Clear active filters */}
          {hasActiveFilter.value && (
            <button
              type="button"
              onClick$={() => {
                search.value = "";
                warehouseFilter.value = "";
                vendorFilter.value = "";
                selectedFilterVendorName.value = null;
                payFilter.value = "all";
                stockStatusFilter.value = "all";
                movementTypeFilter.value = "all";
              }}
              class="pb-refresh-btn"
              style={{ width: "2rem", height: "2rem" }}
              title="Clear all filters"
              aria-label="Clear inventory filters"
            >
              <LuX style={{ width: "0.875rem", height: "0.875rem" }} />
            </button>
          )}
        </div>

        {/* 3 Toggle buttons — full width on mobile */}
        <div class="inv-toggle">
          <button type="button" class={`inv-tab ${tab.value === "purchases" ? "active" : "inactive"}`} onClick$={() => { tab.value = "purchases"; }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
            <span>Purchases</span>
            <span
              class="inv-badge"
              style={{
                background: todayPurchases.value.length > 0 ? "var(--button-primary-bg, var(--accent))" : "rgba(128,128,128,0.2)",
                color: todayPurchases.value.length > 0 ? "var(--button-primary-text)" : "var(--text-secondary)",
              }}
              title={`${todayPurchases.value.length} purchase${todayPurchases.value.length !== 1 ? "s" : ""} today`}
            >
              {todayPurchases.value.length}
            </span>
          </button>
          <button type="button" class={`inv-tab ${tab.value === "position" ? "active" : "inactive"}`} onClick$={() => { tab.value = "position"; }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>
            <span>Position</span>
          </button>
          <button type="button" class={`inv-tab ${tab.value === "movements" ? "active" : "inactive"}`} onClick$={() => { tab.value = "movements"; }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/></svg>
            <span>Movements</span>
            <span
              class="inv-badge"
              style={{
                background: todayMovements.value.length > 0 ? "var(--button-primary-bg, var(--accent))" : "rgba(128,128,128,0.2)",
                color: todayMovements.value.length > 0 ? "var(--button-primary-text)" : "var(--text-secondary)",
              }}
              title={`${todayMovements.value.length} movement${todayMovements.value.length !== 1 ? "s" : ""} today`}
            >
              {todayMovements.value.length}
            </span>
          </button>
        </div>

        {/* 3 Action buttons: Receive Stock | Adjust | Refresh — full width on mobile */}
        <div class="inv-actions">
          <button type="button" onClick$={() => { editingReceipt.value = null; showReceive.value = true; }} class="inv-btn inv-btn-primary">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            <span>Receive Stock</span>
          </button>

          <button type="button" onClick$={openAdjustBlank} class="inv-btn inv-btn-secondary">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            <span>Adjust</span>
          </button>

          <button
            type="button"
            onClick$={reloadAll}
            disabled={isRefreshing.value}
            class="pb-refresh-btn"
            title="Refresh inventory and movements"
            aria-label="Refresh inventory"
          >
            <LuRefreshCw
              style="width: 0.9375rem; height: 0.9375rem;"
              class={isRefreshing.value ? "pb-refresh-spinning" : ""}
            />
          </button>
        </div>
      </div>

      {/* ── 3a. POSITION tab ────────────────────────────────────────────────── */}
      {tab.value === "position" && (
        loadingPos.value ? (
          <div style={{ textAlign: "center", padding: "3rem 0", color: "var(--text-secondary)", fontSize: "0.875rem" }}>Loading stock position…</div>
        ) : filteredPos.value.length === 0 ? (
          <div style={{ textAlign: "center", padding: "4rem 0", color: "var(--text-secondary)" }}>
            <div style={{ fontSize: "2.5rem", marginBottom: "0.5rem" }}>📦</div>
            <div style={{ fontSize: "0.9375rem", fontWeight: "600", color: "var(--text-primary)", marginBottom: "0.375rem" }}>
              {hasActiveFilter.value ? "No matching stock items" : "No stock position yet"}
            </div>
            <div style={{ fontSize: "0.8125rem", maxWidth: "28rem", margin: "0 auto 0.75rem", lineHeight: 1.65 }}>
              {hasActiveFilter.value ? (
                "Try changing your search, stock status, or warehouse filter."
              ) : (
                <>
                  This tab shows data when:<br/>
                  • You click <strong>Receive Stock</strong> and add units → item appears with On Hand qty<br/>
                  • A product has <strong>Track Stock = ON</strong> and was received before<br/>
                  • A product with Track Stock = ON has zero movements → shows as <em>0 on hand</em>
                </>
              )}
            </div>
            {!hasActiveFilter.value && (
              <button type="button" onClick$={() => { showReceive.value = true; }}
                style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", background: "var(--button-primary-bg)", color: "var(--button-primary-text)", border: "none", borderRadius: "0.375rem", padding: "0 1.25rem", height: "2.5rem", fontSize: "0.9375rem", fontWeight: "600", cursor: "pointer" }}>
                Receive Stock Now
              </button>
            )}
          </div>
        ) : (
          <div key="pos-table-wrap" style={{ overflowX: "auto", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.5rem" }}>
            <table key="pos-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
              <thead key="pos-thead">
                <tr key="pos-head-row" style={{ background: "var(--surface-3)", borderBottom: "1px solid var(--border)" }}>
                  <th style={thL}>Item</th>
                  <th class="inv-pos-mobile-col" style={thR}>On Hand</th>
                  <th class="inv-pos-mobile-col" style={{ ...thL, textAlign: "center" }}>Status</th>
                  <th style={thL}>SKU</th>
                  <th style={thL}>Warehouse</th>
                  <th class="inv-pos-desktop-col" style={thR}>On Hand</th>
                  <th class="inv-pos-desktop-col" style={{ ...thL, textAlign: "center" }}>Status</th>
                  <th style={{ ...thL, width: "2.75rem", padding: "0.625rem 0.5rem" }} />
                </tr>
              </thead>
              <tbody>
                {filteredPos.value.map(pos => (
                  <tr key={`${pos.item_id}-${pos.warehouse_id}`} class="inv-table-row" style={{ borderBottom: "1px solid var(--border)", cursor: "pointer" }}
                    onClick$={$(() => openAdjust(pos.item_id, pos.item_name))}>
                    <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-primary)", fontWeight: "500" }}>{pos.item_name}</td>
                    <td class="inv-pos-mobile-col" style={{ padding: "0.625rem 0.875rem", textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: "700", whiteSpace: "nowrap", color: pos.qty_on_hand <= 0 ? "var(--error)" : "var(--text-primary)" }}>{fmt(pos.qty_on_hand)}</td>
                    <td class="inv-pos-mobile-col" style={{ padding: "0.625rem 0.875rem", textAlign: "center", whiteSpace: "nowrap" }}>
                      {renderStockStatusChip(pos.qty_on_hand, pos.is_low)}
                    </td>
                    <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)", fontFamily: "monospace", fontSize: "0.8125rem" }}>{pos.sku ?? "—"}</td>
                    <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)" }}>{pos.warehouse_name}</td>
                    <td class="inv-pos-desktop-col" style={{ padding: "0.625rem 0.875rem", textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: "700", color: pos.qty_on_hand <= 0 ? "var(--error)" : "var(--text-primary)" }}>{fmt(pos.qty_on_hand)}</td>
                    <td class="inv-pos-desktop-col" style={{ padding: "0.625rem 0.875rem", textAlign: "center" }}>
                      {renderStockStatusChip(pos.qty_on_hand, pos.is_low)}
                    </td>
                    <td style={{ padding: "0.625rem 0.75rem", textAlign: "center", whiteSpace: "nowrap" }}>
                      <div style={{ display: "inline-flex", gap: "0.35rem", alignItems: "center" }}>
                        <button
                          type="button"
                          onClick$={(e) => {
                            e.stopPropagation();
                            openAlert(pos.item_id, pos.warehouse_id);
                          }}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "1.75rem",
                            height: "1.75rem",
                            background: "transparent",
                            border: "1px solid var(--border)",
                            borderRadius: "0.375rem",
                            color: pos.reorder_min != null ? "var(--accent)" : "var(--text-secondary)",
                            cursor: "pointer",
                            padding: 0,
                            transition: "border-color 0.15s, color 0.15s",
                          }}
                          title={pos.reorder_min != null ? `Alert configured (Min: ${pos.reorder_min})` : "Set reorder alert"}
                        >
                          <LuBell style={{ width: "0.875rem", height: "0.875rem", strokeWidth: 2 }} />
                        </button>
                        <button
                          type="button"
                          onClick$={(e) => {
                            e.stopPropagation();
                            openAdjust(pos.item_id, pos.item_name);
                          }}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            width: "1.75rem",
                            height: "1.75rem",
                            background: "transparent",
                            border: "1px solid var(--border)",
                            borderRadius: "0.375rem",
                            color: "var(--text-secondary)",
                            cursor: "pointer",
                            padding: 0,
                            transition: "border-color 0.15s, color 0.15s",
                          }}
                          onMouseOver$={(e) => {
                            const el = e.currentTarget as HTMLElement;
                            el.style.borderColor = "var(--accent)";
                            el.style.color = "var(--accent)";
                          }}
                          onMouseOut$={(e) => {
                            const el = e.currentTarget as HTMLElement;
                            el.style.borderColor = "var(--border)";
                            el.style.color = "var(--text-secondary)";
                          }}
                          title="Adjust stock for this item"
                        >
                          <LuPlus style={{ width: "0.875rem", height: "0.875rem", strokeWidth: 2 }} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* ── 3b. MOVEMENTS tab ───────────────────────────────────────────────── */}
      {tab.value === "movements" && (
        loadingLed.value ? (
          <div style={{ textAlign: "center", padding: "3rem 0", color: "var(--text-secondary)", fontSize: "0.875rem" }}>Loading movements…</div>
        ) : filteredLed.value.length === 0 ? (
          <div style={{ textAlign: "center", padding: "4rem 0", color: "var(--text-secondary)" }}>
            <div style={{ fontSize: "2.5rem", marginBottom: "0.5rem" }}>📋</div>
            <div style={{ fontSize: "0.9375rem", fontWeight: "600", color: "var(--text-primary)", marginBottom: "0.375rem" }}>
              {hasActiveFilter.value ? "No matching movements" : "No movements yet"}
            </div>
            <div style={{ fontSize: "0.8125rem" }}>
              {hasActiveFilter.value ? "Try changing your search, type, or warehouse filter." : "Receive, adjust, or sell stock to see entries here."}
            </div>
          </div>
        ) : (
          <>
            <div key="mov-table-wrap" style={{ overflowX: "auto", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.5rem" }}>
              <table key="mov-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
                <thead key="mov-thead">
                  <tr key="mov-head-row" style={{ background: "var(--surface-3)", borderBottom: "1px solid var(--border)" }}>
                    <th style={thL}>Date</th>
                    <th style={thL}>Item</th>
                    <th style={thL}>Warehouse</th>
                    <th style={thL}>Type</th>
                    <th style={thR}>Qty In</th>
                    <th style={thR}>Qty Out</th>
                    <th style={thR}>Unit Cost</th>
                    <th style={thR}>Total Cost</th>
                    <th style={thR}>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLed.value.map(entry => {
                    const m = mv(entry.movement_type);
                    const isModBill = !!(entry.notes && (
                      entry.notes.includes("Modified Bill") ||
                      entry.notes.includes("Modified invoice") ||
                      entry.notes.toLowerCase().includes("modified")
                    ));
                    return (
                      <tr key={entry.id} style={{ borderBottom: "1px solid var(--border)" }}>
                        <td style={{ padding: "0.5rem 0.75rem", whiteSpace: "nowrap", color: "var(--text-secondary)", fontSize: "0.8rem" }}>{fmtDate(entry.created_at)}</td>
                        <td style={{ padding: "0.5rem 0.75rem", whiteSpace: "nowrap" }}>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                            <span style={{ fontWeight: "500", color: "var(--text-primary)" }}>{entry.item_name}</span>
                            {entry.sku && (
                              <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                                {entry.sku}
                              </span>
                            )}
                          </div>
                        </td>
                        <td style={{ padding: "0.5rem 0.75rem", color: "var(--text-secondary)", whiteSpace: "nowrap", fontSize: "0.8125rem" }}>{entry.warehouse_name}</td>
                        <td style={{ padding: "0.5rem 0.75rem" }}>
                          <div style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                            <span style={{ background: m.bg, color: m.color, border: `1px solid ${m.color}33`, borderRadius: "0.25rem", padding: "0.15rem 0.45rem", fontSize: "0.72rem", fontWeight: "700", whiteSpace: "nowrap" }}>{m.label}</span>
                            {isModBill && (
                              <span
                                style={{
                                  background: "transparent",
                                  color: "var(--text-secondary)",
                                  border: "1px solid var(--border)",
                                  borderRadius: "0.25rem",
                                  padding: "0.1rem 0.35rem",
                                  fontSize: "0.625rem",
                                  fontWeight: "700",
                                  whiteSpace: "nowrap",
                                  letterSpacing: "0.03em",
                                }}
                                title={entry.notes || "Stock movement via Modified Bill"}
                              >
                                MOD
                              </span>
                            )}
                          </div>
                          {entry.notes && (
                            <div style={{ fontSize: "0.7rem", color: "var(--text-secondary)", marginTop: "0.15rem", maxWidth: "240px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={entry.notes}>
                              {entry.notes}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: "0.5rem 0.75rem", fontVariantNumeric: "tabular-nums", fontWeight: "600", color: entry.qty_in > 0 ? "#22c55e" : "var(--text-secondary)", textAlign: "right" }}>
                          {entry.qty_in > 0 ? `+${fmt(entry.qty_in)}` : "—"}
                        </td>
                        <td style={{ padding: "0.5rem 0.75rem", fontVariantNumeric: "tabular-nums", fontWeight: "600", color: entry.qty_out > 0 ? "var(--error)" : "var(--text-secondary)", textAlign: "right" }}>
                          {entry.qty_out > 0 ? `-${fmt(entry.qty_out)}` : "—"}
                        </td>
                        <td style={{ padding: "0.5rem 0.75rem", fontVariantNumeric: "tabular-nums", color: "var(--text-secondary)", textAlign: "right", fontSize: "0.8125rem" }}>
                          {entry.unit_cost > 0 ? fmtCur(entry.unit_cost) : "—"}
                        </td>
                        <td style={{ padding: "0.5rem 0.75rem", fontVariantNumeric: "tabular-nums", fontWeight: "600", color: "var(--text-primary)", textAlign: "right" }}>
                          {entry.total_cost > 0 ? fmtCur(entry.total_cost) : "—"}
                        </td>
                        <td style={{ padding: "0.5rem 0.75rem", fontVariantNumeric: "tabular-nums", fontWeight: "700", color: entry.balance_after <= 0 ? "var(--error)" : "var(--text-primary)", textAlign: "right" }}>
                          {fmt(entry.balance_after)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Footer: count + load more */}
              <div style={{ padding: "0.75rem 0.875rem", borderTop: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem" }}>
                <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                  {filteredLed.value.length} movement{filteredLed.value.length !== 1 ? "s" : ""}{hasActiveFilter.value ? " (filtered)" : ""} · newest first
                </span>
                {hasMore.value && !search.value && (
                  <button type="button"
                    disabled={loadingMore.value}
                    onClick$={$(() => loadLedgerPage(false))}
                    style={{ display: "flex", alignItems: "center", gap: "0.35rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.375rem", padding: "0.35rem 0.875rem", fontSize: "0.8125rem", color: "var(--text-secondary)", cursor: loadingMore.value ? "not-allowed" : "pointer", fontWeight: "500" }}>
                    {loadingMore.value ? (
                      <>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style={{ animation: "spin 1s linear infinite" }}><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
                        Loading…
                      </>
                    ) : (
                      <>Load {PAGE} more</>
                    )}
                  </button>
                )}
              </div>
            </div>
          </>
        )
      )}

      {/* ── 3c. PURCHASES tab ───────────────────────────────────────────────── */}
      {tab.value === "purchases" && (
        loadingReceipts.value ? (
          <div style={{ textAlign: "center", padding: "3rem 0", color: "var(--text-secondary)", fontSize: "0.875rem" }}>Loading purchases…</div>
        ) : filteredReceipts.value.length === 0 ? (
          <div style={{ textAlign: "center", padding: "4rem 0", color: "var(--text-secondary)" }}>
            <div style={{ fontSize: "2.5rem", marginBottom: "0.5rem" }}>🧾</div>
            <div style={{ fontSize: "0.9375rem", fontWeight: "600", color: "var(--text-primary)", marginBottom: "0.375rem" }}>
              {hasActiveFilter.value ? "No matching purchase receipts" : "No purchase receipts yet"}
            </div>
            <div style={{ fontSize: "0.8125rem", maxWidth: "26rem", margin: "0 auto 0.75rem", lineHeight: 1.65 }}>
              {hasActiveFilter.value
                ? "Try changing your search, vendor, warehouse, or payment filter."
                : <>Click <strong>Receive Stock</strong> to log a vendor bill / purchase entry with rates, trade discounts, and tax slabs.</>}
            </div>
            {!hasActiveFilter.value && (
              <button
                type="button"
                onClick$={() => {
                  editingReceipt.value = null;
                  showReceive.value = true;
                }}
                style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", background: "var(--button-primary-bg)", color: "var(--button-primary-text)", border: "none", borderRadius: "0.375rem", padding: "0 1.25rem", height: "2.5rem", fontSize: "0.9375rem", fontWeight: "600", cursor: "pointer" }}
              >
                Receive Stock
              </button>
            )}
          </div>
        ) : (
          <div
            key="pur-table-wrap"
            ref={purchasesWrapRef}
            data-inv-pur-scroll="true"
            data-scrolled={purchasesScrolled.value ? "true" : "false"}
            onTouchStart$={(e) => {
              touchStartX.value = e.touches[0]?.clientX ?? null;
            }}
            onTouchMove$={(e, el) => {
              const x = e.touches[0]?.clientX;
              const movedLeft = touchStartX.value !== null && x !== undefined && touchStartX.value - x > 2;
              if (el.scrollLeft > 1 || movedLeft) {
                el.setAttribute("data-scrolled", "true");
                if (!purchasesScrolled.value) purchasesScrolled.value = true;
              }
            }}
            onTouchEnd$={(_, el) => {
              touchStartX.value = null;
              setTimeout(() => {
                const scrolled = el.scrollLeft > 1;
                el.setAttribute("data-scrolled", scrolled ? "true" : "false");
                purchasesScrolled.value = scrolled;
              }, 120);
            }}
            onWheel$={(e, el) => {
              if (Math.abs(e.deltaX) > 1 || el.scrollLeft > 1) {
                const scrolled = el.scrollLeft + e.deltaX > 1;
                el.setAttribute("data-scrolled", scrolled ? "true" : "false");
                if (purchasesScrolled.value !== scrolled) purchasesScrolled.value = scrolled;
              }
            }}
            style={{ overflowX: "auto", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.5rem" }}
          >
            <table key="pur-table" style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.875rem" }}>
              <thead key="pur-thead">
                <tr key="pur-head-row" style={{ background: "var(--surface-3)", borderBottom: "1px solid var(--border)" }}>
                  <th style={thL}>Receipt / Bill #</th>
                  <th style={thL}>Date</th>
                  <th style={thL}>Vendor / Supplier</th>
                  <th style={thL}>Warehouse</th>
                  <th style={thR}>Items / Qty</th>
                  <th style={thR}>Grand Total</th>
                  <th style={thR}>Paid</th>
                  <th style={thR}>Dues</th>
                  <th style={{ ...thL, textAlign: "center" }}>Status</th>
                  <th class={["inv-action-col-th", !purchasesScrolled.value ? "inv-sticky-actions" : ""].join(" ")} style={{ ...thL, textAlign: "center" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredReceipts.value.map(r => (
                  <tr
                    key={r.id}
                    class="inv-table-row"
                    style={{ borderBottom: "1px solid var(--border)", cursor: "pointer" }}
                    onClick$={() => openEditReceipt(r)}
                  >
                    <td style={{ padding: "0.625rem 0.875rem", whiteSpace: "nowrap" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                        <span style={{ fontWeight: "600", color: "var(--text-primary)", fontFamily: "monospace", fontSize: "0.8125rem", whiteSpace: "nowrap" }}>{r.doc_number}</span>
                        {r.status !== "draft" && r.status !== "cancelled" && (r.is_modified ?? (r.updated_at && r.created_at && r.updated_at > r.created_at + 10)) ? (
                          <span
                            style={{
                              fontSize: "0.625rem",
                              fontWeight: 700,
                              padding: "0.1rem 0.35rem",
                              borderRadius: "0.25rem",
                              background: "transparent",
                              color: "var(--text-secondary)",
                              border: "1px solid var(--border)",
                              letterSpacing: "0.02em",
                            }}
                            title="Modified Receipt"
                          >
                            MOD
                          </span>
                        ) : null}
                      </div>
                      {r.ref_number && (
                        <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                          Bill: {r.ref_number}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)", fontSize: "0.8125rem", whiteSpace: "nowrap" }}>
                      {fmtDate(r.vendor_bill_date || r.doc_date || r.created_at)}
                    </td>
                    <td
                      title={r.vendor_name || undefined}
                      style={{ padding: "0.625rem 0.875rem", color: "var(--text-primary)", fontWeight: "500", whiteSpace: "nowrap" }}
                    >
                      {r.vendor_name
                        ? r.vendor_name.length > 18
                          ? `${r.vendor_name.slice(0, 18)}...`
                          : r.vendor_name
                        : "—"}
                    </td>
                    <td style={{ padding: "0.625rem 0.875rem", color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                      {r.warehouse_name || "Main Warehouse"}
                    </td>
                    <td style={{ padding: "0.625rem 0.875rem", textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                      <span style={{ fontWeight: "600", color: "var(--text-primary)" }}>{r.line_count}</span>
                      <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginLeft: "0.25rem" }}>({r.total_qty} units)</span>
                    </td>
                    <td style={{ padding: "0.625rem 0.875rem", textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: "700", color: "var(--text-primary)", whiteSpace: "nowrap" }}>
                      ₹{r.grand_total.toFixed(2)}
                    </td>
                    <td style={{ padding: "0.625rem 0.875rem", textAlign: "right", fontVariantNumeric: "tabular-nums", color: r.amount_paid > 0 ? "#16a34a" : "var(--text-secondary)", whiteSpace: "nowrap" }}>
                      ₹{r.amount_paid.toFixed(2)}
                    </td>
                    {(() => {
                      const due = r.amount_due ?? Math.max(0, r.grand_total - r.amount_paid);
                      const hasDue = due > 0.005;
                      return (
                        <td style={{ padding: "0.625rem 0.875rem", textAlign: "right", fontVariantNumeric: "tabular-nums", fontWeight: hasDue ? "600" : undefined, color: hasDue ? "var(--error, #ef4444)" : "var(--text-secondary)", whiteSpace: "nowrap" }}>
                          {hasDue ? `₹${due.toFixed(2)}` : "—"}
                        </td>
                      );
                    })()}
                    <td style={{ padding: "0.625rem 0.875rem", textAlign: "center", whiteSpace: "nowrap" }}>
                      {r.status === "paid" ? (
                        <span style={statusChipStyle("green")}>Paid</span>
                      ) : r.status === "partial" ? (
                        <span style={statusChipStyle("amber")}>Partial</span>
                      ) : (
                        <span style={statusChipStyle("red")}>Unpaid / Credit</span>
                      )}
                    </td>
                    <td class={!purchasesScrolled.value ? "inv-sticky-actions" : undefined} style={{ padding: "0.625rem 0.75rem", textAlign: "right", whiteSpace: "nowrap" }}>
                      <div class="inv-row-actions">
                        <button
                          type="button"
                          class="inv-action-btn view"
                          title="View / Print Invoice"
                          aria-label="View / Print Invoice"
                          onClick$={(e) => {
                            e.stopPropagation();
                            openViewReceipt(r);
                          }}
                        >
                          <LuEye style={{ width: "1rem", height: "1rem" }} />
                          <span class="inv-view-label">View</span>
                        </button>
                        <button
                          type="button"
                          class="inv-action-btn"
                          title="Edit Purchase Receipt"
                          aria-label="Edit Purchase Receipt"
                          onClick$={(e) => {
                            e.stopPropagation();
                            openEditReceipt(r);
                          }}
                        >
                          <LuPencil style={{ width: "1rem", height: "1rem" }} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Footer: count */}
            <div style={{ padding: "0.75rem 0.875rem", borderTop: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem" }}>
              <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                {filteredReceipts.value.length} purchase receipt{filteredReceipts.value.length !== 1 ? "s" : ""}{hasActiveFilter.value ? " (filtered)" : ""} · newest first
              </span>
            </div>
          </div>
        )
      )}
    </>
  );
});

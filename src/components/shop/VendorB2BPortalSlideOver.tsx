// src/components/shop/VendorB2BPortalSlideOver.tsx
//
// In-app Supplier B2B Portal SlideOver (no external browser needed):
// - Talks directly to the supplier's origin /api/b2b/* JSON endpoints via Tauri Rust proxy
// - Tab 1: Order (Stock Limit / No Limit toggle, images, price + discount % + tax, themed qty steppers, full tax/discount summary)
// - Tab 2: Orders & Bills (orders + invoices, discount/tax breakdown, date-by-date payments, Print via PurchaseInvoiceView, Receive into Stock)
// - SlideOver-local cache per vendorId/docId so switching tabs or reopening never shows loading flicker

import {
  component$,
  useSignal,
  useStore,
  useComputed$,
  useTask$,
  useStylesScoped$,
  $,
  type Signal,
  type PropFunction,
} from "@builder.io/qwik";
import { invoke } from "@tauri-apps/api/core";
import {
  LuShoppingBag,
  LuFileText,
  LuRefreshCw,
  LuArrowLeft,
  LuPlus,
  LuMinus,
  LuCheckCircle2,
  LuSearch,
  LuPrinter,
  LuPackagePlus,
  LuChevronUp,
  LuChevronDown,
} from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import { fmtMoney } from "~/lib/fin-format";
import type { PurchaseInvoiceData } from "./PurchaseInvoiceView";

export interface PortalSeller {
  id: string;
  slug: string;
  title: string;
  origin?: string;
  currency?: string;
}

export interface PortalCustomer {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  credit_limit?: number;
  credit_used?: number;
  wallet_balance?: number;
}

export interface PortalTaxRate {
  id: string;
  name: string;
  rate_pct: number;
  is_default?: number;
}

export interface PortalItem {
  id: string;
  name: string;
  sku?: string | null;
  price: number;
  default_mrp?: number;
  discount_pct?: number;
  extra_discount?: number;
  pack_size?: string | null;
  scheme_on?: number;
  scheme_free?: number;
  media_url?: string | null;
  track_inventory?: number;
  total_stock?: number;
  tax_rate_id?: string | null;
  is_taxable?: number;
  tax_inclusive?: number;
}

export interface PortalDocSummary {
  id: string;
  doc_number: string;
  doc_date: number;
  doc_type: string;
  status: string;
  subtotal: number;
  discount_amt: number;
  tax_amount: number;
  grand_total: number;
  amount_paid: number;
  amount_due: number;
  created_at?: number;
  item_count: number;
  items_summary?: string;
  linked_invoice_id?: string | null;
  linked_invoice_number?: string | null;
}

export interface PortalDocDetail extends PortalDocSummary {
  payment_mode?: string | null;
  notes?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  lines: Array<{
    id: string;
    item_id?: string;
    description: string;
    qty: number;
    free_qty?: number;
    pack_size?: string;
    conversion_factor?: number;
    unit_price: number;
    mrp?: number;
    scheme_on?: number;
    scheme_free?: number;
    discount_pct?: number;
    tax_rate_pct?: number;
    tax_amount?: number;
    line_total: number;
    batch_no?: string;
    expiry_date?: string;
    resolved_hsn?: string;
    resolved_brand_name?: string;
  }>;
  payments?: Array<{
    id: string;
    amount: number;
    currency?: string;
    payment_mode: string;
    payment_date: number;
    reference?: string | null;
    notes?: string | null;
  }>;
}

interface CachedPortalPayload {
  seller: PortalSeller | null;
  customer: PortalCustomer | null;
  taxConfig: any;
  taxRates: PortalTaxRate[];
  items: PortalItem[];
  orders: PortalDocSummary[];
  invoices: PortalDocSummary[];
}

export interface VendorB2BPortalSlideOverProps {
  open: Signal<boolean>;
  vendorId: Signal<string>;
  vendorName: Signal<string>;
  vendorPhone?: Signal<string>;
  vendorEmail?: Signal<string>;
  onPrintDoc$: PropFunction<(receipt: PurchaseInvoiceData) => void>;
  onReceiveStock$: PropFunction<(doc: PortalDocDetail) => void>;
}

const SLIDEOVER_STYLES = `
  .vb2b-icon-btn {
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
    flex-shrink: 0;
  }
  .vb2b-icon-btn:hover:not(:disabled) {
    background: var(--surface-3);
    color: var(--text-primary);
    border-color: var(--accent, #3b82f6);
  }
  .vb2b-icon-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .vb2b-add-btn {
    height: 1.875rem;
    padding: 0 0.625rem;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--text-secondary);
    font-size: 0.75rem;
    font-weight: 600;
    transition: all 0.15s ease;
    flex-shrink: 0;
  }
  .vb2b-add-btn:hover:not(:disabled) {
    background: var(--surface-3);
    color: var(--text-primary);
    border-color: var(--accent, #3b82f6);
  }
  .vb2b-add-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .vb2b-qty-wrap {
    position: relative;
    display: inline-flex;
    align-items: center;
    width: 3.75rem;
    height: 1.875rem;
    background: var(--field-fill);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    box-sizing: border-box;
    overflow: hidden;
  }
  .vb2b-qty-wrap:focus-within {
    border-color: var(--accent, #3b82f6);
  }
  .vb2b-qty-inp {
    width: 100%;
    height: 100%;
    padding: 0 1.2rem 0 0.35rem;
    text-align: center;
    background: transparent;
    border: none;
    outline: none;
    color: var(--text-primary);
    font-size: 0.8125rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    -moz-appearance: textfield;
    appearance: textfield;
  }
  .vb2b-qty-inp::-webkit-outer-spin-button,
  .vb2b-qty-inp::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }
  .vb2b-qty-steps {
    position: absolute;
    right: 0.1rem;
    top: 0;
    bottom: 0;
    width: 1.1rem;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
  }
  .vb2b-qty-step {
    width: 100%;
    height: 0.8rem;
    padding: 0;
    border: none;
    background: transparent;
    color: var(--text-secondary);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
  }
  .vb2b-qty-step:hover:not(:disabled) {
    color: var(--text-primary);
  }
  .vb2b-qty-step:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
  .vb2b-limit-btn {
    height: 2.25rem;
    padding: 0 0.65rem;
    border-radius: 0.5rem;
    border: 1px solid var(--border);
    cursor: pointer;
    font-size: 0.75rem;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    white-space: nowrap;
    flex-shrink: 0;
    transition: all 0.15s ease;
  }
`;

const fmtDate = (ts?: number | null) => {
  if (!ts) return "—";
  const sec = ts > 20_000_000_000 ? Math.floor(ts / 1000) : ts;
  return new Date(sec * 1000).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

function resolveItemMediaUrl(raw?: string | null, sellerOrigin?: string): string | null {
  const val = (raw || "").trim();
  if (!val) return null;
  if (val.startsWith("http://") || val.startsWith("https://") || val.startsWith("data:")) {
    return val;
  }
  if (val.startsWith("/") && sellerOrigin) {
    return `${sellerOrigin.replace(/\/$/, "")}${val}`;
  }
  return val;
}

function calcPortalItemTax(
  item: PortalItem,
  taxRates: PortalTaxRate[],
  taxConfig: any
): { ratePct: number; isInclusive: boolean } {
  if (item.is_taxable === 0) return { ratePct: 0, isInclusive: false };
  const isInclusive =
    taxConfig?.tax_mode === "global"
      ? Number(taxConfig?.tax_inclusive) === 1
      : Number(item.tax_inclusive) === 1;

  if (taxConfig?.tax_mode === "global") {
    return { ratePct: Number(taxConfig?.global_tax_rate) || 0, isInclusive };
  }
  if (item.tax_rate_id) {
    const matched = taxRates.find((r) => r.id === item.tax_rate_id);
    if (matched) return { ratePct: Number(matched.rate_pct) || 0, isInclusive };
  }
  const def = taxRates.find((r) => Number(r.is_default) === 1);
  if (def) return { ratePct: Number(def.rate_pct) || 0, isInclusive };
  if (taxConfig?.global_tax_rate) {
    return { ratePct: Number(taxConfig.global_tax_rate) || 0, isInclusive };
  }
  return { ratePct: 0, isInclusive };
}

export function portalDocToPurchaseReceipt(
  doc: PortalDocDetail,
  meta: {
    vendorId: string;
    vendorName: string;
    vendorPhone?: string;
    vendorEmail?: string;
  }
): PurchaseInvoiceData {
  return {
    id: `b2b-${doc.id}`,
    doc_number: doc.doc_number,
    ref_number: doc.doc_number,
    doc_date: doc.doc_date || doc.created_at || Math.floor(Date.now() / 1000),
    vendor_bill_date: doc.doc_date || doc.created_at || undefined,
    status: doc.status || "confirmed",
    subtotal: Number(doc.subtotal || 0),
    cash_discount_amt: Number(doc.discount_amt || 0),
    grand_total: Number(doc.grand_total || 0),
    amount_paid: Number(doc.amount_paid || 0),
    amount_due: Number(doc.amount_due || 0),
    payment_method: doc.payment_mode || (doc.amount_due > 0 ? "credit" : "cash"),
    vendor_id: meta.vendorId,
    vendor_name: meta.vendorName,
    vendor_phone: meta.vendorPhone || null,
    vendor_email: meta.vendorEmail || null,
    line_count: doc.lines.length,
    total_qty: doc.lines.reduce((s, l) => s + Number(l.qty || 0) + Number(l.free_qty || 0), 0),
    notes: doc.notes || null,
    created_at: doc.created_at || doc.doc_date,
    lines: doc.lines.map((ln) => ({
      id: ln.id,
      item_id: ln.item_id || "",
      item_name: ln.description || "Item",
      qty: Number(ln.qty || 0),
      free_qty: ln.free_qty || 0,
      cost: Number(ln.unit_price || 0),
      unit_price: Number(ln.unit_price || 0),
      mrp: ln.mrp || undefined,
      pack_size: ln.pack_size || null,
      conversion_factor: ln.conversion_factor || 1,
      scheme_on: ln.scheme_on || undefined,
      scheme_free: ln.scheme_free || undefined,
      batch_no: ln.batch_no || null,
      expiry_date: ln.expiry_date || null,
      pricing_snapshot: JSON.stringify({
        rate: Number(ln.unit_price || 0),
        discount: Number(ln.discount_pct || 0),
        discount2: 0,
        tax: Number(ln.tax_rate_pct || 0),
        tax_code: "",
      }),
      line_total: Number(ln.line_total || 0),
      hsn_sac_code: ln.resolved_hsn || null,
      brand_name: ln.resolved_brand_name || null,
    })),
    payments: (doc.payments || []).map((p) => ({
      id: p.id,
      amount: Number(p.amount || 0),
      currency: p.currency || "INR",
      payment_mode: p.payment_mode || "cash",
      reference: p.reference || null,
      payment_date: p.payment_date || doc.doc_date || 0,
      notes: p.notes || null,
    })),
  };
}

export const VendorB2BPortalSlideOver = component$<VendorB2BPortalSlideOverProps>(
  ({ open, vendorId, vendorName, vendorPhone, vendorEmail, onPrintDoc$, onReceiveStock$ }) => {
    useStylesScoped$(SLIDEOVER_STYLES);

    const activeTab = useSignal<"catalog" | "history">("catalog");
    const loading = useSignal(false);
    const refreshing = useSignal(false);
    const error = useSignal<string | null>(null);
    const search = useSignal("");
    const enforceStockLimit = useSignal(false);

    const seller = useSignal<PortalSeller | null>(null);
    const customer = useSignal<PortalCustomer | null>(null);
    const taxConfig = useSignal<any>(null);
    const taxRates = useSignal<PortalTaxRate[]>([]);
    const items = useSignal<PortalItem[]>([]);
    const orders = useSignal<PortalDocSummary[]>([]);
    const invoices = useSignal<PortalDocSummary[]>([]);

    // Local session caches inside the SlideOver (NOT global context)
    const portalCache = useStore<Record<string, CachedPortalPayload>>({});
    const docCache = useStore<Record<string, PortalDocDetail>>({});

    // Track failed image URLs to swap cleanly to initial badge
    const failedImgIds = useSignal<Record<string, boolean>>({});

    // Map itemId -> qty
    const cartQty = useSignal<Record<string, number>>({});
    const orderNotes = useSignal("");
    const submitting = useSignal(false);
    const orderSuccess = useSignal<{ orderNumber: string; total: number } | null>(null);

    // Nested Document Detail View
    const selectedDoc = useSignal<PortalDocDetail | null>(null);
    const docLoading = useSignal(false);
    const actionBusyDocId = useSignal<string | null>(null);

    const loadPortal = $(async (vid: string, silent = false) => {
      if (!vid) return;
      const hasCached = Boolean(portalCache[vid]);
      if (!hasCached && !silent) {
        loading.value = true;
      } else {
        refreshing.value = true;
      }
      error.value = null;
      try {
        const res = await invoke<{
          seller: PortalSeller;
          customer: PortalCustomer;
          taxConfig?: any;
          taxRates?: PortalTaxRate[];
          items: PortalItem[];
          orders: PortalDocSummary[];
          invoices: PortalDocSummary[];
        }>("shop_fetch_vendor_b2b_portal", { vendorId: vid });
        const payload: CachedPortalPayload = {
          seller: res.seller || null,
          customer: res.customer || null,
          taxConfig: res.taxConfig || null,
          taxRates: Array.isArray(res.taxRates) ? res.taxRates : [],
          items: Array.isArray(res.items) ? res.items : [],
          orders: Array.isArray(res.orders) ? res.orders : [],
          invoices: Array.isArray(res.invoices) ? res.invoices : [],
        };
        portalCache[vid] = payload;
        if (vendorId.value === vid) {
          seller.value = payload.seller;
          customer.value = payload.customer;
          taxConfig.value = payload.taxConfig;
          taxRates.value = payload.taxRates;
          items.value = payload.items;
          orders.value = payload.orders;
          invoices.value = payload.invoices;
        }
      } catch (e: any) {
        if (!hasCached) {
          error.value = String(e || "Failed to connect to vendor B2B portal.");
        }
      } finally {
        loading.value = false;
        refreshing.value = false;
      }
    });

    const lastLoadedVendor = useSignal<string>("");

    useTask$(({ track }) => {
      const isOpen = track(() => open.value);
      const vid = track(() => vendorId.value);
      if (!isOpen || !vid) return;

      const cached = portalCache[vid];
      if (cached) {
        seller.value = cached.seller;
        customer.value = cached.customer;
        taxConfig.value = cached.taxConfig;
        taxRates.value = cached.taxRates;
        items.value = cached.items;
        orders.value = cached.orders;
        invoices.value = cached.invoices;
        loading.value = false;
      } else if (lastLoadedVendor.value !== vid) {
        seller.value = null;
        customer.value = null;
        taxConfig.value = null;
        taxRates.value = [];
        items.value = [];
        orders.value = [];
        invoices.value = [];
      }

      if (lastLoadedVendor.value !== vid) {
        cartQty.value = {};
        orderNotes.value = "";
        orderSuccess.value = null;
        selectedDoc.value = null;
        search.value = "";
        activeTab.value = "catalog";
        failedImgIds.value = {};
        lastLoadedVendor.value = vid;
      }

      // First load blocks only if nothing is cached; repeat opens refresh silently without spinner
      loadPortal(vid, Boolean(cached));
    });

    const currency = useComputed$(() => seller.value?.currency || "INR");

    const filteredItems = useComputed$(() => {
      const q = search.value.trim().toLowerCase();
      return items.value.filter((it) => {
        if (enforceStockLimit.value && it.track_inventory === 1 && (it.total_stock ?? 0) <= 0) {
          return false;
        }
        if (!q) return true;
        return (
          it.name.toLowerCase().includes(q) ||
          (it.sku || "").toLowerCase().includes(q) ||
          (it.pack_size || "").toLowerCase().includes(q)
        );
      });
    });

    const allDocs = useComputed$(() => {
      const merged = [
        ...orders.value.map((o) => ({ ...o, _kind: "order" as const })),
        ...invoices.value.map((inv) => ({ ...inv, _kind: "invoice" as const })),
      ];
      return merged.sort((a, b) => (b.doc_date || b.created_at || 0) - (a.doc_date || a.created_at || 0));
    });

    const cartEntries = useComputed$(() => {
      const entries: Array<{ item: PortalItem; qty: number }> = [];
      for (const it of items.value) {
        const q = Number(cartQty.value[it.id] || 0);
        if (q > 0) entries.push({ item: it, qty: q });
      }
      return entries;
    });

    // Authoritative cart breakdown mirroring server `computeB2BOrderLinesAndTotals`
    const cartSummary = useComputed$(() => {
      let grossTotal = 0;
      let taxableSubtotal = 0;
      let discountAmt = 0;
      let taxAmount = 0;
      let grandTotal = 0;

      for (const { item, qty } of cartEntries.value) {
        const lineGross = qty * Number(item.price || 0);
        const discPct = Number(item.discount_pct || 0) + Number(item.extra_discount || 0);
        const lineDisc = lineGross * (discPct / 100);
        const lineNet = lineGross - lineDisc;
        const { ratePct, isInclusive } = calcPortalItemTax(item, taxRates.value, taxConfig.value);

        let taxable = lineNet;
        let lineTax = 0;
        let lineTotal = lineNet;
        if (ratePct > 0) {
          if (isInclusive) {
            taxable = lineNet / (1 + ratePct / 100);
            lineTax = lineNet - taxable;
            lineTotal = lineNet;
          } else {
            lineTax = (lineNet * ratePct) / 100;
            lineTotal = lineNet + lineTax;
          }
        }

        grossTotal += Math.round(lineGross * 100) / 100;
        taxableSubtotal += Math.round(taxable * 100) / 100;
        discountAmt += Math.round(lineDisc * 100) / 100;
        taxAmount += Math.round(lineTax * 100) / 100;
        grandTotal += Math.round(lineTotal * 100) / 100;
      }

      return {
        grossTotal: Math.round(grossTotal * 100) / 100,
        taxableSubtotal: Math.round(taxableSubtotal * 100) / 100,
        discountAmt: Math.round(discountAmt * 100) / 100,
        taxAmount: Math.round(taxAmount * 100) / 100,
        grandTotal: Math.round(grandTotal * 100) / 100,
      };
    });

    const setQty = $((item: PortalItem, nextQty: number) => {
      let finalQty = Math.max(0, Math.floor(nextQty));
      if (enforceStockLimit.value && item.track_inventory === 1 && item.total_stock !== undefined) {
        finalQty = Math.min(finalQty, Math.max(0, item.total_stock));
      }
      const next = { ...cartQty.value };
      if (finalQty <= 0) {
        delete next[item.id];
      } else {
        next[item.id] = finalQty;
      }
      cartQty.value = next;
    });

    const handlePlaceOrder = $(async () => {
      if (cartEntries.value.length === 0 || submitting.value) return;
      submitting.value = true;
      error.value = null;
      try {
        const payloadItems = cartEntries.value.map((e) => ({
          itemId: e.item.id,
          qty: e.qty,
        }));
        const res = await invoke<{ orderNumber: string; total: number }>("shop_submit_vendor_b2b_order", {
          vendorId: vendorId.value,
          items: payloadItems,
          notes: orderNotes.value.trim() || null,
          serviceMode: "delivery",
        });
        orderSuccess.value = {
          orderNumber: res.orderNumber,
          total: Number(res.total || cartSummary.value.grandTotal),
        };
        cartQty.value = {};
        orderNotes.value = "";
        await loadPortal(vendorId.value, true);
        activeTab.value = "history";
      } catch (e: any) {
        error.value = String(e || "Failed to submit order.");
      } finally {
        submitting.value = false;
      }
    });

    const fetchDocDetailCached = $(async (docId: string): Promise<PortalDocDetail | null> => {
      const cacheKey = `${vendorId.value}:${docId}`;
      if (docCache[cacheKey]) {
        return docCache[cacheKey];
      }
      const res = await invoke<{ document: PortalDocDetail }>("shop_fetch_vendor_b2b_doc_detail", {
        vendorId: vendorId.value,
        docId,
      });
      if (res.document) {
        docCache[cacheKey] = res.document;
        return res.document;
      }
      return null;
    });

    const openDocDetail = $(async (docId: string) => {
      const cacheKey = `${vendorId.value}:${docId}`;
      if (docCache[cacheKey]) {
        selectedDoc.value = docCache[cacheKey];
        return;
      }
      docLoading.value = true;
      error.value = null;
      try {
        const detail = await fetchDocDetailCached(docId);
        selectedDoc.value = detail;
      } catch (e: any) {
        error.value = String(e || "Failed to load document details.");
      } finally {
        docLoading.value = false;
      }
    });

    const handlePrintDoc = $(async (docId: string) => {
      actionBusyDocId.value = docId;
      error.value = null;
      try {
        const detail =
          selectedDoc.value?.id === docId ? selectedDoc.value : await fetchDocDetailCached(docId);
        if (!detail) return;
        const receipt = portalDocToPurchaseReceipt(detail, {
          vendorId: vendorId.value,
          vendorName: seller.value?.title || vendorName.value,
          vendorPhone: vendorPhone?.value,
          vendorEmail: vendorEmail?.value,
        });
        await onPrintDoc$(receipt);
      } catch (e: any) {
        error.value = String(e || "Failed to load print preview.");
      } finally {
        actionBusyDocId.value = null;
      }
    });

    const handleReceiveDoc = $(async (docId: string) => {
      actionBusyDocId.value = docId;
      error.value = null;
      try {
        const detail =
          selectedDoc.value?.id === docId ? selectedDoc.value : await fetchDocDetailCached(docId);
        if (!detail) return;
        await onReceiveStock$(detail);
      } catch (e: any) {
        error.value = String(e || "Failed to prepare stock receipt.");
      } finally {
        actionBusyDocId.value = null;
      }
    });

    return (
      <SlideOver
        open={open}
        title={seller.value?.title || vendorName.value || "Supplier B2B Portal"}
        subtitle={
          customer.value
            ? `Ordering as ${customer.value.name}${customer.value.phone ? ` • ${customer.value.phone}` : ""}`
            : "Wholesale catalog & order history"
        }
        width="560px"
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem", paddingBottom: "1.5rem" }}>
          {/* Top Tabs + Refresh */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
            <div
              style={{
                display: "inline-flex",
                background: "var(--surface-3)",
                padding: "2px",
                borderRadius: "0.5rem",
                height: "2.25rem",
                alignItems: "center",
              }}
            >
              <button
                type="button"
                onClick$={() => {
                  activeTab.value = "catalog";
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.35rem",
                  height: "100%",
                  padding: "0 0.75rem",
                  borderRadius: "0.375rem",
                  border: "none",
                  cursor: "pointer",
                  fontSize: "0.8125rem",
                  fontWeight: activeTab.value === "catalog" ? "600" : "500",
                  background: activeTab.value === "catalog" ? "var(--surface-2)" : "transparent",
                  color: activeTab.value === "catalog" ? "var(--text-primary)" : "var(--text-secondary)",
                }}
              >
                <LuShoppingBag style={{ width: "0.875rem", height: "0.875rem" }} />
                Order ({items.value.length})
              </button>
              <button
                type="button"
                onClick$={() => {
                  activeTab.value = "history";
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.35rem",
                  height: "100%",
                  padding: "0 0.75rem",
                  borderRadius: "0.375rem",
                  border: "none",
                  cursor: "pointer",
                  fontSize: "0.8125rem",
                  fontWeight: activeTab.value === "history" ? "600" : "500",
                  background: activeTab.value === "history" ? "var(--surface-2)" : "transparent",
                  color: activeTab.value === "history" ? "var(--text-primary)" : "var(--text-secondary)",
                }}
              >
                <LuFileText style={{ width: "0.875rem", height: "0.875rem" }} />
                Orders &amp; Bills ({allDocs.value.length})
              </button>
            </div>

            <button
              type="button"
              class="vb2b-icon-btn"
              disabled={refreshing.value || loading.value}
              onClick$={() => loadPortal(vendorId.value)}
              title="Refresh supplier portal"
              aria-label="Refresh supplier portal"
            >
              <LuRefreshCw style={{ width: "1rem", height: "1rem" }} />
            </button>
          </div>

          {orderSuccess.value && (
            <div
              style={{
                padding: "0.625rem 0.75rem",
                borderRadius: "0.375rem",
                background: "rgba(34, 197, 94, 0.12)",
                border: "1px solid rgba(34, 197, 94, 0.3)",
                color: "#22c55e",
                fontSize: "0.8125rem",
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
              }}
            >
              <LuCheckCircle2 style={{ width: "1rem", height: "1rem", flexShrink: 0 }} />
              <span>
                Order <strong>{orderSuccess.value.orderNumber}</strong> placed (
                {fmtMoney(orderSuccess.value.total, currency.value)})!
              </span>
            </div>
          )}

          {error.value && (
            <div
              style={{
                padding: "0.625rem 0.75rem",
                borderRadius: "0.375rem",
                background: "rgba(239, 68, 68, 0.08)",
                border: "1px solid rgba(239, 68, 68, 0.25)",
                color: "var(--error, #ef4444)",
                fontSize: "0.8125rem",
              }}
            >
              {error.value}
            </div>
          )}

          {loading.value && items.value.length === 0 ? (
            <div style={{ padding: "3rem 0", textAlign: "center", color: "var(--text-secondary)", fontSize: "0.875rem" }}>
              Connecting to supplier B2B portal…
            </div>
          ) : activeTab.value === "catalog" ? (
            <>
              {/* Search Bar + Stock Limit / No Limit Toggle */}
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
                  <span
                    style={{
                      position: "absolute",
                      left: "0.65rem",
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: "var(--text-secondary)",
                      pointerEvents: "none",
                      display: "flex",
                    }}
                  >
                    <LuSearch style={{ width: "0.875rem", height: "0.875rem" }} />
                  </span>
                  <input
                    type="search"
                    placeholder="Search supplier items by name, SKU, pack…"
                    value={search.value}
                    onInput$={(e) => {
                      search.value = (e.target as HTMLInputElement).value;
                    }}
                    style={{
                      width: "100%",
                      height: "2.25rem",
                      paddingLeft: "2rem",
                      paddingRight: "0.75rem",
                      background: "var(--field-fill)",
                      border: "1px solid var(--border)",
                      borderRadius: "0.5rem",
                      color: "var(--text-primary)",
                      fontSize: "0.875rem",
                      outline: "none",
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                <button
                  type="button"
                  class="vb2b-limit-btn"
                  onClick$={() => {
                    enforceStockLimit.value = !enforceStockLimit.value;
                  }}
                  title={
                    enforceStockLimit.value
                      ? "Stock Limit Active: Show & limit to in-stock supplier items"
                      : "No Limit: Order any catalog item regardless of stock"
                  }
                  style={{
                    background: enforceStockLimit.value ? "rgba(16,185,129,0.12)" : "var(--surface-2)",
                    color: enforceStockLimit.value ? "#10b981" : "var(--text-secondary)",
                    borderColor: enforceStockLimit.value ? "rgba(16,185,129,0.35)" : "var(--border)",
                  }}
                >
                  <span
                    style={{
                      width: "0.45rem",
                      height: "0.45rem",
                      borderRadius: "50%",
                      background: enforceStockLimit.value ? "#10b981" : "#94a3b8",
                      display: "inline-block",
                      flexShrink: 0,
                    }}
                  />
                  {enforceStockLimit.value ? "Stock Limit" : "No Limit"}
                </button>
              </div>

              {/* Product List */}
              {filteredItems.value.length === 0 ? (
                <div style={{ padding: "2.5rem 0", textAlign: "center", color: "var(--text-secondary)", fontSize: "0.8125rem" }}>
                  {enforceStockLimit.value
                    ? "No in-stock products match your search. Switch to 'No Limit' to view all items."
                    : "No products found in this supplier's catalog."}
                </div>
              ) : (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    border: "1px solid var(--border)",
                    borderRadius: "0.5rem",
                    background: "var(--surface-2)",
                    overflow: "hidden",
                  }}
                >
                  {filteredItems.value.map((item, idx) => {
                    const qty = cartQty.value[item.id] || 0;
                    const discPct = (item.discount_pct || 0) + (item.extra_discount || 0);
                    const netPrice = discPct > 0 ? Math.round(item.price * (1 - discPct / 100) * 100) / 100 : item.price;
                    const { ratePct } = calcPortalItemTax(item, taxRates.value, taxConfig.value);
                    const maxCap =
                      enforceStockLimit.value && item.track_inventory === 1 && item.total_stock !== undefined
                        ? Math.max(0, item.total_stock)
                        : Infinity;
                    const atCap = qty >= maxCap;
                    const imgUrl = !failedImgIds.value[item.id]
                      ? resolveItemMediaUrl(item.media_url, seller.value?.origin)
                      : null;

                    return (
                      <div
                        key={item.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "0.75rem",
                          padding: "0.625rem 0.75rem",
                          borderTop: idx > 0 ? "1px solid var(--border)" : "none",
                          background: qty > 0 ? "var(--surface-3)" : "transparent",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "0.625rem", minWidth: 0, flex: 1 }}>
                          {imgUrl ? (
                            <div
                              style={{
                                width: "2.5rem",
                                height: "2.5rem",
                                borderRadius: "0.375rem",
                                overflow: "hidden",
                                border: "1px solid var(--border)",
                                background: "var(--surface-3)",
                                flexShrink: 0,
                              }}
                            >
                              <img
                                src={imgUrl}
                                alt={item.name}
                                width={40}
                                height={40}
                                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                                onError$={() => {
                                  failedImgIds.value = { ...failedImgIds.value, [item.id]: true };
                                }}
                              />
                            </div>
                          ) : (
                            <div
                              style={{
                                width: "2.5rem",
                                height: "2.5rem",
                                borderRadius: "0.375rem",
                                background: "var(--accent-soft, var(--surface-3))",
                                color: "var(--accent)",
                                border: "1px solid var(--border)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontWeight: "700",
                                fontSize: "0.875rem",
                                flexShrink: 0,
                              }}
                            >
                              {item.name.charAt(0).toUpperCase()}
                            </div>
                          )}

                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div
                              style={{
                                fontSize: "0.875rem",
                                fontWeight: "600",
                                color: "var(--text-primary)",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {item.name}
                            </div>
                            <div
                              style={{
                                display: "flex",
                                flexWrap: "wrap",
                                gap: "0.35rem",
                                marginTop: "0.2rem",
                                fontSize: "0.75rem",
                                color: "var(--text-secondary)",
                                alignItems: "center",
                              }}
                            >
                              <span style={{ fontWeight: "700", color: "var(--accent)", fontVariantNumeric: "tabular-nums" }}>
                                {fmtMoney(netPrice, currency.value)}
                              </span>
                              {discPct > 0 && (
                                <>
                                  <span style={{ textDecoration: "line-through", fontSize: "0.7rem", opacity: 0.7 }}>
                                    {fmtMoney(item.price, currency.value)}
                                  </span>
                                  <span
                                    style={{
                                      fontSize: "0.68rem",
                                      fontWeight: "600",
                                      color: "#10b981",
                                      background: "rgba(16,185,129,0.12)",
                                      padding: "0.05rem 0.35rem",
                                      borderRadius: "0.25rem",
                                    }}
                                  >
                                    -{discPct}%
                                  </span>
                                </>
                              )}
                              {item.default_mrp && item.default_mrp > item.price ? (
                                <span>MRP {fmtMoney(item.default_mrp, currency.value)}</span>
                              ) : null}
                              {ratePct > 0 ? <span>• +{ratePct}% GST</span> : null}
                              {item.pack_size ? <span>• {item.pack_size}</span> : null}
                              {item.scheme_on && item.scheme_free ? (
                                <span style={{ color: "#22c55e", fontWeight: "600" }}>
                                  • {item.scheme_on}+{item.scheme_free} Free
                                </span>
                              ) : null}
                              {item.track_inventory === 1 && item.total_stock !== undefined ? (
                                <span style={{ color: item.total_stock <= 0 ? "#f59e0b" : "var(--text-secondary)" }}>
                                  • Stock: {item.total_stock}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", flexShrink: 0 }}>
                          {qty > 0 ? (
                            <>
                              <button
                                type="button"
                                class="vb2b-icon-btn"
                                onClick$={() => setQty(item, qty - 1)}
                                aria-label="Decrease quantity"
                              >
                                <LuMinus style={{ width: "0.875rem", height: "0.875rem" }} />
                              </button>
                              <div class="vb2b-qty-wrap">
                                <input
                                  type="number"
                                  min={0}
                                  class="vb2b-qty-inp"
                                  value={qty}
                                  onInput$={(e) => {
                                    const val = parseInt((e.target as HTMLInputElement).value || "0", 10);
                                    setQty(item, Number.isNaN(val) ? 0 : val);
                                  }}
                                />
                                <div class="vb2b-qty-steps">
                                  <button
                                    type="button"
                                    class="vb2b-qty-step"
                                    disabled={atCap}
                                    onClick$={() => setQty(item, qty + 1)}
                                    tabIndex={-1}
                                    aria-label="Increase"
                                  >
                                    <LuChevronUp style={{ width: "0.7rem", height: "0.7rem" }} />
                                  </button>
                                  <button
                                    type="button"
                                    class="vb2b-qty-step"
                                    onClick$={() => setQty(item, qty - 1)}
                                    tabIndex={-1}
                                    aria-label="Decrease"
                                  >
                                    <LuChevronDown style={{ width: "0.7rem", height: "0.7rem" }} />
                                  </button>
                                </div>
                              </div>
                              <button
                                type="button"
                                class="vb2b-icon-btn"
                                disabled={atCap}
                                onClick$={() => setQty(item, qty + 1)}
                                aria-label="Increase quantity"
                              >
                                <LuPlus style={{ width: "0.875rem", height: "0.875rem" }} />
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              class="vb2b-add-btn"
                              disabled={atCap}
                              onClick$={() => setQty(item, 1)}
                            >
                              + Add
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Order Submit Bar with Full Subtotal / Discount / Tax / Grand Total Breakdown */}
              {cartEntries.value.length > 0 && (
                <div
                  style={{
                    background: "var(--surface-2)",
                    border: "1px solid var(--border)",
                    borderRadius: "0.5rem",
                    padding: "0.75rem",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.625rem",
                    position: "sticky",
                    bottom: 0,
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem", fontSize: "0.8rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                      <span>Subtotal ({cartEntries.value.length} items)</span>
                      <span style={{ fontVariantNumeric: "tabular-nums" }}>
                        {fmtMoney(cartSummary.value.grossTotal, currency.value)}
                      </span>
                    </div>
                    {cartSummary.value.discountAmt > 0 && (
                      <div style={{ display: "flex", justifyContent: "space-between", color: "#10b981", fontWeight: "600" }}>
                        <span>Discount</span>
                        <span style={{ fontVariantNumeric: "tabular-nums" }}>
                          -{fmtMoney(cartSummary.value.discountAmt, currency.value)}
                        </span>
                      </div>
                    )}
                    {cartSummary.value.taxAmount > 0 && (
                      <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                        <span>Tax (GST)</span>
                        <span style={{ fontVariantNumeric: "tabular-nums" }}>
                          +{fmtMoney(cartSummary.value.taxAmount, currency.value)}
                        </span>
                      </div>
                    )}
                  </div>

                  <input
                    type="text"
                    placeholder="Order note for supplier (optional)…"
                    value={orderNotes.value}
                    onInput$={(e) => {
                      orderNotes.value = (e.target as HTMLInputElement).value;
                    }}
                    style={{
                      width: "100%",
                      height: "2.125rem",
                      padding: "0 0.65rem",
                      background: "var(--field-fill)",
                      border: "1px solid var(--border)",
                      borderRadius: "0.375rem",
                      color: "var(--text-primary)",
                      fontSize: "0.8125rem",
                      outline: "none",
                      boxSizing: "border-box",
                    }}
                  />
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem", paddingTop: "0.25rem", borderTop: "1px solid var(--border)" }}>
                    <div>
                      <div style={{ fontSize: "0.72rem", color: "var(--text-secondary)", textTransform: "uppercase", fontWeight: "600" }}>
                        Grand Total
                      </div>
                      <div style={{ fontSize: "1.0625rem", fontWeight: "700", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                        {fmtMoney(cartSummary.value.grandTotal, currency.value)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={submitting.value}
                      onClick$={handlePlaceOrder}
                      style={{
                        height: "2.375rem",
                        padding: "0 1.125rem",
                        borderRadius: "0.5rem",
                        border: "none",
                        background: submitting.value ? "var(--muted)" : "var(--button-primary-bg)",
                        color: "var(--button-primary-text)",
                        fontSize: "0.875rem",
                        fontWeight: "600",
                        cursor: submitting.value ? "not-allowed" : "pointer",
                      }}
                    >
                      {submitting.value ? "Placing Order…" : "Place Order"}
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : selectedDoc.value ? (
            /* Nested Order / Invoice Detail with Print + Receive into Stock + Tax/Discount breakdown + payment history */
            <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick$={() => {
                    selectedDoc.value = null;
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.35rem",
                    background: "transparent",
                    border: "none",
                    color: "var(--accent)",
                    fontSize: "0.8125rem",
                    fontWeight: "600",
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  <LuArrowLeft style={{ width: "0.875rem", height: "0.875rem" }} />
                  Back to all orders &amp; bills
                </button>

                <div style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}>
                  <button
                    type="button"
                    class="vb2b-icon-btn"
                    style={{ padding: "0.375rem 0.65rem", gap: "0.35rem", fontSize: "0.75rem", fontWeight: "600" }}
                    disabled={actionBusyDocId.value === selectedDoc.value.id}
                    onClick$={() => handlePrintDoc(selectedDoc.value!.id)}
                  >
                    <LuPrinter style={{ width: "0.95rem", height: "0.95rem" }} />
                    Print
                  </button>
                  <button
                    type="button"
                    class="vb2b-icon-btn"
                    style={{ padding: "0.375rem 0.65rem", gap: "0.35rem", fontSize: "0.75rem", fontWeight: "600", color: "var(--text-primary)" }}
                    disabled={actionBusyDocId.value === selectedDoc.value.id}
                    onClick$={() => handleReceiveDoc(selectedDoc.value!.id)}
                  >
                    <LuPackagePlus style={{ width: "0.95rem", height: "0.95rem" }} />
                    Receive Stock
                  </button>
                </div>
              </div>

              <div
                style={{
                  background: "var(--surface-2)",
                  border: "1px solid var(--border)",
                  borderRadius: "0.5rem",
                  padding: "0.875rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.5rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <div style={{ fontWeight: "700", fontSize: "0.9375rem", color: "var(--text-primary)" }}>
                      {selectedDoc.value.doc_number}
                    </div>
                    <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.15rem" }}>
                      {fmtDate(selectedDoc.value.doc_date)} • {selectedDoc.value.status}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontWeight: "700", fontSize: "1rem", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                      {fmtMoney(selectedDoc.value.grand_total, currency.value)}
                    </div>
                    {selectedDoc.value.amount_due > 0 && (
                      <div style={{ fontSize: "0.75rem", color: "var(--error, #ef4444)", fontWeight: "600" }}>
                        Due {fmtMoney(selectedDoc.value.amount_due, currency.value)}
                      </div>
                    )}
                  </div>
                </div>

                {(selectedDoc.value.discount_amt > 0 || selectedDoc.value.tax_amount > 0) && (
                  <div style={{ borderTop: "1px solid var(--border)", paddingTop: "0.45rem", display: "flex", flexWrap: "wrap", gap: "0.75rem", fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                    <span>Subtotal: <strong style={{ color: "var(--text-primary)" }}>{fmtMoney(selectedDoc.value.subtotal, currency.value)}</strong></span>
                    {selectedDoc.value.discount_amt > 0 && (
                      <span style={{ color: "#10b981" }}>Discount: <strong>-{fmtMoney(selectedDoc.value.discount_amt, currency.value)}</strong></span>
                    )}
                    {selectedDoc.value.tax_amount > 0 && (
                      <span>Tax (GST): <strong style={{ color: "var(--text-primary)" }}>+{fmtMoney(selectedDoc.value.tax_amount, currency.value)}</strong></span>
                    )}
                  </div>
                )}
              </div>

              <div
                style={{
                  background: "var(--surface-2)",
                  border: "1px solid var(--border)",
                  borderRadius: "0.5rem",
                  overflow: "hidden",
                }}
              >
                <div style={{ padding: "0.5rem 0.75rem", background: "var(--surface-3)", fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)", textTransform: "uppercase" }}>
                  Items ({selectedDoc.value.lines.length})
                </div>
                {selectedDoc.value.lines.map((ln, idx) => (
                  <div
                    key={ln.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "0.75rem",
                      padding: "0.55rem 0.75rem",
                      borderTop: idx > 0 ? "1px solid var(--border)" : "none",
                      fontSize: "0.8125rem",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ color: "var(--text-primary)", fontWeight: "500" }}>{ln.description}</div>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                        {ln.qty}{ln.free_qty ? ` + ${ln.free_qty} free` : ""} × {fmtMoney(ln.unit_price, currency.value)}
                        {ln.discount_pct ? ` • -${ln.discount_pct}%` : ""}
                        {ln.tax_amount ? ` • +GST ${fmtMoney(ln.tax_amount, currency.value)}` : ""}
                      </div>
                    </div>
                    <div style={{ fontWeight: "600", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                      {fmtMoney(ln.line_total, currency.value)}
                    </div>
                  </div>
                ))}
              </div>

              {selectedDoc.value.payments && selectedDoc.value.payments.length > 0 && (
                <div
                  style={{
                    background: "var(--surface-2)",
                    border: "1px solid var(--border)",
                    borderRadius: "0.5rem",
                    overflow: "hidden",
                  }}
                >
                  <div style={{ padding: "0.5rem 0.75rem", background: "var(--surface-3)", fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)", textTransform: "uppercase" }}>
                    Payments Collected ({selectedDoc.value.payments.length})
                  </div>
                  {selectedDoc.value.payments.map((p, idx) => (
                    <div
                      key={p.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "0.55rem 0.75rem",
                        borderTop: idx > 0 ? "1px solid var(--border)" : "none",
                        fontSize: "0.8125rem",
                      }}
                    >
                      <div>
                        <div style={{ color: "var(--text-primary)", fontWeight: "500" }}>
                          {fmtDate(p.payment_date)} • {p.payment_mode}
                        </div>
                        {p.reference && (
                          <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>Ref: {p.reference}</div>
                        )}
                      </div>
                      <div style={{ fontWeight: "600", color: "#22c55e", fontVariantNumeric: "tabular-nums" }}>
                        {fmtMoney(p.amount, currency.value)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : docLoading.value ? (
            <div style={{ padding: "2.5rem 0", textAlign: "center", color: "var(--text-secondary)", fontSize: "0.875rem" }}>
              Loading details…
            </div>
          ) : allDocs.value.length === 0 ? (
            <div style={{ padding: "2.5rem 0", textAlign: "center", color: "var(--text-secondary)", fontSize: "0.8125rem" }}>
              No orders or invoices found for this account yet.
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                border: "1px solid var(--border)",
                borderRadius: "0.5rem",
                background: "var(--surface-2)",
                overflow: "hidden",
              }}
            >
              {allDocs.value.map((doc, idx) => {
                const isBusy = actionBusyDocId.value === doc.id;
                return (
                  <div
                    key={doc.id}
                    onClick$={() => openDocDetail(doc.id)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "0.625rem",
                      padding: "0.65rem 0.75rem",
                      borderTop: idx > 0 ? "1px solid var(--border)" : "none",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                        <span style={{ fontSize: "0.875rem", fontWeight: "600", color: "var(--text-primary)" }}>
                          {doc.doc_number}
                        </span>
                        <span
                          style={{
                            fontSize: "0.6875rem",
                            padding: "0.1rem 0.4rem",
                            borderRadius: "9999px",
                            background: doc._kind === "invoice" ? "rgba(59,130,246,0.12)" : "var(--surface-3)",
                            color: doc._kind === "invoice" ? "#3b82f6" : "var(--text-secondary)",
                            fontWeight: "600",
                          }}
                        >
                          {doc._kind === "invoice" ? "Invoice" : "Order"}
                        </span>
                        <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>• {doc.status}</span>
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.15rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {fmtDate(doc.doc_date)} • {doc.item_count} items{doc.items_summary ? ` (${doc.items_summary})` : ""}
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexShrink: 0 }}>
                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontSize: "0.875rem", fontWeight: "700", color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                          {fmtMoney(doc.grand_total, currency.value)}
                        </div>
                        {doc.amount_due > 0 ? (
                          <div style={{ fontSize: "0.72rem", color: "var(--error, #ef4444)", fontWeight: "600" }}>
                            Due {fmtMoney(doc.amount_due, currency.value)}
                          </div>
                        ) : doc.amount_paid > 0 ? (
                          <div style={{ fontSize: "0.72rem", color: "#22c55e", fontWeight: "600" }}>Paid</div>
                        ) : null}
                      </div>

                      <div
                        style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem" }}
                        onClick$={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          class="vb2b-icon-btn"
                          disabled={isBusy}
                          title="Print / PDF"
                          aria-label="Print / PDF"
                          onClick$={() => handlePrintDoc(doc.id)}
                        >
                          <LuPrinter style={{ width: "1rem", height: "1rem" }} />
                        </button>
                        <button
                          type="button"
                          class="vb2b-icon-btn"
                          disabled={isBusy}
                          title="Receive into Stock"
                          aria-label="Receive into Stock"
                          onClick$={() => handleReceiveDoc(doc.id)}
                        >
                          <LuPackagePlus style={{ width: "1rem", height: "1rem" }} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </SlideOver>
    );
  }
);

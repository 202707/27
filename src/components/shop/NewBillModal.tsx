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
} from "@qwikest/icons/lucide";
import { SlideOver } from "~/components/SlideOver";
import { invoke } from "@tauri-apps/api/core";
import { fmtMoney } from "~/lib/fin-format";

// ── Types ─────────────────────────────────────────────────────────────────────

interface ShopItem {
  id:           string;
  name:         string;
  price:        number;
  item_type:    string;
  category_id?: string;
  sku?:         string;
  hsn_sac_code?: string;
  default_mrp:  number;
  discount_pct: number;   // product-level default discount %
  media_url?:   string;
  seo_og_image?: string;
  has_variants?: number;
}

interface BillLine {
  item:         ShopItem;
  qty:          number;
  discount_pct: number;   // per-line override (defaults from item.discount_pct)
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

export interface NewBillModalProps {
  open:              Signal<boolean>;
  customers:         Signal<CustomerBasic[]>;   // pre-loaded by billing page on mount
  onBilled$:         PropFunction<(result: BilledResult) => void>;
  // Optional edit mode: pre-fills the bill from an existing invoice
  editInvoice?:      Signal<import("~/components/shop/InvoiceDetailSlideOver").InvoiceDetail | null>;
  filterCategoryId?: string;
  prefillLines?:     Signal<PrefillBillLine[]>;
  prefillCustomerName?: Signal<string>;
}

const STYLES = `
  .bill-step1-layout {
    display: flex;
    gap: 1.25rem;
    flex: 1;
    min-height: 0;
  }
  .bill-right-panel {
    width: 230px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    overflow: hidden;
  }

  @media (max-width: 640px) {
    .bill-step1-layout {
      flex-direction: column !important;
      overflow-y: auto !important;
    }
    .bill-right-panel {
      width: 100% !important;
      min-height: 220px !important;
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

  const allItems     = useSignal<ShopItem[]>([]);
  const query     = useSignal("");
  const bill      = useSignal<BillLine[]>([]);
  const loading   = useSignal(false);
  const loaded    = useSignal(false);
  // item_id → qty_on_hand (for stock badge)
  const stockMap  = useSignal<Record<string, number>>({});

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
  const payStep      = useSignal(false);
  const payMode      = useSignal<"cash" | "card" | "upi" | "bank" | "cheque">("cash");
  const customerName    = useSignal("");   // kept for walk-in free-text
  const pickedCustomer  = useSignal<CustomerBasic | null>(null);
  const creditContext   = useSignal<CustomerBillingContext | null>(null);
  const showOutstanding = useSignal(false);
  const showCustPicker  = useSignal(false);
  const showCustomerDetail = useSignal(false);
  const applyStoreCredit = useSignal(false);
  const selectedShippingAddress = useSignal<CustomerAddress | null>(null);
  const serviceMode  = useSignal<"dine_in" | "takeaway" | "delivery">("dine_in");
  const processing   = useSignal(false);
  const error        = useSignal<string | null>(null);

  // Load products when panel first opens
  useTask$(({ track }) => {
    const isOpen = track(() => open.value);
    if (!isOpen) {
      // Reset on close
      bill.value           = [];
      query.value          = "";
      payStep.value        = false;
      payMode.value        = "cash";
      customerName.value   = "";
      pickedCustomer.value = null;
      creditContext.value  = null;
      showOutstanding.value = false;
      showCustomerDetail.value = false;
      applyStoreCredit.value = false;
      selectedShippingAddress.value = null;
      serviceMode.value    = "dine_in";
      error.value          = null;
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
              },
              qty: pl.qty,
              discount_pct: 0,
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
      const [items, variants, positions] = await Promise.all([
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
        }>>("shop_list_all_active_variants", {}).catch(() => []),
        invoke<Array<{ item_id: string; qty_on_hand: number }>>("shop_get_stock_position", {}).catch(() => []),
      ]);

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
      loaded.value   = true;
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

  // subtotal = raw price × qty (before discount)
  const subtotal = useComputed$(() =>
    bill.value.reduce((s, l) => s + l.item.price * l.qty, 0)
  );

  // discount = sum of per-line discount amounts
  const totalDiscount = useComputed$(() =>
    bill.value.reduce((s, l) => {
      const disc = l.item.price * l.qty * (l.discount_pct / 100);
      return s + disc;
    }, 0)
  );

  // grand total after discount (tax applied server-side on save)
  const total = useComputed$(() => subtotal.value - totalDiscount.value);

  // Store credit applied amount
  const appliedCreditAmt = useComputed$(() => {
    const bal = creditContext.value?.wallet_balance ?? creditContext.value?.store_credit ?? 0;
    if (!applyStoreCredit.value || !creditContext.value || bal <= 0) return 0;
    return Math.min(total.value, bal);
  });

  // Net payable amount after store credit deduction
  const payableTotal = useComputed$(() => Math.max(0, total.value - appliedCreditAmt.value));

  const addItem = $((item: ShopItem) => {
    const existing = bill.value.findIndex(l => l.item.id === item.id);
    // Add or increment item in bill — carry product's discount_pct
    if (existing >= 0) {
      bill.value = bill.value.map((l, i) => i === existing ? { ...l, qty: l.qty + 1 } : l);
    } else {
      bill.value = [...bill.value, { item, qty: 1, discount_pct: item.discount_pct ?? 0 }];
    }
  });

  const changeQty = $((idx: number, delta: number) => {
    const next = [...bill.value];
    next[idx] = { ...next[idx], qty: next[idx].qty + delta };
    if (next[idx].qty <= 0) next.splice(idx, 1);
    bill.value = next;
  });

  const removeLine = $((idx: number) => {
    bill.value = bill.value.filter((_, i) => i !== idx);
  });

  // Pre-fill from editInvoice when opened in edit mode.
  // If lines[] is empty (stub from table row), fetch full detail lazily — modal opens instantly.
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async ({ track }) => {
    const inv    = track(() => editInvoice?.value);
    const isOpen = track(() => open.value);
    if (!inv || !isOpen) return;

    // Pre-fill customer immediately (already in stub)
    if (inv.customer_name) {
      customerName.value = inv.customer_name;
    }
    if ((inv as any).service_mode) {
      serviceMode.value = (inv as any).service_mode;
    }

    if (inv.lines.length > 0) {
      // Full detail already loaded (e.g. from detail slideout Edit button)
      bill.value = inv.lines.map(l => ({
        item: {
          id: l.item_id,
          name: l.description ?? l.item_id,
          price: l.unit_price,
          item_type: "product",
          default_mrp: 0,
          discount_pct: l.discount_pct ?? 0,
        },
        qty: l.qty,
        discount_pct: l.discount_pct ?? 0,
      }));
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
        bill.value = detail.lines.map(l => ({
          item: {
            id: l.item_id,
            name: l.description ?? l.item_id,
            price: l.unit_price,
            item_type: "product",
            default_mrp: 0,
            discount_pct: l.discount_pct ?? 0,
          },
          qty: l.qty,
          discount_pct: l.discount_pct ?? 0,
        }));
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
    error.value      = null;
    try {
      if (isEditMode.value && editInvoice?.value) {
        const isDraftEdit = editInvoice.value.status === "draft";

        // Always update the invoice lines first
        const updated = await invoke<{ id: string; doc_number: string; grand_total: number; lines: unknown[] }>(
          "shop_update_invoice",
          {
            data: {
              invoice_id:  editInvoice.value.id,
              lines: bill.value.map(l => ({
                item_id:      l.item.id,
                item_name:    l.item.name,
                qty:          l.qty,
                unit_price:   l.item.price,
                discount_pct: l.discount_pct,
                mrp:          l.item.default_mrp ?? 0,
                hsn_sac_code: l.item.hsn_sac_code ?? null,
              })),
              channel:     "pos",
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
                invoice_id:   updated.id,
                amount:       appliedCreditAmt.value,
                payment_mode: "store_credit",
                reference:    "STORE-CREDIT-REDEEM",
                notes:        `Store credit applied by ${pickedCustomer.value.name}`,
              },
            });
          }
          const draftPayAmt = Math.max(0, updated.grand_total - appliedCreditAmt.value);
          if (draftPayAmt > 0.005) {
            await invoke("shop_record_payment", {
              data: {
                invoice_id:   updated.id,
                amount:       draftPayAmt,
                payment_mode: payMode.value,
              },
            });
          }
        }

        open.value = false;
        await onBilled$({
          invoiceId: updated.id,
          docNumber: updated.doc_number,
          total:     updated.grand_total,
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
                item_id:      l.item.id,
                item_name:    l.item.name,
                qty:          l.qty,
                unit_price:   l.item.price,
                discount_pct: l.discount_pct,
                mrp:          l.item.default_mrp ?? 0,
                hsn_sac_code: l.item.hsn_sac_code ?? null,
              })),
              channel:     "pos",
              service_mode: serviceMode.value,
              customer_id: pickedCustomer.value?.id ?? null,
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
              invoice_id:   inv.id,
              amount:       appliedCreditAmt.value,
              payment_mode: "store_credit",
              reference:    "STORE-CREDIT-REDEEM",
              notes:        `Store credit applied by ${pickedCustomer.value.name}`,
            },
          });
        }

        // Record payment for net payable balance
        const payAmount = Math.max(0, inv.grand_total - appliedCreditAmt.value);
        if (payAmount > 0.005) {
          await invoke("shop_record_payment", {
            data: {
              invoice_id:   inv.id,
              amount:       payAmount,
              payment_mode: payMode.value,
            },
          });
        }

        open.value = false;
        await onBilled$({
          invoiceId: inv.id,
          docNumber: inv.doc_number,
          total:     inv.grand_total,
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
    error.value      = null;
    try {
      const inv = await invoke<{ id: string; doc_number: string; grand_total: number; lines: unknown[] }>(
        "shop_create_invoice",
        {
          data: {
            lines: bill.value.map(l => ({
              item_id:      l.item.id,
              item_name:    l.item.name,
              qty:          l.qty,
              unit_price:   l.item.price,
              discount_pct: l.discount_pct,
              mrp:          l.item.default_mrp ?? 0,
              hsn_sac_code: l.item.hsn_sac_code ?? null,
            })),
            channel:     "pos",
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
        total:     inv.grand_total,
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
      width="75vw"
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
        <div class="bill-step1-layout">

          {/* Left — product grid */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "0.875rem", minWidth: 0, overflow: "hidden" }}>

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
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))",
                  gap: "0.625rem",
                  overflowY: "auto",
                  flex: 1,
                  alignContent: "start",
                  paddingRight: "0.25rem",
                }}
              >
                {filtered.value.map(item => (
                  <div
                    key={item.id}
                    onClick$={$(() => addItem(item))}
                    style={{
                      background: "var(--surface-2)",
                      border: "1px solid var(--border)",
                      borderRadius: "0.5rem",
                      overflow: "hidden",
                      cursor: "pointer",
                      transition: "border-color 150ms ease, transform 0.1s",
                      userSelect: "none",
                      position: "relative",
                      display: "flex",
                      flexDirection: "column",
                    }}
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
                      <div
                        style={{
                          width: "100%",
                          height: "4.5rem",
                          overflow: "hidden",
                          background: "var(--surface-3)",
                          borderBottom: "1px solid var(--border)",
                          flexShrink: 0,
                        }}
                      >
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
                    <div style={{ padding: "0.625rem 0.75rem 0.75rem", display: "flex", flexDirection: "column", flex: "1" }}>
                      <div
                        style={{
                          fontSize: "0.8125rem",
                          fontWeight: "500",
                          color: "var(--text-primary)",
                          marginBottom: "0.3rem",
                          lineHeight: "1.3",
                          wordBreak: "break-word",
                        }}
                      >
                        {item.name}
                      </div>
                      <div
                        style={{
                          fontSize: "0.9375rem",
                          fontWeight: "700",
                          color: "var(--accent)",
                          fontVariantNumeric: "tabular-nums",
                          marginTop: "auto",
                        }}
                      >
                        {fmt(item.price)}
                      </div>
                    </div>
                  </div>
                ))}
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
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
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

            {/* Service Mode Switcher: Dine-in / Takeaway / Delivery */}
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

            <div style={{ flex: 1, overflowY: "auto", padding: "0.375rem 0" }}>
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
                    key={line.item.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.375rem",
                      padding: "0.4rem 0.75rem",
                    }}
                  >
                    <div
                      style={{
                        flex: 1,
                        fontSize: "0.75rem",
                        color: "var(--text-primary)",
                        minWidth: 0,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {line.item.name}
                    </div>
                    {/* Qty controls */}
                    <div style={{ display: "flex", alignItems: "center", gap: "0.2rem", flexShrink: 0 }}>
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
                    {/* Line total */}
                    <div
                      style={{
                        fontSize: "0.75rem",
                        fontWeight: "600",
                        color: "var(--text-primary)",
                        minWidth: "3.5rem",
                        textAlign: "right",
                        fontVariantNumeric: "tabular-nums",
                        flexShrink: 0,
                      }}
                    >
                      {fmt(line.item.price * line.qty)}
                    </div>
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
                        flexShrink: 0,
                      }}
                    >
                      <LuTrash2 style="width:0.75rem;height:0.75rem;" />
                    </button>
                  </div>
                ))
              )}
            </div>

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
                <span style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>Subtotal</span>
                <span style={{ fontSize: "0.9375rem", color: "var(--text-secondary)", fontVariantNumeric: "tabular-nums" }}>
                  {fmt(subtotal.value)}
                </span>
              </div>
              {totalDiscount.value > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.3rem" }}>
                  <span style={{ fontSize: "0.8125rem", color: "#10b981" }}>Discount</span>
                  <span style={{ fontSize: "0.9375rem", color: "#10b981", fontVariantNumeric: "tabular-nums" }}>
                    −{fmt(totalDiscount.value)}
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
                <span style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>Total</span>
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
                { id: "cash",   label: "💵 Cash" },
                { id: "card",   label: "💳 Card" },
                { id: "upi",    label: "📱 UPI" },
                { id: "bank",   label: "🏦 Bank" },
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

          {/* Bill summary */}
          <div>
            <SectionTitle>Summary</SectionTitle>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem" }}>
              {bill.value.map(line => {
                const lineSubtotal = line.item.price * line.qty;
                const lineDiscount = lineSubtotal * (line.discount_pct / 100);
                return (
                  <div key={line.item.id} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.875rem" }}>
                    <span style={{ color: "var(--text-secondary)" }}>
                      {line.item.name}
                      {line.qty > 1 && <span style={{ marginLeft: "0.4rem", fontWeight: "600" }}>×{line.qty}</span>}
                      {line.discount_pct > 0 && (
                        <span style={{ marginLeft: "0.5rem", fontSize: "0.75rem", color: "#10b981" }}>
                          {line.discount_pct}% off
                        </span>
                      )}
                    </span>
                    <span style={{ color: lineDiscount > 0 ? "var(--text-secondary)" : "var(--text-primary)", fontVariantNumeric: "tabular-nums", fontWeight: "500", textDecoration: lineDiscount > 0 ? "line-through" : "none" }}>
                      {fmt(lineSubtotal)}
                    </span>
                  </div>
                );
              })}
              {/* Discount row */}
              {totalDiscount.value > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.875rem" }}>
                  <span style={{ color: "#10b981" }}>Discount</span>
                  <span style={{ color: "#10b981", fontVariantNumeric: "tabular-nums", fontWeight: "600" }}>
                    −{fmt(totalDiscount.value)}
                  </span>
                </div>
              )}
              {/* Tax note */}
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "var(--text-secondary)", fontStyle: "italic" }}>
                <span>GST / Tax</span>
                <span>calculated on save</span>
              </div>
              {/* Grand total */}
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.9375rem", fontWeight: "700", borderTop: "1px solid var(--border)", paddingTop: "0.5rem", marginTop: "0.25rem" }}>
                <span style={{ color: "var(--text-primary)" }}>Total</span>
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
  </>
  );
});

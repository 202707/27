import {
  component$, useSignal, useContext, useVisibleTask$, useStylesScoped$, $,
} from "@builder.io/qwik";
import { useNavigate, type DocumentHead } from "@builder.io/qwik-city";
import { invoke } from "@tauri-apps/api/core";
import { LuPlus, LuCheckCircle2, LuBarChart2, LuPrinter } from "@qwikest/icons/lucide";
import { NewBillModal, type BilledResult } from "~/components/shop/NewBillModal";
import type { CustomerBasic } from "~/components/shop/CustomerLookupSlideOver";
import { InvoiceDetailSlideOver, type InvoiceBasic, type InvoiceDetail } from "~/components/shop/InvoiceDetailSlideOver";
import { BillingTable } from "~/components/shop/BillingTable";
import { InvoicePrintModal, openWhatsAppInvoice } from "~/components/shop/InvoicePrintModal";
import { fmtMoney } from "~/lib/fin-format";
import { ProductsCtx } from "../layout";

const PAGE = 30;

interface Invoice extends InvoiceBasic {
  channel?: string;
}

const STYLES = `
  .pb-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 1.5rem;
    gap: 0.75rem;
    flex-wrap: wrap;
  }
  .pb-actions {
    display: flex;
    gap: 0.5rem;
    align-items: center;
  }
  .pb-btn {
    height: 2.25rem;
    padding: 0 1rem;
    border-radius: 0.375rem;
    font-size: 0.875rem;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    box-sizing: border-box;
    white-space: nowrap;
    transition: all 0.15s ease;
  }
  .pb-btn-secondary {
    background: var(--surface-2);
    color: var(--text-secondary);
    border: 1px solid var(--border);
  }
  .pb-btn-secondary:hover {
    background: var(--surface-3);
  }
  .pb-btn-primary {
    background: var(--button-primary-bg);
    color: var(--button-primary-text);
    border: 1px solid transparent;
  }
  .pb-btn-primary:hover {
    opacity: 0.92;
  }
  @media (max-width: 640px) {
    .pb-header {
      flex-direction: column;
      align-items: stretch;
    }
    .pb-actions {
      width: 100%;
    }
    .pb-btn {
      flex: 1;
    }
  }
`;

export default component$(() => {
  useStylesScoped$(STYLES);

  const store = useContext(ProductsCtx);
  const nav = useNavigate();
  const showBillModal = useSignal(false);
  const editInvoiceForModal = useSignal<InvoiceDetail | null>(null);

  const invoices     = useSignal<Invoice[]>(store.invoices as Invoice[]);
  const allCustomers = useSignal<CustomerBasic[]>(store.customers);
  const loading      = useSignal(store.loading && store.invoices.length === 0);
  const hasMore      = useSignal(store.invoices.length >= PAGE);
  const loadingMore  = useSignal(false);
  const todayProfit  = useSignal<number | null>(store.todayProfit);

  // Sync with store
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const sInvs = track(() => store.invoices);
    const sCust = track(() => store.customers);
    const sProf = track(() => store.todayProfit);
    const sLoad = track(() => store.loading);

    if (sInvs.length > 0) {
      invoices.value = sInvs as Invoice[];
      hasMore.value  = sInvs.length >= PAGE;
      loading.value = false;
    }
    if (sCust.length > 0) {
      allCustomers.value = sCust;
    }
    if (sProf !== null) {
      todayProfit.value = sProf;
    }
    if (!sLoad) {
      loading.value = false;
    }
  });

  // Invoice detail slideout
  const showDetail    = useSignal(false);
  const pickedInvoice = useSignal<InvoiceBasic | null>(null);
  const pickedDetail  = useSignal<InvoiceDetail | null>(null);
  const detailLoading = useSignal(false);
  const detailError   = useSignal<string | null>(null);

  // Print modal
  const showPrintModal = useSignal(false);
  const printInvoiceDetail = useSignal<InvoiceDetail | null>(null);

  const handlePrintInvoice = $(async (inv: InvoiceBasic | InvoiceDetail) => {
    try {
      if ("lines" in inv && inv.lines && inv.lines.length > 0) {
        printInvoiceDetail.value = inv as InvoiceDetail;
      } else {
        const detail = await invoke<InvoiceDetail>("shop_get_invoice", { invoiceId: inv.id });
        printInvoiceDetail.value = detail;
      }
    } catch (err) {
      console.error("Failed to load invoice for print:", err);
      // Fallback detail so print preview always renders
      printInvoiceDetail.value = {
        id:           inv.id,
        doc_number:   inv.doc_number,
        doc_date:     inv.doc_date,
        status:       inv.status,
        channel:      "pos",
        subtotal:     inv.subtotal,
        discount_amt: inv.discount_amt,
        tax_amount:   inv.tax_amount,
        grand_total:  inv.grand_total,
        amount_paid:  inv.amount_paid,
        amount_due:   inv.amount_due,
        profit:       inv.profit,
        notes:        null,
        created_at:   inv.doc_date,
        customer_name: inv.customer_name ?? null,
        payment_mode:  inv.payment_mode ?? null,
        lines:        [],
      };
    } finally {
      showPrintModal.value = true;
    }
  });

  const handleWhatsAppInvoice = $(async (inv: InvoiceBasic | InvoiceDetail) => {
    let customerPhone = (inv as any).customer_phone || "";
    if (!customerPhone) {
      try {
        const detail = await invoke<InvoiceDetail>("shop_get_invoice", { invoiceId: inv.id });
        customerPhone = detail.customer_phone || "";
      } catch { /* noop */ }
    }
    let storeName = "Our Store";
    try {
      const cfg = await invoke<any>("fin_get_tax_config").catch(() => null);
      if (cfg?.legal_name) storeName = cfg.legal_name;
    } catch { /* noop */ }

    openWhatsAppInvoice(inv, customerPhone, storeName);
  });

  // Success toast
  const lastBilled = useSignal<BilledResult | null>(null);

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(async () => {
    if (invoices.value.length === 0) {
      try {
        const [invs, custs, profit] = await Promise.all([
          invoke<Invoice[]>("shop_list_invoices", { limit: PAGE, offset: 0 }),
          invoke<CustomerBasic[]>("shop_list_customers", {}).catch(() => [] as CustomerBasic[]),
          invoke<number>("shop_today_profit", {}).catch(() => null),
        ]);
        invoices.value     = invs;
        store.invoices     = invs;
        allCustomers.value = custs;
        store.customers    = custs;
        hasMore.value      = invs.length === PAGE;
        todayProfit.value  = profit;
        store.todayProfit  = profit;
      } catch (e) {
        console.error("[product/billing] load failed:", e);
      } finally {
        loading.value = false;
      }
    }
  });

  const loadMore = $(() => {
    loadingMore.value = true;
    invoke<Invoice[]>("shop_list_invoices", { limit: PAGE, offset: invoices.value.length })
      .then(more => {
        invoices.value = [...invoices.value, ...more];
        store.invoices = invoices.value;
        hasMore.value  = more.length === PAGE;
      })
      .catch(e => console.error("[product/billing] loadMore:", e))
      .finally(() => { loadingMore.value = false; });
  });

  const handleBilled = $(async (result: BilledResult) => {
    lastBilled.value = result;
    editInvoiceForModal.value = null; // clear edit mode
    // Refresh first page + profit
    try {
      const [fresh, profit] = await Promise.all([
        invoke<Invoice[]>("shop_list_invoices", { limit: PAGE, offset: 0 }),
        invoke<number>("shop_today_profit", {}).catch(() => null),
      ]);
      invoices.value    = fresh;
      store.invoices    = fresh;
      hasMore.value     = fresh.length === PAGE;
      todayProfit.value = profit;
      store.todayProfit = profit;
      store.refresh();
    } catch { /* ignore — list refresh is best-effort */ }
    setTimeout(() => { lastBilled.value = null; }, 5000);
  });

  const fmt = (n: number) => fmtMoney(n);

  // Today's stats
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const todayTs = todayStart.getTime() / 1000;

  const todayInvoices = () => invoices.value.filter(i => i.doc_date >= todayTs);
  const todayTotal    = () => todayInvoices().reduce((s, i) => s + i.grand_total, 0);
  const todayPaid     = () => todayInvoices().reduce((s, i) => s + i.amount_paid, 0);
  const todayDue      = () => todayInvoices().reduce((s, i) => s + i.amount_due, 0);

  return (
    <>
      <NewBillModal open={showBillModal} customers={allCustomers} onBilled$={handleBilled} editInvoice={editInvoiceForModal} filterCategoryId="cat_6" />

      <InvoiceDetailSlideOver
        open={showDetail}
        invoice={pickedInvoice}
        detail={pickedDetail}
        loading={detailLoading}
        error={detailError}
        onEdit$={$((detail: InvoiceDetail) => {
          editInvoiceForModal.value = detail;
          showBillModal.value = true;
        })}
        onPrint$={handlePrintInvoice}
        onDownload$={handlePrintInvoice}
        onWhatsApp$={handleWhatsAppInvoice}
        onPaymentRecorded$={$(async () => {
          try {
            const [fresh, profit] = await Promise.all([
              invoke<Invoice[]>("shop_list_invoices", { limit: PAGE, offset: 0 }),
              invoke<number>("shop_today_profit", {}).catch(() => null),
            ]);
            invoices.value    = fresh;
            hasMore.value     = fresh.length === PAGE;
            todayProfit.value = profit;
          } catch { /* ignore */ }
        })}
      />

      {showPrintModal.value && (
        <InvoicePrintModal
          open={showPrintModal}
          invoice={printInvoiceDetail}
        />
      )}

      {/* Success toast */}
      {lastBilled.value && (
        <div style={{ position: "fixed", top: "1rem", right: "1rem", zIndex: 600, display: "flex", alignItems: "center", gap: "0.75rem", background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.5rem", padding: "0.75rem 1.25rem", boxShadow: "0 4px 24px rgba(0,0,0,0.18)" }}>
          <LuCheckCircle2 style="width:1.25rem;height:1.25rem;color:#10b981;flex-shrink:0;" />
          <div>
            <div style={{ fontSize: "0.875rem", fontWeight: "600", color: "var(--text-primary)" }}>Payment recorded</div>
            <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>{lastBilled.value.docNumber} · {fmt(lastBilled.value.total)}</div>
          </div>
          <button
            type="button"
            onClick$={$(() => {
              if (lastBilled.value?.invoiceId) {
                handlePrintInvoice({ id: lastBilled.value.invoiceId } as any);
              }
            })}
            style={{ padding: "0.25rem 0.6rem", background: "var(--surface-3)", border: "1px solid var(--border)", borderRadius: "0.375rem", fontSize: "0.75rem", fontWeight: "600", color: "var(--text-primary)", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "0.25rem" }}
          >
            <LuPrinter style="width:0.875rem;height:0.875rem;" />
            Print
          </button>
          <button type="button" onClick$={$(() => { lastBilled.value = null; })}
            style={{ background: "transparent", border: "none", color: "var(--text-secondary)", cursor: "pointer", fontSize: "1.25rem", lineHeight: 1, marginLeft: "0.25rem" }}>×</button>
        </div>
      )}

      {/* Page header */}
      <div class="pb-header">
        <h1 style={{ fontSize: "1.125rem", fontWeight: "600", color: "var(--text-primary)", margin: 0 }}>Product Billing</h1>
        <div class="pb-actions">
          <button type="button" onClick$={$(() => nav("/dashboard/shop/products/billing/analytics/"))} class="pb-btn pb-btn-secondary">
            <LuBarChart2 style="width:1rem;height:1rem;" />
            Analytics
          </button>
          <button type="button" onClick$={$(() => {
              editInvoiceForModal.value = null;  // always start fresh for New Bill
              showBillModal.value = true;
            })} class="pb-btn pb-btn-primary">
            <LuPlus style="width:1rem;height:1rem;" />
            New Bill
          </button>
        </div>
      </div>

      {/* Today stats — 4 cards (responsive grid) */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "1rem", marginBottom: "2rem" }}>
        {[
          { label: "Today's Sales",  value: todayTotal(),  color: "var(--text-primary)",    sub: `${todayInvoices().length} invoice${todayInvoices().length !== 1 ? "s" : ""}` },
          { label: "Collected",      value: todayPaid(),   color: "#10b981",                sub: null },
          { label: "Outstanding",    value: todayDue(),    color: todayDue() > 0 ? "#ef4444" : "var(--text-secondary)", sub: null },
          {
            label: "Today's Profit",
            value: todayProfit.value ?? 0,
            color: (todayProfit.value ?? 0) > 0 ? "#10b981" : "var(--text-secondary)",
            sub: todayProfit.value !== null && todayProfit.value > 0 && todayTotal() > 0
              ? `${((todayProfit.value / todayTotal()) * 100).toFixed(1)}% margin`
              : todayProfit.value === null ? "no cost data" : null,
          },
        ].map(card => (
          <div key={card.label} style={{ background: "var(--surface-2)", border: "1px solid var(--border)", borderRadius: "0.5rem", padding: "1rem 1.25rem" }}>
            <div style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: "0.35rem" }}>{card.label}</div>
            <div style={{ fontSize: "1.5rem", fontWeight: "700", color: card.color, fontVariantNumeric: "tabular-nums" }}>
              {loading.value ? "—" : card.label === "Today's Profit" && todayProfit.value === null ? "—" : fmt(card.value)}
            </div>
            {card.sub && (
              <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)", marginTop: "0.25rem" }}>
                {loading.value ? "" : card.sub}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Invoice list */}
      <div style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: "0.75rem" }}>
        Invoices
      </div>

      <BillingTable
        invoices={invoices.value}
        loading={loading.value}
        hasMore={hasMore.value}
        loadingMore={loadingMore.value}
        pageSize={PAGE}
        onLoadMore$={loadMore}
        onSelectInvoice$={$((inv) => {
          pickedInvoice.value = inv;
          pickedDetail.value  = null;
          detailError.value   = null;
          detailLoading.value = true;
          showDetail.value    = true;
          invoke<InvoiceDetail>("shop_get_invoice", { invoiceId: inv.id })
            .then((d)  => { pickedDetail.value = d; })
            .catch((e) => { detailError.value = String(e); })
            .finally(() => { detailLoading.value = false; });
        })}
        onEditInvoice$={$((inv) => {
          editInvoiceForModal.value = {
            id:           inv.id,
            doc_number:   inv.doc_number,
            doc_date:     inv.doc_date,
            status:       inv.status,
            channel:      "pos",
            subtotal:     inv.subtotal,
            discount_amt: inv.discount_amt,
            tax_amount:   inv.tax_amount,
            grand_total:  inv.grand_total,
            amount_paid:  inv.amount_paid,
            amount_due:   inv.amount_due,
            profit:       inv.profit,
            notes:        null,
            created_at:   inv.doc_date,
            customer_name: inv.customer_name ?? null,
            payment_mode:  inv.payment_mode ?? null,
            lines:        [],
          };
          showBillModal.value = true;
        })}
        onDeleteInvoice$={$(async (inv) => {
          if (!confirm(`Delete draft ${inv.doc_number}? This cannot be undone.`)) return;
          try {
            await invoke("shop_delete_invoice", { invoiceId: inv.id });
            const fresh = await invoke<InvoiceBasic[]>("shop_list_invoices", { limit: PAGE, offset: 0 });
            invoices.value = fresh;
            hasMore.value  = fresh.length === PAGE;
          } catch (err) {
            alert(String(err));
          }
        })}
        onPrintInvoice$={handlePrintInvoice}
        onDownloadInvoice$={handlePrintInvoice}
        onWhatsAppInvoice$={handleWhatsAppInvoice}
      />
    </>
  );
});

export const head: DocumentHead = { title: "Product Billing — Shop" };
